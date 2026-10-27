"""Split selected initial score clauses; callers validate a fresh complaint."""
import json
from pathlib import Path
import re

from chat_score_ambiguity import score_ambiguity
from chat_score_statement import score_statement

RULES = json.loads((Path(__file__).parent / 'data/chat_initial_score.json').read_text(encoding='utf-8'))
SEPARATOR = re.compile(RULES['separator'], re.IGNORECASE)
INLINE_SEPARATOR = re.compile(RULES['inline_separator'], re.IGNORECASE)
TRAILING_ONSET = re.compile(r'[ \t]*[,;]?[ \t]+((?:' + RULES['inline_onset'] + r')' + RULES['inline_onset_suffix']
                            + r')(?:[ \t]+po)?[.!]*[ \t]*$', re.IGNORECASE)
assert TRAILING_ONSET.groups == 1


def _candidate(message, separator, onset=''):
    for match in separator.finditer(message):
        facts, suffix = message[:match.start()].strip(), message[match.end():].strip()
        if not facts:
            continue
        statement = score_statement(suffix, 'ASK_SEVERITY')
        if statement or score_ambiguity(suffix, 'ASK_SEVERITY'):
            return {'facts': f'{facts}. {onset}' if onset else facts,
                    'score': statement['score'] if statement else None}
    return None


def initial_score(message, stage, *, allow_inline=False):
    if stage not in (None, 'ASK_SYMPTOMS') or not isinstance(message, str) or len(message) > RULES['max_characters']:
        return None
    candidate = _candidate(message, SEPARATOR)
    if candidate:
        return candidate
    if allow_inline is True:
        candidate = _candidate(message, INLINE_SEPARATOR)
        if candidate:
            return candidate
    # Only a finite trailing onset can be moved past a complete score clause.
    onset = TRAILING_ONSET.search(message)
    return _candidate(message[:onset.start()].rstrip(), INLINE_SEPARATOR, onset[1]) if onset else None
