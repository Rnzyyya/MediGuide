import copy from '../../backend/data/chat_resolution_copy.json' with { type: 'json' }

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

export function resolutionReply(language, partial = false) {
  const value = copy[language][partial ? 'clarify' : 'cleared']
  const escaped = value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
  return `<p>${escaped}</p>`
}
