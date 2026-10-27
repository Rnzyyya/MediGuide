"""Bounded pending-score statements; never select a denied or uncertain value."""
import json
from pathlib import Path
import re

from chat_score_ambiguity import NUMBER, SCORE, RULES as AMBIGUITY_RULES
from chat_short_score import RULES as SCORE_RULES

RULES = json.loads((Path(__file__).parent / 'data/chat_score_statement.json').read_text(encoding='utf-8'))
AMBIGUOUS = '(?:' + '|'.join(AMBIGUITY_RULES[key].replace('{score}', SCORE) for key in ('approximate', 'alternatives')) + ')'
QUALIFIED = RULES['qualifier'] + r'[ \t]+' + SCORE
UNCERTAIN = '(?:' + AMBIGUOUS + '|' + QUALIFIED + ')'
MACROS = {'value': '(?:' + SCORE + '|' + UNCERTAIN + ')', 'uncertain': UNCERTAIN,
          'affirmed': '(' + NUMBER + r')(?:[ \t]*(?:/|out of)[ \t]*10)?',
          'qualified': QUALIFIED, 'report': RULES['report'], 'denial': RULES['denial'], 'polite': RULES['polite']}


def compile_pattern(pattern):
    for key, value in MACROS.items():
        pattern = pattern.replace('{' + key + '}', value)
    return re.compile(pattern)


CORRECTIONS = tuple(compile_pattern(pattern) for pattern in RULES['corrections'])
UNCLEAR = tuple(compile_pattern(pattern) for pattern in RULES['unclear'])
assert all(pattern.groups == 1 for pattern in CORRECTIONS)


def score_statement(message, stage):
    if stage != 'ASK_SEVERITY' or not isinstance(message, str) or len(message) > 160:
        return None
    text = message.strip().lower()
    for pattern in CORRECTIONS:
        match = pattern.fullmatch(text)
        if match:
            token = match[1]
            score = int(token) if token.isdigit() else SCORE_RULES['words'][token]
            return {'kind': 'correction', 'score': score}
    return {'kind': 'unclear', 'score': None} if any(pattern.fullmatch(text) for pattern in UNCLEAR) else None
