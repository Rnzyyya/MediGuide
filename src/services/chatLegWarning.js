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
function assertedClause(value) {
  const hypothetical = new RegExp(policy.hypothetical).exec(value)
  return hypothetical && !matches('uncertain', value.slice(0, hypothetical.index))
    ? value.slice(0, hypothetical.index) : value
}

function reported(text) {
  const value = clean(text)
  const resolvedHistory = matches('historical', value) && matches('resolved', value) && !matches('ongoing', value)
  return value.split(/[.!?;,]/).map(assertedClause).flatMap(sentence => sentence.split(new RegExp(policy.clause_separator)))
    .map(clause => resolvedHistory && matches('historical', clause) ? names(clause).join(' ') : clause).join('; ')
}

function coordinatedWarning(message) {
  const value = clean(message)
  const resolvedHistory = matches('historical', value) && matches('resolved', value) && !matches('ongoing', value)
  let urgent = false
  let uncertain = false
  for (const sentence of value.split(/[.!?;,]/).map(assertedClause)) {
    if (resolvedHistory && matches('historical', sentence)) continue
    for (const match of sentence.matchAll(new RegExp(policy.coordinated_swelling.replaceAll('{body}', ANATOMY_PATTERN), 'g'))) {
      if (!legSites.has(match[1]) && !legSites.has(match[2])) continue
      if (matches('uncertain', sentence.slice(0, match.index + match[0].length))) uncertain = true
      else urgent = true
    }
  }
  return { urgent, uncertain }
}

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
  let potential = false
  let { urgent, uncertain } = coordinatedWarning(message)
  let legSymptom = urgent || uncertain
  for (const clause of text.split(new RegExp(policy.clause_separator))) {
    const parts = names(clause)
    if (parts.length) {
      leg = parts.every(part => legSites.has(part))
      pain = false
      potential = false
    }
    if (!leg) continue
    potential ||= matches('uncertain', clause)
    pain ||= matches('pain', clause.replace(new RegExp(policy.cardiopulmonary, 'g'), ' '))
    const swollen = matches('swelling', clause)
    legSymptom ||= pain || swollen
    if (swollen || (pain && matches('colour', clause))) {
      if (potential) uncertain = true
      else urgent = true
    }
  }
  const outcome = legSymptom && matches('cardiopulmonary', text) ? 'emergency' : urgent ? 'urgent' : uncertain ? 'uncertain' : null
  return outcome ? { outcome, text: inherit ? `${String(previous).slice(0, 2000)}. ${message}` : message } : null
}
