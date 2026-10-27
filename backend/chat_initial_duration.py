"""Split finite duration clauses; callers validate fresh single-concern facts."""
import json
from pathlib import Path
import re

from chat_duration_reply import duration_reply, pattern_source, RULES as DURATION_RULES
from chat_initial_score import INLINE_SEPARATOR
from chat_score_ambiguity import score_ambiguity
from chat_score_statement import score_statement

RULES = json.loads((Path(__file__).parent / 'data/chat_initial_duration.json').read_text(encoding='utf-8'))
INTERNAL_SEPARATOR = re.compile(RULES['internal_separator'])
UNPUNCTUATED_CORRECTIONS = [re.compile(pattern_source(pattern), re.IGNORECASE) for pattern in RULES['unpunctuated_corrections']]
TEMPORAL_SPANS = [re.compile(r'\b(?:' + pattern_source(pattern) + r')(?=$|[ \t.!?])', re.IGNORECASE)
                  for pattern in [*RULES['unpunctuated_corrections'], *DURATION_RULES['denied'],
                                  DURATION_RULES['alternatives'] + '{polite}[.!]*']]
assert all(pattern.groups == 2 for pattern in UNPUNCTUATED_CORRECTIONS)


def unpunctuated_duration(message, detector, allow_score_details=False):
    if re.search(r'[,;\r\n]', message):
        return None
    spans = []
    for pattern in TEMPORAL_SPANS:
        for match in pattern.finditer(message):
            spans.append((match.start(), match.end(), match[0]))
            if len(spans) > RULES['max_temporal_matches']:
                return None
    for start, end, text in sorted(spans, key=lambda item: (item[0] - item[1], item[0])):
        # A correction must include its denied fragment; separate onsets cannot be discarded.
        if any(left < start or right > end for left, right, _ in spans):
            continue
        answer = duration_reply(text, 'ASK_DURATION', detector)
        if not answer:
            for pattern in UNPUNCTUATED_CORRECTIONS:
                match = pattern.fullmatch(text)
                if match:
                    answer = duration_reply(f'{match[1]}, {match[2]}', 'ASK_DURATION', detector)
                    break
        if not answer:
            continue
        facts = re.sub(r'\s+', ' ', message[:start] + ' ' + message[end:]).strip()
        if not facts or detector(facts) in ('acute', 'days', 'chronic'):
            continue
        if allow_score_details is not True:
            for boundary in INLINE_SEPARATOR.finditer(facts):
                score = facts[boundary.end():].strip()
                if score_statement(score, 'ASK_SEVERITY') or score_ambiguity(score, 'ASK_SEVERITY'):
                    return None
        return {'facts': facts, 'answer': answer}
    return None


def internal_duration(message, detector, allow_score_details=False):
    clauses = [text.strip() for text in INTERNAL_SEPARATOR.split(message)]
    if not 2 <= len(clauses) <= RULES['max_clauses'] or not all(clauses):
        return None
    # Try complete corrections before their shorter denied fragments.
    for width in range(len(clauses) - 1, 0, -1):
        for start in range(len(clauses) - width + 1):
            answer = duration_reply(', '.join(clauses[start:start + width]), 'ASK_DURATION', detector)
            if not answer:
                continue
            facts = ' '.join(clauses[:start] + clauses[start + width:])
            if detector(facts) in ('acute', 'days', 'chronic'):
                continue
            if allow_score_details is not True:
                for boundary in INLINE_SEPARATOR.finditer(facts):
                    score = facts[boundary.end():].strip()
                    if score_statement(score, 'ASK_SEVERITY') or score_ambiguity(score, 'ASK_SEVERITY'):
                        return None
            return {'facts': facts, 'answer': answer}
    return None


def initial_duration(message, stage, detector, *, allow_score_details=False):
    if stage not in (None, 'ASK_SYMPTOMS') or not isinstance(message, str) or len(message) > RULES['max_characters']:
        return None
    for boundary in INLINE_SEPARATOR.finditer(message):
        head = message[:boundary.start()].strip()
        answer = duration_reply(message[boundary.end():].strip(), 'ASK_DURATION', detector)
        if not head or not answer:
            continue
        if detector(head) in ('acute', 'days', 'chronic'):
            return None
        # Do not let duration splitting override a recognized score statement.
        if allow_score_details is not True:
            for score_boundary in INLINE_SEPARATOR.finditer(head):
                score = head[score_boundary.end():].strip()
                if score_statement(score, 'ASK_SEVERITY') or score_ambiguity(score, 'ASK_SEVERITY'):
                    return None
        return {'facts': head, 'answer': answer}
    return (internal_duration(message, detector, allow_score_details)
            or unpunctuated_duration(message, detector, allow_score_details))
