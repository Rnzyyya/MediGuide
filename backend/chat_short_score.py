"""Whole-answer score grammar, only for the pending severity question."""
import json
from pathlib import Path
import re

RULES = json.loads((Path(__file__).parent / 'data/chat_short_score.json').read_text(encoding='utf-8'))
ANSWER = re.compile(RULES['answer_pattern'])


def short_pain_score(message, stage):
    if stage != 'ASK_SEVERITY' or not isinstance(message, str) or len(message) > 80:
        return None
    match = ANSWER.fullmatch(message.strip().lower())
    if not match:
        return None
    token = match[1]
    return int(token) if token.isascii() and token.isdigit() else RULES['words'].get(token)
