"""Conversation context without model labels or diagnostic confidence in state."""

import re
from chat_text import affirmed_text, denied_onset, detail_conflicts, has_separate_details, laterality, retract_symptoms
from chat_short_score import short_pain_score
from chat_score_ambiguity import score_ambiguity
from chat_score_statement import score_statement
from chat_initial_score import initial_score
from chat_duration_reply import duration_reply
from chat_initial_duration import initial_duration
from chat_initial_uncertainty import initial_uncertainty
from chat_followup_uncertainty import followup_uncertainty

UNCERTAIN_ANSWER = re.compile(
    r"\b(i don't know|i do not know|not sure|unsure|can't remember|cannot remember|"
    r"skip|hindi ko alam|di ko alam|hindi sigurado|di sigurado|"
    r"hindi ko maalala|di ko maalala|hindi maalala|di maalala)\b"
)


def prepare_state(message, state, nlp, severity_detector, duration_detector):
    source = state if isinstance(state, dict) else {}
    stage = source.get("stage", "ASK_SYMPTOMS")
    state = {"schema_version": 1, "stage": stage}
    if source.get("language") in {"english", "filipino"}:
        state["language"] = source["language"]
    original = source.get("original_message", source.get("originalMessage", ""))
    original = original[:2000] if isinstance(original, str) else ""
    if not original and isinstance(source.get("symptoms"), list):
        original = " ".join(value[:80] for value in source["symptoms"][:10] if isinstance(value, str))
    if source.get("preferred_language") in {"english", "filipino"}:
        state["preferred_language"] = source["preferred_language"]
    for key, choices in {"severity": {"mild", "moderate", "severe"},
                         "duration": {"acute", "days", "chronic"},
                         "side": {"left", "right", "both"}}.items():
        if source.get(key) in choices:
            state[key] = source[key]
    for field in ("severity_uncertain", "duration_uncertain"):
        if source.get(field) is True:
            state[field] = True
    for field in ("severity_clarifications", "duration_clarifications", "safety_clarifications"):
        value = source.get(field)
        if type(value) is int and 0 <= value <= 1:
            state[field] = value
    safety_screens = {"injury", "spine", "nerve", "joint_infection", "leg_swelling", "breathing"}
    for field in ("safety_screen", "safety_screened"):
        if source.get(field) in safety_screens:
            state[field] = source[field]
    if source.get("safety_outcome") in ("clear", "urgent", "uncertain"):
        state["safety_outcome"] = source["safety_outcome"]

    statement = score_statement(message, stage)
    collection = f"{statement['score']}/10" if statement and statement['score'] is not None else message
    duration_answer = duration_reply(message, stage, duration_detector)
    if duration_answer:
        collection = duration_answer['text']
    initial_onset = initial_duration(message, stage, duration_detector) if not original else None
    initial_onset_applied = False
    if initial_onset:
        head = affirmed_text(initial_onset['facts'])
        normalized_head = nlp.normalize_assessment(head)
        head_parts = nlp.extract_body_parts(normalized_head)
        if (len(head_parts) == 1 and head_parts[0] not in {'bone', 'muscle', 'joint'}
                and nlp.has_orthopedic_signal(normalized_head)
                and duration_detector(head) == 'unknown' and not has_separate_details(head)):
            duration_answer = initial_onset['answer']
            collection = head if duration_answer['unclear'] else f"{head}. {duration_answer['text']}"
            initial_onset_applied = True
    initial = initial_score(message, stage) if not original and not initial_onset_applied else None
    if initial:
        head = affirmed_text(initial['facts'])
        normalized_head = nlp.normalize_assessment(head)
        head_parts = nlp.extract_body_parts(normalized_head)
        if (len(head_parts) == 1 and head_parts[0] not in {'bone', 'muscle', 'joint'}
                and nlp.has_orthopedic_signal(normalized_head)
                and not severity_detector(head) and not has_separate_details(head)):
            collection = head if initial['score'] is None else f"{head}. {initial['score']}/10"
        else:
            initial = None
    combined = initial_uncertainty(message, stage, duration_detector) if not original and not initial_onset_applied else None
    if combined:
        head = affirmed_text(combined['facts'])
        normalized_head = nlp.normalize_assessment(head)
        head_parts = nlp.extract_body_parts(normalized_head)
        if (len(head_parts) == 1 and head_parts[0] not in {'bone', 'muscle', 'joint'}
                and nlp.has_orthopedic_signal(normalized_head)
                and not severity_detector(head) and duration_detector(head) == 'unknown'
                and not has_separate_details(head)):
            collection = head
            duration_answer = combined['duration_answer']
            initial = {'score': None}
    update = followup_uncertainty(message, source, duration_detector)
    update_applied = False
    if update:
        head = affirmed_text(update['facts'])
        normalized_head = nlp.normalize_assessment(head)
        head_parts = nlp.extract_body_parts(normalized_head)
        old_parts = nlp.extract_body_parts(nlp.normalize_assessment(original))
        if (len(old_parts) == 1 and old_parts[0] not in {'bone', 'muscle', 'joint'}
                and set(head_parts) == set(old_parts) and nlp.has_orthopedic_signal(normalized_head)
                and not has_separate_details(head)):
            collection = head
            duration_answer = None
            statement = None
            initial = None
            update_applied = True
            if state.get('safety_outcome') == 'clear':
                state.pop('safety_screened', None)
                state.pop('safety_outcome', None)
    text = affirmed_text(collection)
    conflicts = detail_conflicts(collection)
    if duration_answer:
        conflicts['duration'] = duration_answer['unclear']
    if score_ambiguity(message, stage) or (statement and statement['score'] is None) or (initial and initial['score'] is None):
        conflicts['severity'] = True
    if update_applied:
        conflicts.update({field: True for field in update['fields']})
    normalized = nlp.normalize_assessment(text)
    parts = nlp.extract_body_parts(normalized)
    old_parts = nlp.extract_body_parts(nlp.normalize_assessment(original))
    if len(old_parts) <= 1 and (not parts or set(parts).issubset(old_parts)):
        original = retract_symptoms(original, message)
    # An explicit new complaint starts a new assessment; laterality-only edits do not.
    new_concern = bool(parts and old_parts and set(parts).isdisjoint(old_parts)
                       and nlp.has_orthopedic_signal(normalized))
    correction = bool(re.search(r"\b(actually|correction|i meant|pala|ibig kong sabihin)\b", text))
    side_only_correction = bool(correction and laterality(message) and parts
                                and set(parts) == set(old_parts)
                                and not nlp.has_orthopedic_signal(normalized))
    if update_applied:
        original = text
    elif new_concern or (correction and parts and not side_only_correction):
        original = text
        if new_concern and not correction:
            state.pop("severity", None)
            state.pop("duration", None)
            state.pop("side", None)
            state.pop("severity_uncertain", None)
            state.pop("duration_uncertain", None)
            state.pop("severity_clarifications", None)
            state.pop("duration_clarifications", None)
            state.pop("safety_screen", None)
            state.pop("safety_screened", None)
            state.pop("safety_clarifications", None)
            state.pop("safety_outcome", None)
    elif text.strip() and (not original or not any(conflicts.values())):
        original = f"{original}. {text}".strip(". ")[-2000:]

    state["original_message"] = original
    side = laterality(message)
    if side:
        state["side"] = side
    severity = severity_detector(text)
    short_score = short_pain_score(message, stage)
    if not severity and short_score is not None:
        severity = severity_detector(f"{short_score}/10")
    duration = duration_detector(text)
    if duration == "unknown" and denied_onset(message):
        state.pop("duration", None)
        state.pop("duration_uncertain", None)
    for field, conflicting in conflicts.items():
        if conflicting:
            state.pop(field, None)
            state.pop(f"{field}_uncertain", None)
    if severity and not conflicts["severity"]:
        state["severity"] = severity
        state.pop("severity_uncertain", None)
        state.pop("severity_clarifications", None)
    if duration != "unknown" and not conflicts["duration"]:
        state["duration"] = duration
        state.pop("duration_uncertain", None)
        state.pop("duration_clarifications", None)
    if UNCERTAIN_ANSWER.search(text):
        if stage == "ASK_SEVERITY" and not conflicts["severity"]:
            state["severity_uncertain"] = True
            state.pop("severity_clarifications", None)
        elif stage == "ASK_DURATION" and not conflicts["duration"]:
            state["duration_uncertain"] = True
            state.pop("duration_clarifications", None)

    result = nlp.classify(original)
    if result:
        state.update({
            "symptoms": result["extracted_symptoms"],
            "care_category": result["care_category"],
            "display_label": result["display_label"],
            "affected_body_parts": result["affected_body_parts"],
        })
    else:
        state["affected_body_parts"] = nlp.extract_body_parts(nlp.normalize_assessment(original))
    return state, result
