"""Known display labels only; never alter assessment fields or classify symptoms."""
import json
from pathlib import Path
from chat_anatomy import FILIPINO_LABELS

COPY = json.loads((Path(__file__).parent / "data/chat_display_copy.json").read_text(encoding="utf-8"))["filipino"]
FILIPINO_BODY_PART_LABELS = {**FILIPINO_LABELS, **COPY["body_parts"]}
FILIPINO_CONCERN_HEADING = COPY["concern_heading"]


def localized_concern_label(value, language):
    if language != "filipino" or not isinstance(value, str):
        return value
    normalized = value.lower()
    labels = COPY["concerns"]
    if normalized in labels:
        return labels[normalized]
    if normalized.endswith(" injury concern"):
        base = normalized.removesuffix(" injury concern") + " concern"
        if base in labels and labels[base].startswith("Concern sa "):
            return "Concern sa injury sa " + labels[base].removeprefix("Concern sa ")
    return value


def localized_symptom_label(value, language):
    if language != "filipino" or not isinstance(value, str):
        return value
    normalized = value.lower()
    symptoms = COPY["symptoms"]
    if normalized in symptoms:
        return symptoms[normalized]
    for symptom, label in symptoms.items():
        if normalized.endswith(" " + symptom):
            body = normalized.removesuffix(" " + symptom)
            if body in FILIPINO_BODY_PART_LABELS:
                return f"{label} sa {FILIPINO_BODY_PART_LABELS[body]}"
    return value
