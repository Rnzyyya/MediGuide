"""A relative change is not an absolute severity or a new onset."""

import json
from pathlib import Path
import re

from chat_followup import COPY as FOLLOWUP_COPY

RULES = json.loads((Path(__file__).parent / "data/chat_trend_rules.json").read_text(encoding="utf-8"))


def trend_request(message):
    value = str(message or "")
    if len(value) > 2000:
        return None
    value = " ".join(value.lower().split())
    score = re.fullmatch(RULES["score_suffix"], value)
    if score:
        value = score[1].strip()
    reference = re.fullmatch(FOLLOWUP_COPY["body_reference"], value)
    if reference:
        value = reference[1]
    direction = next((kind for kind, pattern in RULES["patterns"].items() if re.fullmatch(pattern, value)), None)
    if not direction:
        return None
    return {"direction": direction, "score": f"{score[2]}/10" if score else None,
            "reference": reference[2] if reference else None}


def current_trend_details(context, score, severity_detector, repeating=False):
    context = dict(context)
    for field in ("severity", "severity_uncertain"):
        context.pop(field, None)
    if not repeating:
        context.pop("severity_clarifications", None)
    if score:
        context["severity"] = severity_detector(score)
    return context
