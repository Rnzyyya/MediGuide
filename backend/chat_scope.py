"""Selected independent clauses need a focused restatement, not shared details."""
import json
from pathlib import Path
import re

from chat_anatomy import BODY_PATTERN, BY_KEY, normalize_anatomy, remove_denied_anatomy
from chat_text import affirmed_text, has_separate_details, laterality
from chat_recurrence import recurrence_request

RULES = json.loads((Path(__file__).parent / 'data/chat_scope_rules.json').read_text(encoding='utf-8'))
SCOPE_COPY = RULES['copy']


def specific(parts):
    return list(dict.fromkeys(key for key in parts if key in BY_KEY and key not in {'bone', 'muscle', 'joint'}))


def parts_in(text):
    return specific(re.findall(r'\b(?:' + BODY_PATTERN + r')\b', text))


def scoped_concern(message, previous_parts=()):
    value = str(message or '')
    if len(value) > 2000 or re.search(RULES['non_report'], value.lower()):
        return None
    normalized = remove_denied_anatomy(normalize_anatomy(affirmed_text(value)))
    normalized = re.sub(RULES['extra_denial'], ' ', normalized)
    clauses = [text.strip().strip(',;.! ') for text in re.split(RULES['separator'], normalized)]
    clauses = [text for text in clauses if text]
    if not 2 <= len(clauses) <= 4:
        return None
    recurrence = recurrence_request(clauses[0])
    named = [(parts_in(text), text) for text in clauses[1 if recurrence else 0:]]
    if any(len(parts) != 1 or not re.search(RULES['symptom'], text) for parts, text in named):
        return None
    if recurrence:
        head = parts_in(recurrence['body']) if recurrence['body'] else specific(previous_parts[:10])
        return specific(head + [key for parts, _ in named for key in parts])
    parts = specific([key for parts, _ in named for key in parts])
    sides = {laterality(text) for _, text in named} - {None}
    return parts if len(parts) > 1 or len(sides) > 1 or has_separate_details(value) else None
