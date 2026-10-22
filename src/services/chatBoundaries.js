import rules from '../../backend/data/chat_boundary_rules.json' with { type: 'json' }
import ambiguous from '../../backend/data/chat_ambiguous_reference_rules.json' with { type: 'json' }

export function boundaryRequest(message) {
  const raw = String(message || '')
  if (raw.length > 2000) return null
  const clauses = raw.replaceAll('\u2019', "'").split(/[!?;]+|\.(?=\s|$)/)
    .flatMap(clause => clause.split(new RegExp(`${rules.connector}|${ambiguous.connector}`, 'i'))).map(clause => clause.trim()).filter(Boolean)
  if (clauses.length > 8) return null
  const kinds = new Set()
  const facts = []
  for (const clause of clauses) {
    const text = clause.toLowerCase().replace(/\s+/g, ' ')
    const symptom = rules.diagnosis_facts.map(pattern => text.match(new RegExp(pattern))).find(Boolean)
    if (symptom) { kinds.add('diagnosis'); facts.push(symptom[1]); continue }
    if (rules.diagnosis.some(pattern => new RegExp(pattern).test(text))) kinds.add('diagnosis')
    else if (rules.medicine.some(pattern => new RegExp(pattern).test(text))) kinds.add('medicine')
    else if (ambiguous.patterns.some(pattern => new RegExp(pattern).test(text))) kinds.add('ambiguous')
    else facts.push(clause)
  }
  return kinds.size ? { kinds: [...kinds], facts: facts.join('. ') } : null
}

export function boundaryReply(kinds, language, context = null) {
  const escape = text => text.replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]))
  const key = context?.focus_required || context?.reference_required ? 'FOCUS' : context?.stage
  const prompt = rules.prompts[key]?.[language]
  const copy = { ...rules.copy, ambiguous: ambiguous.copy }
  return [...new Set(kinds)].filter(kind => Object.hasOwn(copy, kind))
    .map(kind => `<p>${escape(copy[kind][language])}</p>`).join('') + (prompt ? `<p>${escape(prompt)}</p>` : '')
}
