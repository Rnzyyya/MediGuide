import rules from '../../backend/data/chat_scope_rules.json' with { type: 'json' }
import { ANATOMY_PATTERN, ANATOMY_BY_KEY, normalizeAnatomy, removeDeniedAnatomy } from './chatAnatomy.js'
import { affirmedText, hasSeparateDetails, laterality } from './chatText.js'
import { recurrenceRequest } from './chatRecurrence.js'

export const SCOPE_COPY = rules.copy
const specific = parts => [...new Set(parts)].filter(key => Object.hasOwn(ANATOMY_BY_KEY, key) && !['bone', 'muscle', 'joint'].includes(key))
const partsIn = text => specific([...text.matchAll(new RegExp(`\\b(?:${ANATOMY_PATTERN})\\b`, 'g'))].map(match => match[0]))

export function scopedConcern(message, previousParts = []) {
  const value = String(message || '')
  if (value.length > 2000 || new RegExp(rules.non_report).test(value.toLowerCase())) return null
  const normalized = removeDeniedAnatomy(normalizeAnatomy(affirmedText(value)))
    .replace(new RegExp(rules.extra_denial, 'g'), ' ')
  const clauses = normalized.split(new RegExp(rules.separator))
    .map(text => text.trim().replace(/^[,;.! ]+|[,;.! ]+$/g, '')).filter(Boolean)
  if (clauses.length < 2 || clauses.length > 4) return null
  const recurrence = recurrenceRequest(clauses[0])
  const named = clauses.slice(recurrence ? 1 : 0).map(text => ({ parts: partsIn(text), text }))
  if (named.some(clause => clause.parts.length !== 1 || !new RegExp(rules.symptom).test(clause.text))) return null
  if (recurrence) {
    const head = recurrence.body ? partsIn(recurrence.body) : specific(previousParts.slice(0, 10))
    return specific([...head, ...named.flatMap(clause => clause.parts)])
  }
  const parts = specific(named.flatMap(clause => clause.parts))
  const sides = new Set(named.map(clause => laterality(clause.text)).filter(Boolean))
  return parts.length > 1 || sides.size > 1 || hasSeparateDetails(value) ? parts : null
}
