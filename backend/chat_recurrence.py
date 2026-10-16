"""A selected recurrence is a fresh episode, not a relative continuous trend."""
import json
from pathlib import Path
import re

from chat_anatomy import BODY_PATTERN, normalize_anatomy

RULES = json.loads((Path(__file__).parent / 'data/chat_recurrence_rules.json').read_text(encoding='utf-8'))


def recurrence_request(message):
    value = str(message or '')
    if len(value) > 2000:
        return None
    normalized = ' '.join(normalize_anatomy(value).split())
    for template in RULES['patterns']:
        named = '{body}' in template
        pattern = template.replace('{body}', '(' + RULES['body'].replace('{anatomy}', BODY_PATTERN) + ')')
        pattern = pattern.replace('{details}', '(' + RULES['details'] + ')')
        match = re.fullmatch(pattern, normalized)
        if match:
            return {'body': match[1] if named else None, 'details': match[2 if named else 1].lstrip(',; ')}
    return None
