"""Conservative escalation only, never diagnosis or exclusion of a condition."""
import json
import re
from pathlib import Path

from chat_anatomy import BODY_PATTERN, normalize_anatomy, remove_denied_anatomy
from chat_text import affirmed_text

POLICY = json.loads((Path(__file__).parent / 'data/chat_leg_warning.json').read_text(encoding='utf-8'))
LEG_SITES = set(POLICY['leg_sites'])


def _names(text):
    return re.findall(rf'\b(?:{BODY_PATTERN})\b', text)


def _matches(key, text):
    return bool(re.search(POLICY[key], text))


def _clean(text):
    value = remove_denied_anatomy(normalize_anatomy(affirmed_text(str(text or '')[:2000])))
    value = re.sub(POLICY['denied_colour'], ' ', value)
    return re.sub(POLICY['denied_signs'], ' ', value)


def _reported(text):
    return '; '.join(clause for clause in re.split(POLICY['clause_separator'], _clean(text))
                     if not _matches('hypothetical', clause))


def leg_warning(message, previous=''):
    current, history = _reported(message), _reported(previous)
    old_names = _names(history)
    inherit = (not _names(current) and old_names and all(part in LEG_SITES for part in old_names)
               and any(_matches(key, current) for key in ('swelling', 'colour', 'cardiopulmonary')))
    text = f'{history}. {current}' if inherit else current
    leg = pain = leg_symptom = urgent = False
    for clause in re.split(POLICY['clause_separator'], text):
        parts = _names(clause)
        if parts:
            leg = all(part in LEG_SITES for part in parts)
            pain = False
        if not leg:
            continue
        pain = pain or _matches('pain', re.sub(POLICY['cardiopulmonary'], ' ', clause))
        swollen = _matches('swelling', clause)
        leg_symptom = leg_symptom or pain or swollen
        urgent = urgent or swollen or (pain and _matches('colour', clause))
    outcome = 'emergency' if leg_symptom and _matches('cardiopulmonary', text) else 'urgent' if urgent else None
    return {'outcome': outcome, 'text': f'{str(previous)[:2000]}. {message}' if inherit else message} if outcome else None
