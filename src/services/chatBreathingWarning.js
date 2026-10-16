import policy from '../../backend/data/chat_breathing_warning.json' with { type: 'json' }
import { affirmedText } from './chatText.js'

export const BREATHING_WARNING_COPY = policy.urgent

export function breathingWarning(message) {
  const value = affirmedText(String(message || '').slice(0, 2000)).replace(/\s+/g, ' ')
  const denied = new RegExp(`${policy.denial_prefix}(?:${policy.severe}|${policy.reported})`, 'g')
  let urgent = false
  for (let clause of value.replace(denied, ' ').split(/[.!?;]/)) {
    const hypothetical = new RegExp(policy.hypothetical).exec(clause)
    if (hypothetical && !new RegExp(policy.uncertain).test(clause.slice(0, hypothetical.index))) {
      clause = clause.slice(0, hypothetical.index)
    }
    if (new RegExp(policy.severe).test(clause)) return 'emergency'
    urgent ||= new RegExp(policy.reported).test(clause)
  }
  return urgent ? 'urgent' : null
}
