"""Invalidate bounded corrected details, retaining the remaining affirmed history."""
import json
from pathlib import Path
import re

from chat_text import RULES as TEXT_RULES, has_separate_details, retract_symptoms
from chat_duration_reply import duration_reply, RULES as DURATION_RULES
from chat_score_statement import score_statement, RULES as SCORE_RULES
from chat_score_ambiguity import score_ambiguity
from chat_initial_score import initial_score
from chat_initial_duration import initial_duration
from chat_initial_uncertainty import initial_uncertainty
from chat_short_score import short_pain_score

POLICY = json.loads((Path(__file__).parent / 'data/chat_followup_uncertainty.json').read_text(encoding='utf-8'))
SCORE_HISTORY = re.compile(r'\b(?:(?:' + SCORE_RULES['report'] + r'|pain score(?: is| ay)?|score(?: is| ay)?)\s+)?'
                           + TEXT_RULES['assessment_details']['severity_value'] + r'\b', re.IGNORECASE)
ONSET_HISTORY = re.compile(r'\b(?:' + DURATION_RULES['atom'] + r')\b', re.IGNORECASE)
WHOLE_ONSET = re.compile(r'^(?:' + DURATION_RULES['atom'] + r')' + DURATION_RULES['polite'] + r'[.!]*$', re.IGNORECASE)
TRAILING_ONSET = re.compile(r'[ \t]+(' + DURATION_RULES['atom'] + r')' + DURATION_RULES['polite'] + r'[.!]*$', re.IGNORECASE)
SCORE_REPORT = re.compile(r'^(?:' + SCORE_RULES['report'] + r')[ \t]+', re.IGNORECASE)


def retained_history(history, fields, source):
    remove = set(fields) | {field for field in ('severity', 'duration')
                            if not source.get(field) or source.get(field + '_uncertain') is True}
    if 'severity' in remove:
        history = SCORE_HISTORY.sub(' ', history)
    if 'duration' in remove:
        history = ONSET_HISTORY.sub(' ', history)
    history = re.sub(r'\s*([;,.])(?:\s*[;,.])*\s*', r'\1 ', history)
    return re.sub(r'\s+', ' ', history).strip(' \t\r\n,;.')


def clear_score(text):
    statement = score_statement(text, 'ASK_SEVERITY')
    if statement:
        return statement['score']
    answer = SCORE_REPORT.sub('', text, count=1)
    scaled = re.fullmatch(r'(10|[0-9])[ \t]*(?:/|out of)[ \t]*10[.!]*', answer, re.IGNORECASE)
    return int(scaled[1]) if scaled else short_pain_score(answer, 'ASK_SEVERITY')


def sequential_history(history):
    clauses = re.split(r'\.[ \t]+', history)
    if len(clauses) < 2 or len(clauses) > POLICY['max_history_clauses'] or has_separate_details(clauses[0]):
        return history
    latest = {}
    for clause in clauses[1:]:
        score = clear_score(clause)
        if score is not None:
            latest['severity'] = f'{score}/10'
        elif WHOLE_ONSET.fullmatch(clause):
            latest['duration'] = clause
        else:
            return history
    # Only standalone confirmed answers may supersede an earlier history value.
    first = retained_history(clauses[0], latest, {'severity': True, 'duration': True})
    return '. '.join(filter(None, (first, latest.get('severity'), latest.get('duration'))))


def unknown_score(text, duration_detector):
    statement = score_statement(text, 'ASK_SEVERITY')
    if statement:
        return {'facts': ''} if statement['score'] is None else None
    if score_ambiguity(text, 'ASK_SEVERITY'):
        return {'facts': ''}
    candidate = initial_score(text, 'ASK_SYMPTOMS', allow_inline=True)
    return candidate if (candidate and candidate['score'] is None and not SCORE_HISTORY.search(candidate['facts'])
                         and duration_detector(candidate['facts']) == 'unknown') else None


def followup_uncertainty(message, source, duration_detector):
    if (not isinstance(source, dict) or source.get('stage') not in ('GUIDANCE', 'ASK_SEVERITY', 'ASK_DURATION')
            or source.get('focus_required') or source.get('reference_required') or source.get('safety_screen')
            or source.get('safety_outcome') in ('urgent', 'uncertain')
            or not isinstance(message, str) or len(message) > POLICY['max_message_characters']):
        return None
    history = source.get('original_message', source.get('originalMessage'))
    if not isinstance(history, str) or not history.strip() or len(history) > POLICY['max_history_characters']:
        return None
    history = sequential_history(history)
    if has_separate_details(history):
        return None
    history = retract_symptoms(history, message)
    text = re.sub(POLICY['correction_prefix'], '', message.strip().lower(), count=1)
    text = re.sub(POLICY['onset_connector'], '; ', text)
    score = score_statement(text, 'ASK_SEVERITY')
    onset = duration_reply(text, 'ASK_DURATION', duration_detector)
    # Preserve clear whole corrections instead of interpreting their denied suffix.
    if (score and score['score'] is not None) or (onset and not onset['unclear']):
        return None

    def finish(facts, fields):
        if not facts or len(facts) > POLICY['max_history_characters'] or has_separate_details(facts):
            return None
        return {'facts': facts, 'fields': fields}

    both = retained_history(history, ('severity', 'duration'), source)
    combined = initial_uncertainty(f'{both}; {text}', 'ASK_SYMPTOMS', duration_detector)
    if combined and not SCORE_HISTORY.search(combined['facts']) and duration_detector(combined['facts']) == 'unknown':
        return finish(combined['facts'], ['severity', 'duration'])
    trailing = TRAILING_ONSET.search(text)
    if trailing:
        head = text[:trailing.start()].strip().rstrip(';,').strip()
        uncertain = unknown_score(head, duration_detector)
        if uncertain and duration_detector(trailing[1]) != 'unknown':
            return finish('; '.join(filter(None, (both, uncertain['facts'], trailing[1]))), ['severity'])
    mixed_onset = initial_duration(text, 'ASK_SYMPTOMS', duration_detector, allow_score_details=True)
    if (mixed_onset and mixed_onset['answer']['unclear'] and not unknown_score(mixed_onset['facts'], duration_detector)
            and len(SCORE_HISTORY.findall(mixed_onset['facts'])) == 1):
        return finish(both + '; ' + mixed_onset['facts'], ['duration'])
    if (score and score['score'] is None) or score_ambiguity(text, 'ASK_SEVERITY'):
        return finish(retained_history(history, ('severity',), source), ['severity'])
    score = initial_score(text, 'ASK_SYMPTOMS', allow_inline=True)
    if score and score['score'] is None and not SCORE_HISTORY.search(score['facts']):
        return finish(retained_history(history, ('severity',), source) + '; ' + score['facts'], ['severity'])
    if onset and onset['unclear']:
        return finish(retained_history(history, ('duration',), source), ['duration'])
    onset = initial_duration(text, 'ASK_SYMPTOMS', duration_detector)
    if onset and onset['answer']['unclear'] and duration_detector(onset['facts']) == 'unknown':
        return finish(retained_history(history, ('duration',), source) + '; ' + onset['facts'], ['duration'])
    return None
