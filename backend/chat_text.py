"""Small, explicit text rules shared with the browser fallback."""

import json
import re
from pathlib import Path

RULES = json.loads((Path(__file__).parent / "data" / "chat_rules.json").read_text())
TYPO_RULES = json.loads((Path(__file__).parent / "data" / "chat_typo_rules.json").read_text())
EMERGENCY_COPY = json.loads((Path(__file__).parent / "data" / "chat_emergency_copy.json").read_text())
NEGATABLE_TERMS = rf"(?:{RULES['saddle_warning']['negatable_terms']}|{RULES['negatable_terms']})"
NEGATION = re.compile(
    rf"\b{RULES['negation_prefix']}\s+{NEGATABLE_TERMS}"
    # A comma-only new clause must not inherit the previous symptom's denial.
    rf"(?:(?:\s*,\s*{NEGATABLE_TERMS})+"
    rf"{RULES['negation_list_separator']}{NEGATABLE_TERMS}"
    rf"|(?:{RULES['negation_list_separator']}{NEGATABLE_TERMS})*)\b",
    re.IGNORECASE,
)


def _normalize_aliases(text):
    text = str(text or "").lower().replace("\u2019", "'")
    # Whole word tokens preserve identifiers, numbers and ambiguous leg/leeg/paa.
    text = re.sub(r"\w+", lambda match: TYPO_RULES["aliases"].get(match[0], match[0]), text)
    for alias, replacement in RULES["aliases"].items():
        text = re.sub(rf"\b{re.escape(alias)}\b", replacement, text)
    # Never infer ambiguous "m", bare units, decimal/negative or oversized counts.
    duration = RULES['numeric_duration_aliases']
    return re.sub(duration['pattern'], lambda match: f"{match[1]} {duration['units'][match[2]]}", text)


def affirmed_text(text):
    # Restrict negation to known symptom lists; never remove "cannot walk/breathe".
    return NEGATION.sub(" ", _normalize_aliases(text))


def retract_symptoms(original, message):
    """Apply explicit corrections only; safety checks still use the original history."""
    text = _normalize_aliases(message)
    if not re.search(RULES["correction_prefix"], text):
        return original
    denied = " ".join(match.group() for match in NEGATION.finditer(text))
    for pattern in RULES["retractable_symptoms"]:
        if re.search(rf"\b{pattern}\b", denied):
            original = re.sub(rf"\b{pattern}\b", " ", original, flags=re.IGNORECASE)
    return original


def general_emergency(text):
    return any(re.search(pattern, affirmed_text(text)) for pattern in RULES["emergency_patterns"])


def saddle_emergency(text):
    # Keep saddle/control clauses on raw affirmed input, not joined translations.
    raw = affirmed_text(text)
    return any(re.search(pattern, raw) for pattern in RULES["saddle_warning"]["patterns"])


def injury_context(text):
    """Select response wording only; never determine warning urgency."""
    pattern = EMERGENCY_COPY['injury_context_pattern']
    denied = rf"\b(?:{RULES['negation_prefix']}|did not|didn't|never)\s+(?:(?:have|suffer|sustain)\s+)?(?:(?:a|an|the|any)\s+)?{pattern}\b"
    return bool(re.search(rf"\b{pattern}\b", re.sub(denied, ' ', affirmed_text(text))))


def assessment_text(text):
    details = RULES["assessment_details"]
    value = re.sub(details["denied_score"], " ", affirmed_text(text))
    value = re.sub(rf"{details['detail_denial_prefix']}{details['severity_value']}\b", " ", value)
    return re.sub(rf"{details['detail_denial_prefix']}{details['duration_value']}\b", " ", value)


def denied_onset(text):
    details = RULES["assessment_details"]
    return bool(re.search(rf"{details['detail_denial_prefix']}{details['duration_value']}\b", affirmed_text(text)))


def has_separate_details(text):
    details = RULES["assessment_details"]
    value = assessment_text(text)
    for field in ("severity", "duration"):
        values = {re.sub(r"\s+", "", match[0]) for match in re.finditer(rf"\b{details[f'{field}_value']}\b", value)}
        if len(values) > 1:
            return True
    side_text = re.sub(details["non_anatomical_side"], "", value)
    side_text = re.sub(rf"{details['detail_denial_prefix']}{details['side_value']}\b", "", side_text)
    sides = {"left" if match[0].startswith(("left", "kaliwa")) else "right"
             for match in re.finditer(rf"\b{details['side_value']}\b", side_text)}
    return len(sides) > 1


def detail_conflicts(text):
    value = assessment_text(text)
    conflicts = {}
    for field in ("severity", "duration"):
        term = RULES["assessment_details"][f"{field}_value"]
        # Overlapping pairs include the last alternative in a three-value list.
        alternatives = re.finditer(rf"(?=\b({term})\s+(?:or|o)\s+({term})\b)", value)
        conflicts[field] = any(re.sub(r"\s+", "", match[1]) != re.sub(r"\s+", "", match[2])
                               for match in alternatives)
    return conflicts


def requested_language(text):
    text = " ".join(str(text or "").lower().split())
    return next((language for language, pattern in RULES["language_requests"].items()
                 if re.fullmatch(pattern, text)), None)


def laterality(text):
    text = affirmed_text(text)
    text = re.sub(RULES["assessment_details"]["non_anatomical_side"], "", text)
    side_pattern = r"(?:left|right|kaliwa(?:ng)?|kanan(?:g)?)"
    text = re.sub(
        rf"\b(?:not|hindi|di)\s+(?:the |my |ang )?{side_pattern}\b",
        "",
        text,
    )
    if re.search(r"\b(?:both|bilateral|pareho|magkabilang)\b|\bdalawang\s+(?:tuhod|balikat|siko|pulso|kamay|braso|hita|binti|paa|sakong|knee|shoulder|elbow|wrist|hand|arm|thigh|leg|foot|ankle)s?\b", text):
        return "both"
    matches = list(re.finditer(rf"\b({side_pattern})\b", text))
    if not matches:
        return None
    return "left" if matches[-1][1].startswith(("left", "kaliwa")) else "right"
