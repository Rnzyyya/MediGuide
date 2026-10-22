"""Finite request boundaries and ambiguous-reference clarification, not prescribing logic."""
import json
from pathlib import Path
import re

RULES = json.loads((Path(__file__).parent / 'data/chat_boundary_rules.json').read_text(encoding='utf-8'))
AMBIGUOUS = json.loads((Path(__file__).parent / 'data/chat_ambiguous_reference_rules.json').read_text(encoding='utf-8'))


def boundary_request(message):
    raw = str(message or '')
    if len(raw) > 2000:
        return None
    chunks = re.split(r'[!?;]+|\.(?=\s|$)', raw.replace('\u2019', "'"))
    connector = f"{RULES['connector']}|{AMBIGUOUS['connector']}"
    clauses = [clause.strip() for chunk in chunks for clause in re.split(connector, chunk, flags=re.I) if clause.strip()]
    if len(clauses) > 8:
        return None
    kinds, facts = [], []
    for clause in clauses:
        text = ' '.join(clause.lower().split())
        symptom = next((match for pattern in RULES['diagnosis_facts'] if (match := re.fullmatch(pattern, text))), None)
        if symptom:
            kinds.append('diagnosis')
            facts.append(symptom[1])
        elif any(re.fullmatch(pattern, text) for pattern in RULES['diagnosis']):
            kinds.append('diagnosis')
        elif any(re.fullmatch(pattern, text) for pattern in RULES['medicine']):
            kinds.append('medicine')
        elif any(re.fullmatch(pattern, text) for pattern in AMBIGUOUS['patterns']):
            kinds.append('ambiguous')
        else:
            facts.append(clause)
    return {'kinds': list(dict.fromkeys(kinds)), 'facts': '. '.join(facts)} if kinds else None


def boundary_reply(kinds, language, context=None):
    import html
    context = context or {}
    key = 'FOCUS' if context.get('focus_required') or context.get('reference_required') else context.get('stage')
    prompt = RULES['prompts'].get(key, {}).get(language)
    copy = {**RULES['copy'], 'ambiguous': AMBIGUOUS['copy']}
    text = ''.join(f"<p>{html.escape(copy[kind][language], quote=False)}</p>"
                   for kind in dict.fromkeys(kinds) if kind in copy)
    return text + (f'<p>{html.escape(prompt, quote=False)}</p>' if prompt else '')
