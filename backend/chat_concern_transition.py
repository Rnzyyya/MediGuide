"""Recognize a bounded explicit location change; callers retain safety priority."""
import json
import re
from pathlib import Path
from chat_text import laterality, RULES

POLICY = json.loads((Path(__file__).parent / 'data/chat_concern_transition.json').read_text(encoding='utf-8'))
DETAIL = re.compile(r'\b(?:' + RULES['assessment_details']['severity_value'] + r'|'
                    + RULES['assessment_details']['duration_value'] + r')\b', re.IGNORECASE)


def concern_transition(message, source, current_parts, old_parts, has_signal):
    if (not isinstance(message, str) or len(message) > POLICY['max_message_characters']
            or not isinstance(source, dict) or source.get('stage') not in POLICY['stages']
            or source.get('focus_required') or source.get('reference_required') or has_signal is not True or not DETAIL.search(message)
            or not isinstance(current_parts, list) or not isinstance(old_parts, list)
            or len(current_parts) != 1 or len(old_parts) != 1
            or any(not isinstance(part, str) or part in ('bone', 'muscle', 'joint') for part in current_parts + old_parts)):
        return False
    history = source.get('original_message', source.get('originalMessage'))
    if not isinstance(history, str) or not history.strip() or len(history) > POLICY['max_history_characters']:
        return False
    if current_parts[0] != old_parts[0]:
        return True
    before = source.get('side') if source.get('side') in ('left', 'right') else laterality(history)
    after = laterality(message)
    return before in ('left', 'right') and after in ('left', 'right') and before != after
