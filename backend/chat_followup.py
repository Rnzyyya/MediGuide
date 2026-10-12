"""Bounded follow-up questions; never extract assessment details from a question."""

import html
import json
from pathlib import Path
import re

COPY = json.loads((Path(__file__).parent / "data/chat_followup_copy.json").read_text(encoding="utf-8"))


def followup_intent(message):
    value = " ".join(str(message or "").lower().split())
    return next((topic for topic, pattern in COPY["patterns"].items() if re.fullmatch(pattern, value)), None)


def followup_reply(topic, language, body, self_care, priority, uncertain=False):
    copy = COPY[language]
    heading = html.escape(copy["heading"].replace("{body}", body))
    if uncertain:
        content = f"<p>{html.escape(copy['uncertain'])}</p>"
    else:
        items = self_care[:3] if topic == "self_care" else (
            [self_care[0], copy["activity_limit"]] if topic == "avoid" else [priority, self_care[-1]])
        content = "<ul>" + "".join(f"<li>{html.escape(item)}</li>" for item in items) + "</ul>"
    return f"<p><strong>{heading}</strong></p>{content}<p><em>{html.escape(copy['disclaimer'])}</em></p>"
