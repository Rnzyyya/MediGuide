"""Display-only selected symptom union; never change assessment state or urgency."""
import json
from pathlib import Path
import re

from chat_anatomy import BODY_PATTERN, normalize_anatomy
from chat_text import affirmed_text

RULES = json.loads((Path(__file__).parent / 'data/chat_symptom_summary_rules.json').read_text(encoding='utf-8'))
PATTERNS = [(key, re.compile(r'\b(?:' + pattern + r')\b')) for key, pattern in RULES['patterns'].items()]
TOKEN = '(?:' + '|'.join(RULES['patterns'].values()) + ')'
COMMA_LIST = r'(?:\s*,\s*' + TOKEN + ')+' + RULES['list_separator'] + TOKEN
DENIAL = re.compile(r'\b' + RULES['denial_prefix'] + '(?:(?:' + BODY_PATTERN + r')\s+)?' + TOKEN
                    + '(?:' + COMMA_LIST + '|(?:' + RULES['list_separator'] + TOKEN + r')*)\b')


def keys_in(text):
    return [key for key, pattern in PATTERNS if pattern.search(text)]


def reported_symptoms(symptoms, original):
    raw = normalize_anatomy(str(original or '')[:2000].replace('\u2019', "'"))
    report = re.sub(RULES['non_report_clause'], ' ', raw)
    current = keys_in(affirmed_text(DENIAL.sub(' ', report)))
    denied = set(keys_in(raw)) - set(current)
    labels = [value[:160] for value in (symptoms if isinstance(symptoms, list) else []) if isinstance(value, str)][:10]
    labels = [value for value in labels if not any(key in denied for key in keys_in(value.lower()))]
    # Presentation only: preserve existing labels and append missing affirmative types.
    represented = {key for value in labels for key in keys_in(value.lower())}
    labels.extend(key for key in current if key not in represented)
    return list(dict.fromkeys(labels))
