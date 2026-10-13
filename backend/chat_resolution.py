"""Bounded self-reported symptom resolution, not clinical clearance."""

import html
import json
from pathlib import Path
import re

COPY = json.loads((Path(__file__).parent / "data/chat_resolution_copy.json").read_text(encoding="utf-8"))


def resolution_intent(message):
    value = str(message or "")
    if len(value) > 2000:
        return None
    value = " ".join(value.lower().split())
    return next((kind for kind, pattern in COPY["patterns"].items() if re.fullmatch(pattern, value)), None)


def partial_resolution(kind, normalized, part_count):
    return part_count != 1 or (kind == "pain" and bool(re.search(COPY["other_symptoms"], normalized)))


def resolution_reply(language, partial=False):
    return f"<p>{html.escape(COPY[language]['clarify' if partial else 'cleared'])}</p>"
