"""Bounded educational questions, separate from personal assessment facts."""
import html
import json
from pathlib import Path
import re

RULES = json.loads((Path(__file__).parent / 'data/chat_education_rules.json').read_text(encoding='utf-8'))


def educational_request(message):
    raw = str(message or '')
    if len(raw) > 2000:
        return None
    # Keep decimal scores intact and preserve all clauses not recognized as questions.
    chunks = re.split(r'[!?;]+|\.(?=\s|$)', raw.replace('\u2019', "'"))
    clauses = [clause.strip() for chunk in chunks for clause in re.split(RULES['connector'], chunk, flags=re.I) if clause.strip()]
    if len(clauses) > 8:
        return None
    topics, facts = [], []
    for clause in clauses:
        normalized = ' '.join(clause.lower().split())
        match = re.fullmatch(RULES['question'], normalized)
        if not match or re.search(RULES['personal'], match[1]):
            facts.append(clause)
            continue
        key = next((key for key, topic in RULES['topics'].items() if match[1] in topic['aliases']),
                   'unknown' if match[1] in RULES['unsupported_terms'] else None)
        if not key:
            facts.append(clause)
            continue
        topics.append(key)
    if not 1 <= len(topics) <= 2:
        return None
    return {'topics': list(dict.fromkeys(topics)), 'facts': '. '.join(facts)}


def educational_reply(topics, language):
    content = []
    for key in list(dict.fromkeys(topics))[:2]:
        topic = RULES['topics'].get(key)
        if not topic:
            content.append(f"<p>{html.escape(RULES['unknown'][language])}</p>")
            continue
        content.append(f"<p><strong>{html.escape(topic['title'])}:</strong> {html.escape(topic[language])}</p>"
                       f"<p><a href=\"{html.escape(topic['source'], quote=True)}\" target=\"_blank\" rel=\"noopener noreferrer\">"
                       f"{html.escape(RULES['source_label'][language])}</a></p>")
    return (f"<p><strong>{html.escape(RULES['heading'][language])}</strong></p>{''.join(content)}"
            f"<p><em>{html.escape(RULES['disclaimer'][language])}</em></p>")
