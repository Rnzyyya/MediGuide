"""Conservative fallback advice selection, not diagnosis or urgency detection."""
import json
from pathlib import Path

from chat_anatomy import PARTS

POLICY = json.loads((Path(__file__).parent / 'data/chat_region_care.json').read_text(encoding='utf-8'))
KNOWN = {part['key'] for part in PARTS}
JOINT_SITES = set(POLICY['joint_advice_sites'])
LEG_SITES = set(POLICY['leg_sites'])


def region_care(category, body_parts, language):
    if category not in {'joint', 'joint_pain'}:
        return None
    parts = set(body_parts).intersection(KNOWN)
    if not parts.difference(JOINT_SITES):
        return None
    copy = POLICY.get(language, POLICY['english'])
    return [*copy['guidance'], copy['leg_safety'] if parts.intersection(LEG_SITES) else copy['general_safety']]
