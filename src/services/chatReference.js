import rules from '../../backend/data/chat_reference_rules.json' with { type: 'json' }
import { ANATOMY_PATTERN, ANATOMY_BY_KEY, normalizeAnatomy } from './chatAnatomy.js'
import { affirmedText } from './chatText.js'

export const REFERENCE_COPY = rules.copy
export const REFERENCE_UNABLE = rules.unable
const pattern = new RegExp(rules.pattern.replaceAll('{body}', ANATOMY_PATTERN))
const ignored = new RegExp(rules.ignored.replaceAll('{body}', ANATOMY_PATTERN), 'g')

export function partialReference(message) {
  const value = String(message || '')
  return value.length <= 2000 && pattern.test(normalizeAnatomy(affirmedText(value)).replace(ignored, ' '))
}

export function referenceHints(current, previous) {
  const specific = parts => [...new Set(parts)].filter(key => Object.hasOwn(ANATOMY_BY_KEY, key) && !['bone', 'muscle', 'joint'].includes(key)).slice(0, 10)
  const named = specific(current)
  return named.length ? named : specific(previous)
}
