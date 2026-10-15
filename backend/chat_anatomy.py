"""Shared patient-facing anatomy vocabulary; not a diagnostic atlas."""
import json
import re
from pathlib import Path

CATALOG = json.loads((Path(__file__).parent / "data/chat_anatomy.json").read_text(encoding="utf-8"))
PARTS = CATALOG["parts"]
BY_KEY = {part["key"]: part for part in PARTS}
FILIPINO_LABELS = {part["key"]: part["filipino"].lower() for part in PARTS}
BODY_PATTERN = "|".join(re.escape(key) for key in sorted(BY_KEY, key=len, reverse=True))
def alias_key(value):
    return re.sub(r"[\s-]+", " ", value)


ALIASES = {alias_key(alias): part["key"] for part in PARTS for alias in [part["key"], *part["aliases"], *part["tl"]]}
ALIAS_PATTERN = re.compile(r"\b(?:" + "|".join(r"[\s-]+".join(re.escape(word) for word in alias.split()) for alias in sorted(ALIASES, key=len, reverse=True)) + r")\b")


def normalize_anatomy(text):
    value = re.sub(r"\b(ng|of(?:[\s-]+my|[\s-]+the)?)[\s-]+(?:(?:left|right|kaliwang|kanang|aking)[\s-]+)+", r"\1 ", str(text).lower())
    return ALIAS_PATTERN.sub(lambda match: ALIASES[alias_key(match[0])], value)


def anatomy_parents(parts):
    return [BY_KEY.get(key, {}).get("parent", key) for key in parts]


def anatomy_warning_text(text):
    value = re.sub(rf"\b(?:{BODY_PATTERN})\b", lambda match: BY_KEY[match[0]]["parent"], normalize_anatomy(text))
    return re.sub(r"\b(?:not|no|without|hindi|di|walang)\s+(?:cold|pale|blue|malamig|maputla|nangingitim)\b", " ", value)


def remove_denied_anatomy(text):
    return re.sub(rf"\b(?:no|without|denies|walang)\s+(?:{BODY_PATTERN})\s+(?:pain|swelling|stiffness|numbness|tingling|weakness)\b", " ", text)


def anatomy_question(text, language):
    value = str(text).lower().strip()
    if not re.search(CATALOG['clarification_symptoms'], value) and value not in CATALOG['ambiguous_terms']:
        return None
    term = next((term for term in CATALOG['ambiguous_terms'] if re.search(rf"\b{re.escape(term)}\b", value)), None)
    return CATALOG['clarifications'][term][language] if term else None


def anatomy_options(text, language):
    term = next((term for term in CATALOG['ambiguous_terms'] if re.search(rf"\b{re.escape(term)}\b", str(text).lower())), None)
    return list(CATALOG['clarification_choices'][term][language]) if term else []
