"""Whole pending-duration replies; existing detector decides coarse categories."""
import json
from pathlib import Path
import re

RULES = json.loads((Path(__file__).parent / 'data/chat_duration_reply.json').read_text(encoding='utf-8'))
VALUE = RULES['qualifier'] + RULES['approximate'] + RULES['atom']
ANSWER = '(?:' + RULES['alternatives'].replace('{value}', VALUE) + '|' + VALUE + ')'


def pattern_source(pattern):
    for key, value in {'value': VALUE, 'answer': ANSWER, 'denial': RULES['denial'], 'polite': RULES['polite']}.items():
        pattern = pattern.replace('{' + key + '}', value)
    return pattern


def compile_pattern(pattern):
    return re.compile(pattern_source(pattern))


CORRECTIONS = tuple(compile_pattern(pattern) for pattern in RULES['corrections'])
DENIED = tuple(compile_pattern(pattern) for pattern in RULES['denied'])
ALTERNATIVES = compile_pattern(RULES['alternatives'] + '{polite}[.!]*')
ATOMS = re.compile(r'\b(?:' + RULES['atom'] + r')\b')
assert all(pattern.groups == 1 for pattern in CORRECTIONS)


def unclear_value(text, detector):
    categories = ({detector(match[0]) for match in ATOMS.finditer(text)}
                  if ALTERNATIVES.fullmatch(text) else {detector(text)})
    return len(categories) != 1 or not categories <= {'acute', 'days', 'chronic'}


def duration_reply(message, stage, detector):
    if stage != 'ASK_DURATION' or not isinstance(message, str) or len(message) > RULES['max_characters']:
        return None
    text = message.strip().lower()
    for pattern in CORRECTIONS:
        match = pattern.fullmatch(text)
        if match:
            return {'kind': 'correction', 'text': match[1], 'unclear': unclear_value(match[1], detector)}
    if any(pattern.fullmatch(text) for pattern in DENIED):
        return {'kind': 'denied', 'text': '', 'unclear': True}
    if ALTERNATIVES.fullmatch(text):
        return {'kind': 'alternatives', 'text': text, 'unclear': unclear_value(text, detector)}
    return None
