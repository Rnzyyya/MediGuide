import policy from '../../backend/data/chat_leg_warning.json' with { type: 'json' }
import { ANATOMY_PATTERN, normalizeAnatomy, removeDeniedAnatomy } from './chatAnatomy.js'
import { affirmedText } from './chatText.js'

export const LEG_WARNING_COPY = policy
const legSites = new Set(policy.leg_sites)
const names = text => [...text.matchAll(new RegExp(`\\b(?:${ANATOMY_PATTERN})\\b`, 'g'))].map(match => match[0])
const matches = (key, text) => new RegExp(policy[key]).test(text)
const clean = text => removeDeniedAnatomy(normalizeAnatomy(affirmedText(String(text || '').slice(0, 2000))))
  .replace(new RegExp(policy.denied_colour, 'g'), ' ')
  .replace(new RegExp(policy.denied_signs, 'g'), ' ')
const reported = text => clean(text).split(new RegExp(policy.clause_separator))
  .filter(clause => !matches('hypothetical', clause)).join('; ')

// Conservative escalation only; absence of a match never rules out a condition.
export function legWarning(message, previous = '') {
  const current = reported(message)
  const history = reported(previous)
  const currentNames = names(current)
  const oldNames = names(history)
  const inherit = !currentNames.length && oldNames.length && oldNames.every(part => legSites.has(part))
    && (matches('swelling', current) || matches('colour', current) || matches('cardiopulmonary', current))
  const text = inherit ? `${history}. ${current}` : current
  let leg = false
  let pain = false
  let legSymptom = false
  let urgent = false
  for (const clause of text.split(new RegExp(policy.clause_separator))) {
    const parts = names(clause)
    if (parts.length) {
      leg = parts.every(part => legSites.has(part))
      pain = false
    }
    if (!leg) continue
    pain ||= matches('pain', clause.replace(new RegExp(policy.cardiopulmonary, 'g'), ' '))
    const swollen = matches('swelling', clause)
    legSymptom ||= pain || swollen
    urgent ||= swollen || (pain && matches('colour', clause))
  }
  const outcome = legSymptom && matches('cardiopulmonary', text) ? 'emergency' : urgent ? 'urgent' : null
  return outcome ? { outcome, text: inherit ? `${String(previous).slice(0, 2000)}. ${message}` : message } : null
}
