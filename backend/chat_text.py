"""Small, explicit text rules shared with the browser fallback."""

import json
import re
from pathlib import Path

RULES = json.loads((Path(__file__).parent / "data" / "chat_rules.json").read_text())
NEGATION = re.compile(
    rf"\b{RULES['negation_prefix']}\s+{RULES['negatable_terms']}"
    rf"(?:\s+(?:and|or|at|o)\s+{RULES['negatable_terms']})*\b",
    re.IGNORECASE,
)


def affirmed_text(text):
    text = str(text or "").lower().replace("\u2019", "'")
    for alias, replacement in RULES["aliases"].items():
        text = re.sub(rf"\b{re.escape(alias)}\b", replacement, text)
    # Restrict negation to known symptom lists; never remove "cannot walk/breathe".
    return NEGATION.sub(" ", text)


def general_emergency(text):
    return any(re.search(pattern, affirmed_text(text)) for pattern in RULES["emergency_patterns"])


def laterality(text):
    text = affirmed_text(text)
    text = re.sub(r"\b(?:not|hindi|di)\s+(?:the |my |ang )?(?:left|right|kaliwa|kanan)(?:ng)?\b", "", text)
    if re.search(r"\b(?:both|bilateral|pareho|magkabilang|dalawang)\b", text):
        return "both"
    matches = list(re.finditer(r"\b(left|right|kaliwa|kanan)(?:ng)?\b", text))
    if not matches:
        return None
    return "left" if matches[-1][1].startswith(("left", "kaliwa")) else "right"
