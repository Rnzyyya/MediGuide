"""Preserve two explicit finite pain/stiffness reports without merging details."""
import json
from pathlib import Path
import re

from chat_anatomy import BODY_PATTERN, BY_KEY, normalize_anatomy
from chat_text import requested_language, RULES as TEXT_RULES
from chat_multi_area import POLICY as PAIR_POLICY, label, next_chip

POLICY = json.loads((Path(__file__).parent / 'data/chat_area_reports.json').read_text(encoding='utf-8'))
PATTERNS = [re.compile(pattern.replace('{body}', POLICY['body']).replace('{details}', POLICY['details']).replace('{part}', BODY_PATTERN)
                       .replace('{duration}', TEXT_RULES['assessment_details']['duration_value'])) for pattern in POLICY['patterns']]
CHOICE = POLICY['choice']


def normalize(text):
    return normalize_anatomy(re.sub(r'\s+', ' ', text.lower().strip()))


def report(text):
    if not isinstance(text, str) or len(text) > POLICY['max_report_characters']:
        return None
    value = normalize(text)
    if not any(pattern.fullmatch(value) for pattern in PATTERNS):
        return None
    parts = re.findall(r'\b(?:' + BODY_PATTERN + r')\b', value)
    if len(parts) != 1 or BY_KEY[parts[0]]['group'] not in POLICY['groups']:
        return None
    return {'part': parts[0], 'text': value}


def independent(reports):
    return (len(reports) == 2 and all(reports) and reports[0]['part'] != reports[1]['part']
            and BY_KEY[reports[0]['part']]['group'] != BY_KEY[reports[1]['part']]['group'])


def capture_area_reports(message, source):
    if (not isinstance(message, str) or len(message) > POLICY['max_characters']
            or source.get('stage') not in (None, 'ASK_SYMPTOMS')
            or any(source.get(key) for key in ('original_message', 'originalMessage', 'symptoms', 'focus_required',
                                              'reference_required', 'area_flow', 'area_reports'))):
        return None
    reports = [report(text) for text in re.split(POLICY['separator'], message)]
    return {'reports': [row['text'] for row in reports], 'active': None} if independent(reports) else None


def valid_area_reports(value):
    if (not isinstance(value, dict) or set(value) != {'reports', 'active'}
            or not isinstance(value['reports'], list) or len(value['reports']) != 2):
        return None
    reports = [report(text) for text in value['reports']]
    if not independent(reports) or (value['active'] is not None and not any(row['part'] == value['active'] for row in reports)):
        return None
    return {'reports': [row['text'] for row in reports], 'active': value['active']}


def area_report_turn(message, source):
    saved = valid_area_reports(source.get('area_reports'))
    if not saved or source.get('area_flow') or requested_language(message):
        return None
    reports = [report(text) for text in saved['reports']]
    text = re.sub(r'(?: first| muna)?[.!]?$', '', re.sub(r'^(?:my|ang|sa) ', '', normalize(str(message))))
    selected = next((row for row in reports if row['part'] == text), None)
    remaining = next((row for row in reports if row['part'] != saved['active']), None) if saved['active'] else None
    command = remaining and any(str(message).strip().lower() == next_chip(remaining['part'], language).lower()
                                for language in ('english', 'filipino'))
    if source.get('stage') == 'ASK_SAFETY' and ((selected and remaining and selected['part'] == remaining['part']) or command):
        return {'kind': 'hold'}
    if source.get('safety_screen') or source.get('safety_outcome') in ('urgent', 'uncertain'):
        return None
    if saved['active'] is None and selected:
        return {'kind': 'assess', 'text': selected['text'], 'reports': {**saved, 'active': selected['part']}}
    if remaining and ((selected and selected['part'] == remaining['part']) or (source.get('stage') == 'GUIDANCE' and command)):
        return {'kind': 'assess', 'text': remaining['text'], 'reports': None}
    return None


def keep_area_reports(result, source):
    context = result.get('state', {})
    stored = valid_area_reports(context.get('area_reports'))
    saved = stored or valid_area_reports(source.get('area_reports'))
    if 'area_reports' in context:
        context = {key: value for key, value in context.items() if key != 'area_reports'}
        result = {**result, 'state': context}
    if (not saved or source.get('area_flow') or context.get('area_flow')
            or result.get('is_emergency') or result.get('is_urgent') or result.get('navigate_to')
            or context.get('safety_outcome') in ('urgent', 'uncertain')):
        return result
    reports = [report(text) for text in saved['reports']]
    if saved['active'] is None:
        return ({**result, 'state': {**context, 'area_reports': saved}}
                if context.get('focus_required') is True and context.get('stage') == 'ASK_SYMPTOMS' else result)
    if context.get('focus_required') or context.get('reference_required') or context.get('affected_body_parts') != [saved['active']]:
        return result
    language = context['language']
    remaining = next(row for row in reports if row['part'] != saved['active'])
    chip = next_chip(remaining['part'], language)
    complete = context['stage'] == 'GUIDANCE'
    return {**result, 'state': {**context, 'area_reports': saved},
            'reply': result['reply'] + '<br><br>' + PAIR_POLICY['copy'][language]['offer'].replace('{area}', label(remaining['part'], language).lower())
            if complete and chip not in result.get('chips', []) else result['reply'],
            'chips': list(dict.fromkeys([chip, *result.get('chips', [])])) if complete else result.get('chips', [])}
