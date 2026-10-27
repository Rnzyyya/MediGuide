"""Bounded follow-up questions; never extract assessment details from a question."""

import html
import json
from pathlib import Path
import re

COPY = json.loads((Path(__file__).parent / "data/chat_followup_copy.json").read_text(encoding="utf-8"))


def followup_intent(message):
    if len(str(message or "")) > 2000:
        return None
    value = " ".join(str(message or "").lower().split())
    return next((topic for topic, pattern in COPY["patterns"].items() if re.fullmatch(pattern, value)), None)


def followup_request(message):
    value = str(message or "")
    if len(value) > 2000:
        return None
    value = value.strip()
    def question_details(clause):
        topic = followup_intent(clause)
        if topic:
            return topic, None
        match = re.fullmatch(COPY["body_reference"], " ".join(clause.lower().split()))
        if match:
            topic = followup_intent(match.group(1))
            if topic:
                return topic, match.group(2)
        return None

    direct = question_details(value)
    if direct:
        topic, reference = direct
        return {"topic": topic, "question": value, "facts": "",
                **({"references": [reference]} if reference else {})}
    # Periods inside decimal scores are not sentence boundaries.
    raw_clauses = [part.strip() for part in re.split(r"[!?;]+|\.(?=\s|$)", value) if part.strip()]
    if len(raw_clauses) > 8:
        return None
    clauses = []
    for clause in raw_clauses:
        if question_details(clause):
            clauses.append(clause)
            continue
        starts = [match.start() for match in re.finditer(COPY["informal_question_start"], clause, re.IGNORECASE)]
        if not 1 <= len(starts) <= 3:
            clauses.append(clause)
            continue
        # Every candidate must match a complete known question; never take a partial prefix.
        ends = starts[1:] + [len(clause)]
        candidates = [re.sub(COPY["question_connector"], "", clause[start:end].strip(), flags=re.IGNORECASE).strip()
                      for start, end in zip(starts, ends)]
        if not all(question_details(candidate) for candidate in candidates):
            clauses.append(clause)
            continue
        prefix = re.sub(COPY["question_connector"], "", clause[:starts[0]].strip(), flags=re.IGNORECASE).strip()
        if prefix:
            clauses.append(prefix)
        clauses.extend(candidates)
    if not 2 <= len(clauses) <= 8:
        return None
    questions = [(index, question_details(clause)) for index, clause in enumerate(clauses)]
    questions = [(index, details) for index, details in questions if details]
    if not 1 <= len(questions) <= 3:
        return None
    indices = {index for index, _ in questions}
    topics = list(dict.fromkeys(details[0] for _, details in questions))
    references = list(dict.fromkeys(details[1] for _, details in questions if details[1]))
    return {"topic": topics[0] if len(topics) == 1 else topics,
            "question": "? ".join(clauses[index] for index, _ in questions),
            "facts": ". ".join(clause for position, clause in enumerate(clauses) if position not in indices),
            **({"references": references} if references else {})}


def reference_mismatch_reply(language):
    return f"<p>{html.escape(COPY[language]['reference_mismatch'])}</p>"


def with_guidance_question(chips, state, language, answered_topics=()):
    choices = list(chips) if isinstance(chips, list) else []
    if (not choices or not isinstance(state, dict) or state.get("stage") != "GUIDANCE"
            or state.get("severity") not in ("mild", "moderate", "severe")
            or state.get("duration") not in ("acute", "days", "chronic")
            or state.get("severity_uncertain") or state.get("duration_uncertain") or state.get("safety_screen")
            or state.get("safety_outcome") in ("urgent", "uncertain")
            or state.get("focus_required") or state.get("reference_required")
            or not isinstance(state.get("affected_body_parts"), list) or len(state["affected_body_parts"]) != 1):
        return choices
    topic = "seek_care" if state["severity"] == "severe" or state["duration"] == "chronic" else "self_care"
    if topic in (answered_topics if isinstance(answered_topics, (list, tuple)) else (answered_topics,)):
        return choices
    question = COPY.get(language, COPY["english"])["questions"][topic]
    return choices if question in choices else [choices[0], question, *choices[1:]]


def followup_reply(topic, language, body, self_care, priority, uncertain=False, safety_advice=None):
    copy = COPY[language]
    heading = html.escape(copy["heading"].replace("{body}", body))
    if uncertain:
        content = f"<p>{html.escape(copy['uncertain'])}</p>"
    else:
        topics = topic if isinstance(topic, list) else [topic]
        choices = {"self_care": [priority, *self_care[:3]], "avoid": [priority, self_care[0], copy["activity_limit"]],
                   "seek_care": [priority, self_care[-1]]}
        items = list(dict.fromkeys(item for name in topics for item in choices[name]))[:6]
        if safety_advice:
            items = [*[item for item in items if item != safety_advice][:5], safety_advice]
        content = "<ul>" + "".join(f"<li>{html.escape(item)}</li>" for item in items) + "</ul>"
    return f"<p><strong>{heading}</strong></p>{content}<p><em>{html.escape(copy['disclaimer'])}</em></p>"
