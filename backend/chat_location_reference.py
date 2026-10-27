"""Confirm moved versus additional pain before attributing a bounded new report."""
import json
import re
from pathlib import Path
from chat_anatomy import BODY_PATTERN, BY_KEY, normalize_anatomy
from chat_area_reports import report, valid_area_reports, POLICY as REPORT_POLICY
from chat_text import requested_language

DATA = Path(__file__).parent / 'data'
POLICY = json.loads((DATA / 'chat_location_reference.json').read_text(encoding='utf-8'))
SCOPE = json.loads((DATA / 'chat_scope_rules.json').read_text(encoding='utf-8'))
BODY = REPORT_POLICY['body'].replace('{part}', BODY_PATTERN)
CUES = [re.compile(pattern.replace('{body}', BODY)) for pattern in POLICY['bare_patterns'] + POLICY['patterns']]
CANDIDATE = re.compile('(' + BODY + r') hurts(?: .+)?[.!]?')


def normalize(text):
    return normalize_anatomy(re.sub(r'\s+', ' ', text.lower().strip()))


def simple_pain(text):
    parsed = report(text)
    return parsed if parsed and re.search(r'\b(?:hurts?|aches?|masakit|sumasakit)\b', parsed['text']) else None


def candidate(text):
    if not isinstance(text, str) or len(text) > POLICY['max_report_characters']:
        return None
    value = normalize(text)
    named = re.findall(r'\b(?:' + BODY_PATTERN + r')\b', value)
    if (not CANDIDATE.fullmatch(value) or not re.fullmatch(r"[a-z0-9 /,.'-]+", value)
            or re.search(SCOPE['non_report'], value) or len(named) != 1
            or BY_KEY[named[0]]['group'] not in REPORT_POLICY['groups']):
        return None
    return {'part': named[0], 'text': value}


def independent(before, after):
    return bool(before and after and before['part'] != after['part']
                and BY_KEY[before['part']]['group'] != BY_KEY[after['part']]['group'])


def valid_location_reference(value):
    if (not isinstance(value, dict) or set(value) != {'attempts', 'before', 'candidate'}
            or type(value['attempts']) is not int or value['attempts'] not in (0, 1)):
        return None
    before, after = simple_pain(value['before']), candidate(value['candidate'])
    return {'before': before['text'], 'candidate': after['text'], 'attempts': value['attempts']} if independent(before, after) else None


def location_reference_turn(message, source):
    if (not isinstance(message, str) or len(message) > POLICY['max_message_characters']
            or any(source.get(key) for key in ('focus_required', 'reference_required', 'area_flow', 'area_reports'))):
        return None
    saved = valid_location_reference(source.get('location_reference')) if source.get('stage') == 'ASK_SYMPTOMS' else None
    if saved:
        if source.get('safety_screen') or source.get('safety_screened') and source.get('safety_outcome') != 'clear':
            return {'kind': 'hold'}
        text = re.sub(r'[.!]$', '', re.sub(r'\s+', ' ', message.strip().lower()))
        if requested_language(message):
            return {'kind': 'question', 'pending': saved}
        for language in ('english', 'filipino'):
            if text == POLICY['copy'][language]['moved'].lower():
                return {'kind': 'moved', 'pending': saved}
            if text == POLICY['copy'][language]['both'].lower():
                return {'kind': 'both', 'pending': saved}
        if re.fullmatch(POLICY['ambiguous'], text):
            return ({'kind': 'unable', 'pending': saved} if saved['attempts'] == 1
                    else {'kind': 'question', 'pending': {**saved, 'attempts': 1}})
        return None
    if source.get('stage') not in POLICY['stages']:
        return None
    value = normalize(message)
    match = next((found for pattern in CUES if (found := pattern.fullmatch(value))), None)
    if not match:
        return None
    details = match[2] if match.lastindex > 1 else ''
    after = candidate(f'{match[1]} hurts {details}')
    if not after:
        return None
    # Keep retained safety ahead of the narrower simple-pain history gate.
    if source.get('safety_screen') or source.get('safety_screened') and source.get('safety_outcome') != 'clear':
        return {'kind': 'hold'}
    before = simple_pain(source.get('original_message', source.get('originalMessage')))
    if independent(before, after):
        return {'kind': 'question', 'pending': {'before': before['text'], 'candidate': after['text'], 'attempts': 0}}
    history = source.get('original_message', source.get('originalMessage'))
    if not isinstance(history, str) or len(history) > POLICY['max_report_characters']:
        return None
    previous = normalize(history)
    named = re.findall(r'\b(?:' + BODY_PATTERN + r')\b', previous)
    if (len(named) != 1 or BY_KEY[named[0]]['group'] not in REPORT_POLICY['groups']
            or re.search(SCOPE['non_report'], previous) or not re.search(SCOPE['symptom'], previous)):
        return None
    # Do not infer which previous symptom moved to the newly named area.
    return {'kind': 'clarify', 'parts': [after['part']], 'candidate': after['text']} if independent({'part': named[0]}, after) else None


def location_reference_question(pending, language):
    before, after = simple_pain(pending['before']), candidate(pending['candidate'])
    key = 'filipino' if language == 'filipino' else 'label'
    copy = POLICY['copy'][language]
    return {'text': copy['question'].replace('{before}', BY_KEY[before['part']][key].lower()).replace('{after}', BY_KEY[after['part']][key].lower()),
            'chips': [copy['moved'], copy['both']], 'parts': [before['part'], after['part']]}


def location_reference_unable(language):
    return POLICY['copy'][language]['unable']


def location_reference_reports(pending, state):
    if not isinstance(state.get('original_message'), str):
        return None
    affirmed = re.sub(r'\s+', ' ', re.sub(r'[.;]', ' ', state['original_message'])).strip()
    after = simple_pain(affirmed)
    return valid_area_reports({'reports': [pending['before'], after['text']], 'active': after['part']}) if after else None
