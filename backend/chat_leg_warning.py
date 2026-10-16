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


def _asserted_clause(value):
    hypothetical = re.search(POLICY['hypothetical'], value)
    return value[:hypothetical.start()] if hypothetical and not _matches('uncertain', value[:hypothetical.start()]) else value


def _reported(text):
    value = _clean(text)
    resolved_history = _matches('historical', value) and _matches('resolved', value) and not _matches('ongoing', value)
    return '; '.join(' '.join(_names(clause)) if resolved_history and _matches('historical', clause) else clause
                     for sentence in re.split(r'[.!?;,]', value)
                     for clause in re.split(POLICY['clause_separator'], _asserted_clause(sentence)))


def _coordinated_warning(message):
    value = _clean(message)
    resolved_history = _matches('historical', value) and _matches('resolved', value) and not _matches('ongoing', value)
    urgent = uncertain = False
    for sentence in map(_asserted_clause, re.split(r'[.!?;,]', value)):
        if resolved_history and _matches('historical', sentence):
            continue
        for match in re.finditer(POLICY['coordinated_swelling'].replace('{body}', BODY_PATTERN), sentence):
            if match[1] not in LEG_SITES and match[2] not in LEG_SITES:
                continue
            if _matches('uncertain', sentence[:match.end()]):
                uncertain = True
            else:
                urgent = True
    return urgent, uncertain


def leg_warning(message, previous=''):
    current, history = _reported(message), _reported(previous)
    old_names = _names(history)
    inherit = (not _names(current) and old_names and all(part in LEG_SITES for part in old_names)
               and any(_matches(key, current) for key in ('swelling', 'colour', 'cardiopulmonary')))
    text = f'{history}. {current}' if inherit else current
    leg = pain = potential = False
    urgent, uncertain = _coordinated_warning(message)
    leg_symptom = urgent or uncertain
    for clause in re.split(POLICY['clause_separator'], text):
        parts = _names(clause)
        if parts:
            leg = all(part in LEG_SITES for part in parts)
            pain = False
            potential = False
        if not leg:
            continue
        potential = potential or _matches('uncertain', clause)
        pain = pain or _matches('pain', re.sub(POLICY['cardiopulmonary'], ' ', clause))
        swollen = _matches('swelling', clause)
        leg_symptom = leg_symptom or pain or swollen
        if swollen or (pain and _matches('colour', clause)):
            if potential:
                uncertain = True
            else:
                urgent = True
    outcome = 'emergency' if leg_symptom and _matches('cardiopulmonary', text) else 'urgent' if urgent else 'uncertain' if uncertain else None
    return {'outcome': outcome, 'text': f'{str(previous)[:2000]}. {message}' if inherit else message} if outcome else None
