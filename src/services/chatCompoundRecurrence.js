import rules from '../../backend/data/chat_compound_recurrence_rules.json' with { type: 'json' }
import recurrenceRules from '../../backend/data/chat_recurrence_rules.json' with { type: 'json' }
import { normalizeAnatomy } from './chatAnatomy.js'
import { recurrenceRequest } from './chatRecurrence.js'

export function compoundRecurrenceRequest(message) {
  const value = String(message || '')
  if (value.length > 2000) return null
  const normalized = normalizeAnatomy(value.replaceAll('\u2019', "'")).trim().replace(/\s+/g, ' ')
  const clauses = normalized.match(new RegExp(rules.split))
  if (!clauses) return null
  const correction = new RegExp(rules.correction)
  const head = recurrenceRequest(clauses[1].replace(correction, '').replace(/[,;.! ]+$/, ''))
  if (!head || (correction.test(clauses[1]) && !head.body)) return null
  const tail = clauses[2].match(new RegExp(rules.tail.replace('{symptom}', Object.values(rules.symptoms).join('|'))
    .replace('{details}', recurrenceRules.details)))
  if (!tail || (head.details && tail[3].trim())) return null
  const symptom = Object.entries(rules.symptoms).find(([, pattern]) => new RegExp(`^(?:${pattern})$`).test(tail[2]))?.[0]
  return { ...head, symptom: `${tail[1] ? 'no ' : ''}${symptom}`, denied: Boolean(tail[1]),
    details: head.details || tail[3].replace(/^[,; ]+/, '') }
}
