"""Finite whole-answer clarification, never a score-to-urgency rule."""
import json
from pathlib import Path
import re

from chat_short_score import RULES as SCORE_RULES

RULES = json.loads((Path(__file__).parent / 'data/chat_score_ambiguity.json').read_text(encoding='utf-8'))
COPY = RULES['clarify']
NUMBER = r'(?:10|[0-9]|' + '|'.join(SCORE_RULES['words']) + ')'
SCORE = NUMBER + r'(?:[ \t]*(?:/|out of)[ \t]*10)?'
PATTERNS = {key: re.compile(RULES[key].replace('{score}', SCORE)) for key in ('approximate', 'alternatives')}
TOKENS = re.compile(r'\b' + NUMBER + r'\b')


def score_ambiguity(message, stage):
    if stage != 'ASK_SEVERITY' or not isinstance(message, str) or len(message) > 80:
        return None
    text = message.strip().lower()
    if PATTERNS['approximate'].fullmatch(text):
        return 'approximate'
    if not PATTERNS['alternatives'].fullmatch(text):
        return None
    # Remove scale denominators before comparing the actual score alternatives.
    values = {int(token) if token.isdigit() else SCORE_RULES['words'][token]
              for token in TOKENS.findall(re.sub(RULES['denominator'], '', text))}
    return 'alternatives' if len(values) > 1 else None
