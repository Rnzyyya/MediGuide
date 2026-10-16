import copy from '../../backend/data/chat_resolution_copy.json' with { type: 'json' }
import { ANATOMY_PATTERN, normalizeAnatomy } from './chatAnatomy.js'

export function historicalResolution(message) {
  const value = String(message || '')
  if (value.length > 2000 || value.includes('?')) return null
  const normalized = normalizeAnatomy(value).trim().replace(/\s+/g, ' ')
  for (const pattern of copy.historical.patterns) {
    const expanded = pattern.replaceAll('{body}', ANATOMY_PATTERN)
      .replaceAll('{symptom}', copy.historical.symptom).replaceAll('{remote}', copy.historical.remote)
      .replaceAll('{resolved}', copy.historical.resolved)
    const match = new RegExp(expanded).exec(normalized)
    if (match) return { remaining: normalized.slice(match[0].length).replace(/^[.!?;,\s]+/, '').replace(/^(?:and|at|but|pero|kaso)\s+/, '') }
  }
  return null
}

export function resolutionIntent(message) {
  const value = String(message || '')
  if (value.length > 2000) return null
  const normalized = value.toLowerCase().trim().replace(/\s+/g, ' ')
  return Object.entries(copy.patterns).find(([, pattern]) => new RegExp(pattern).test(normalized))?.[0] || null
}

export function partialResolution(kind, normalized, partCount) {
  return partCount !== 1 || (kind === 'pain' && new RegExp(copy.other_symptoms).test(normalized))
}

export function qualifiedResolution(message) {
  const value = String(message || '')
  if (value.length > 2000) return null
  const match = value.toLowerCase().trim().replace(/\s+/g, ' ').match(new RegExp(copy.qualified_pattern))
  if (!match) return null
  const kind = resolutionIntent(match[1].replace(/[,; ]+$/, ''))
  const remaining = match[2]
  if (!kind || /\b(?:but|pero|kaso|if|kung|kapag|suppose)\b/.test(remaining) || resolutionIntent(remaining)) return null
  return { kind, remaining }
}

export function remainingStatement(remaining, normalized, oldParts, newParts) {
  if (!new RegExp(copy.other_symptoms).test(normalized) && !/\b(?:pain|painful|ache|hurts|hurting)\b/.test(normalized)) return null
  if (!newParts.length && oldParts.length === 1 && new RegExp(copy.implicit_remaining).test(normalized)) return `${oldParts[0]}: ${remaining}`
  return remaining
}

function renderReply(value) {
  const escaped = value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
  return `<p>${escaped}</p>`
}

export const resolutionReply = (language, partial = false) => renderReply(copy[language][partial ? 'clarify' : 'cleared'])
export const historicalReply = language => renderReply(copy[language].historical)
