"""Conversation context without model labels or diagnostic confidence in state."""

import re
from chat_text import affirmed_text, denied_onset, detail_conflicts, laterality, retract_symptoms


PAIN_SCORE_WORDS = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4,
    "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "sero": 0, "isa": 1, "dalawa": 2, "tatlo": 3, "apat": 4,
    "lima": 5, "anim": 6, "pito": 7, "walo": 8, "siyam": 9, "sampu": 10,
}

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

    text = affirmed_text(message)
    conflicts = detail_conflicts(message)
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
    if new_concern or (correction and parts and not side_only_correction):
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
    if not severity and stage == "ASK_SEVERITY":
        short_score = text.strip().casefold()
        if re.fullmatch(r"10|[0-9]", short_score):
            severity = severity_detector(f"{short_score}/10")
        elif short_score in PAIN_SCORE_WORDS:
            severity = severity_detector(f"{PAIN_SCORE_WORDS[short_score]}/10")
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
