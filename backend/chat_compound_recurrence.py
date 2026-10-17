"""Selected one-clause additions to an affirmative pain recurrence report."""
import json
from pathlib import Path
import re

from chat_anatomy import normalize_anatomy
from chat_recurrence import recurrence_request, RULES as RECURRENCE_RULES

RULES = json.loads((Path(__file__).parent / 'data/chat_compound_recurrence_rules.json').read_text(encoding='utf-8'))


def compound_recurrence_request(message):
    value = str(message or '')
    if len(value) > 2000:
        return None
    normalized = ' '.join(normalize_anatomy(value.replace('\u2019', "'")).split())
    clauses = re.fullmatch(RULES['split'], normalized)
    if not clauses:
        return None
    head = recurrence_request(re.sub(RULES['correction'], '', clauses[1]).rstrip(',;.! '))
    if not head or (re.match(RULES['correction'], clauses[1]) and not head['body']):
        return None
    pattern = RULES['tail'].replace('{symptom}', '|'.join(RULES['symptoms'].values()))
    tail = re.fullmatch(pattern.replace('{details}', RECURRENCE_RULES['details']), clauses[2])
    if not tail or (head['details'] and tail[3].strip()):
        return None
    symptom = next(key for key, pattern in RULES['symptoms'].items() if re.fullmatch(pattern, tail[2]))
    return {**head, 'symptom': ('no ' if tail[1] else '') + symptom, 'denied': bool(tail[1]),
            'details': head['details'] or tail[3].lstrip(',; ')}
