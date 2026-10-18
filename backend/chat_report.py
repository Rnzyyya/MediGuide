"""Finite report-context scoping; unrecognized wording retains warning checks."""
import json
from pathlib import Path
import re

RULES = json.loads((Path(__file__).parent / 'data/chat_report_rules.json').read_text(encoding='utf-8'))
REPORT_COPY = RULES['clarify']
REPORT_CONDITIONAL = RULES['conditional_emergency']


def report_scope(message):
    raw = str(message or '')
    if len(raw) > 2000:
        return None
    value = raw.lower().replace('\u2019', "'").replace('\u201c', '"').replace('\u201d', '"')
    text = re.sub(RULES['clause_start'] + RULES['quoted_task'], '. ', value)
    text = re.sub(RULES['clause_start'] + RULES['hypothetical'], '. ', text)
    excluded = text != value
    third_person = bool(re.search(RULES['third_person'], text))
    if not excluded and not third_person:
        return None
    if not re.sub(r'\b(?:and|but|at|pero|kaso)\b|[^\w]', '', text):
        text = ''
    return {'text': text.strip(), 'clarify': not text or third_person}
