"""Bounded self-reported symptom resolution, not clinical clearance."""

import html
import json
from pathlib import Path
import re
from chat_anatomy import BODY_PATTERN, normalize_anatomy

COPY = json.loads((Path(__file__).parent / "data/chat_resolution_copy.json").read_text(encoding="utf-8"))


def historical_resolution(message):
    value = str(message or '')
    if len(value) > 2000 or '?' in value:
        return None
    normalized = ' '.join(normalize_anatomy(value).split())
    for pattern in COPY['historical']['patterns']:
        expanded = pattern.replace('{body}', BODY_PATTERN)
        for key in ('symptom', 'remote', 'resolved'):
            expanded = expanded.replace('{' + key + '}', COPY['historical'][key])
        match = re.search(expanded, normalized)
        if match:
            remaining = re.sub(r'^[.!?;,\s]+', '', normalized[match.end():])
            return {'remaining': re.sub(r'^(?:and|at|but|pero|kaso)\s+', '', remaining)}
    return None


def resolution_intent(message):
    value = str(message or "")
    if len(value) > 2000:
        return None
    value = " ".join(value.lower().split())
    return next((kind for kind, pattern in COPY["patterns"].items() if re.fullmatch(pattern, value)), None)


def partial_resolution(kind, normalized, part_count):
    return part_count != 1 or (kind == "pain" and bool(re.search(COPY["other_symptoms"], normalized)))


def qualified_resolution(message):
    value = str(message or "")
    if len(value) > 2000:
        return None
    value = " ".join(value.lower().split())
    match = re.fullmatch(COPY["qualified_pattern"], value)
    if not match:
        return None
    kind = resolution_intent(match[1].rstrip(",; "))
    remaining = match[2]
    if not kind or re.search(r"\b(?:but|pero|kaso|if|kung|kapag|suppose)\b", remaining) or resolution_intent(remaining):
        return None
    return {"kind": kind, "remaining": remaining}


def remaining_statement(remaining, normalized, old_parts, new_parts):
    if not re.search(COPY["other_symptoms"], normalized) and not re.search(r"\b(?:pain|painful|ache|hurts|hurting)\b", normalized):
        return None
    if not new_parts and len(old_parts) == 1 and re.search(COPY["implicit_remaining"], normalized):
        return f"{old_parts[0]}: {remaining}"
    return remaining


def resolution_reply(language, partial=False):
    return f"<p>{html.escape(COPY[language]['clarify' if partial else 'cleared'])}</p>"


def historical_reply(language):
    return f"<p>{html.escape(COPY[language]['historical'])}</p>"
