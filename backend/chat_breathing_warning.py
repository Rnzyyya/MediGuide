"""Finite reported breathing-warning routing, never diagnosis or exclusion."""
import json
from pathlib import Path
import re
from chat_text import affirmed_text

POLICY = json.loads((Path(__file__).parent / 'data/chat_breathing_warning.json').read_text(encoding='utf-8'))


def breathing_warning(message):
    value = re.sub(r'\s+', ' ', affirmed_text(str(message or '')[:2000]))
    denied = POLICY['denial_prefix'] + '(?:' + POLICY['severe'] + '|' + POLICY['reported'] + ')'
    urgent = False
    for clause in re.split(r'[.!?;]', re.sub(denied, ' ', value)):
        hypothetical = re.search(POLICY['hypothetical'], clause)
        if hypothetical and not re.search(POLICY['uncertain'], clause[:hypothetical.start()]):
            clause = clause[:hypothetical.start()]
        if re.search(POLICY['severe'], clause):
            return 'emergency'
        urgent = urgent or bool(re.search(POLICY['reported'], clause))
    return 'urgent' if urgent else None
