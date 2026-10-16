import rules from '../../backend/data/chat_recurrence_rules.json' with { type: 'json' }
import { ANATOMY_PATTERN, normalizeAnatomy } from './chatAnatomy.js'

export function recurrenceRequest(message) {
  const value = String(message || '')
  if (value.length > 2000) return null
  const normalized = normalizeAnatomy(value).trim().replace(/\s+/g, ' ')
  for (const template of rules.patterns) {
    const named = template.includes('{body}')
    const pattern = template.replace('{body}', `(${rules.body.replace('{anatomy}', ANATOMY_PATTERN)})`)
      .replace('{details}', `(${rules.details})`)
    const match = new RegExp(pattern).exec(normalized)
    if (match) return { body: named ? match[1] : null, details: match[named ? 2 : 1].replace(/^[,; ]+/, '') }
  }
  return null
}
