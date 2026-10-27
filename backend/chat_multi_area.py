"""Bounded shared-pain pairs; store locations only, not a second assessment."""
import json
from pathlib import Path
import re

from chat_anatomy import BY_KEY, BODY_PATTERN, normalize_anatomy
from chat_text import requested_language

POLICY = json.loads((Path(__file__).parent / 'data/chat_multi_area.json').read_text(encoding='utf-8'))


def supported(key):
    return isinstance(key, str) and key in BY_KEY and BY_KEY[key]['group'] not in {'general', 'boundary'}


def label(key, language):
    return BY_KEY[key]['filipino' if language == 'filipino' else 'label']


def normalized(text):
    return normalize_anatomy(re.sub(r'\s+', ' ', text.lower().strip()))


def next_chip(key, language):
    return POLICY['copy'][language]['next'].replace('{area}', label(key, language))


def valid_area_flow(value):
    if (not isinstance(value, dict) or set(value) != {'parts', 'phase', 'active', 'attempts'}
            or not isinstance(value['parts'], list) or len(value['parts']) != 2
            or not all(supported(key) for key in value['parts']) or len(set(value['parts'])) != 2
            or value['phase'] not in ('confirm', 'choose', 'active')
            or type(value['attempts']) is not int or not 0 <= value['attempts'] <= 1
            or (value['active'] not in value['parts'] if value['phase'] == 'active' else value['active'] is not None)):
        return None
    return {**value, 'parts': list(value['parts'])}


def shared_pain_pair(message):
    if not isinstance(message, str) or len(message) > POLICY['max_characters']:
        return None
    ambiguous = bool(re.search(POLICY['ambiguous_toe'], message, re.I))
    text = normalized(re.sub(POLICY['ambiguous_toe'], 'toes', message, flags=re.I))
    for pattern in POLICY['pair_patterns']:
        match = re.fullmatch(pattern.replace('{part}', BODY_PATTERN), text)
        if (match and match[1] != match[2] and all(supported(key) for key in (match[1], match[2]))
                and BY_KEY[match[1]]['group'] != BY_KEY[match[2]]['group']):
            return {'parts': [match[1], match[2]], 'phase': 'confirm' if ambiguous else 'choose', 'active': None, 'attempts': 0}
    return None


def question(flow, language):
    copy = POLICY['copy'][language]
    confirm = flow['phase'] == 'confirm'
    areas = (' at ' if language == 'filipino' else ' and ').join(
        'toes' if language == 'english' and key == 'toe' else label(key, language).lower() for key in flow['parts'])
    return {'kind': 'question', 'text': copy['confirm'].replace('{areas}', areas) if confirm else copy['choose'],
            'chips': [copy['yes'], copy['no']] if confirm else [label(key, language) for key in flow['parts']], 'flow': flow}


def multi_area_turn(message, source, language):
    flow = valid_area_flow(source.get('area_flow'))
    text = re.sub(r'\s+', ' ', str(message).strip().lower())
    selected = next((key for key in flow['parts'] if normalized(text) == key), None) if flow else None
    if source.get('safety_screen') or source.get('safety_outcome') in ('urgent', 'uncertain'):
        return ({'kind': 'hold'} if source.get('stage') == 'ASK_SAFETY' and flow and flow['phase'] == 'active'
                and selected and selected != flow['active'] else None)
    if not flow:
        fresh = (not source.get('original_message') and not source.get('originalMessage')
                 and not source.get('symptoms') and source.get('stage') in (None, 'ASK_SYMPTOMS')
                 and not source.get('focus_required') and not source.get('reference_required'))
        pair = shared_pain_pair(message) if fresh else None
        return question(pair, language) if pair else None
    if flow['phase'] == 'active':
        remaining = next(key for key in flow['parts'] if key != flow['active'])
        if selected == remaining or (source.get('stage') == 'GUIDANCE' and text == next_chip(remaining, language).lower()):
            return {'kind': 'assess', 'text': f'{remaining} pain', 'flow': None}
        return None
    if requested_language(message):
        return question(flow, language)
    if flow['phase'] == 'confirm':
        if re.fullmatch(POLICY['yes'], text):
            return question({**flow, 'phase': 'choose', 'attempts': 0}, language)
        if re.fullmatch(POLICY['no'], text):
            return {'kind': 'question', 'text': POLICY['copy'][language]['unable'], 'chips': [], 'flow': None}
    elif selected:
        return {'kind': 'assess', 'text': f'{selected} pain', 'flow': {**flow, 'phase': 'active', 'active': selected, 'attempts': 0}}
    if not re.fullmatch(r'(?:yes|yes please|yes po|no|nope|oo|opo|tama|tama po|hindi|hindi po|both|pareho|not sure|hindi ko alam|what|ano)[.!?]?', text):
        return None
    return ({'kind': 'question', 'text': POLICY['copy'][language]['unable'], 'chips': [], 'flow': None}
            if flow['attempts'] == 1 else question({**flow, 'attempts': 1}, language))


def keep_area_flow(result, source):
    context = result.get('state', {})
    stored = valid_area_flow(context.get('area_flow'))
    flow = stored or valid_area_flow(source.get('area_flow'))
    if 'area_flow' in context:
        context = {key: value for key, value in context.items() if key != 'area_flow'}
        result = {**result, 'state': context}
    if (result.get('is_emergency') or result.get('is_urgent') or result.get('navigate_to')
            or context.get('safety_outcome') in ('urgent', 'uncertain')):
        return result
    if stored and stored['phase'] in ('confirm', 'choose'):
        return {**result, 'state': {**context, 'area_flow': stored}}
    if (not flow or flow['phase'] != 'active' or context.get('focus_required') or context.get('reference_required')
            or context.get('affected_body_parts') != [flow['active']]):
        return result
    language = context['language']
    remaining = next(key for key in flow['parts'] if key != flow['active'])
    complete = context['stage'] == 'GUIDANCE'
    return {**result, 'state': {**context, 'area_flow': flow},
            'reply': result['reply'] + '<br><br>' + POLICY['copy'][language]['offer'].replace('{area}', label(remaining, language).lower())
            if complete and next_chip(remaining, language) not in result.get('chips', []) else result['reply'],
            'chips': list(dict.fromkeys([next_chip(remaining, language), *result.get('chips', [])])) if complete else result.get('chips', [])}
