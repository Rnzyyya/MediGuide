"""Finite body/side reference clarification; never infer an opposite side."""
import json
from pathlib import Path
import re

from chat_anatomy import BODY_PATTERN, BY_KEY, normalize_anatomy
from chat_text import affirmed_text

RULES = json.loads((Path(__file__).parent / 'data/chat_reference_rules.json').read_text(encoding='utf-8'))
REFERENCE_COPY = RULES['copy']
REFERENCE_UNABLE = RULES['unable']
PATTERN = re.compile(RULES['pattern'].replace('{body}', BODY_PATTERN))
IGNORED = re.compile(RULES['ignored'].replace('{body}', BODY_PATTERN))


def partial_reference(message):
    value = str(message or '')
    return len(value) <= 2000 and bool(PATTERN.search(IGNORED.sub(' ', normalize_anatomy(affirmed_text(value)))))


def reference_hints(current, previous):
    def specific(parts):
        return list(dict.fromkeys(key for key in parts if key in BY_KEY and key not in {'bone', 'muscle', 'joint'}))[:10]
    return specific(current) or specific(previous)
