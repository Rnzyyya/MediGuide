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

export function resolutionReply(language, partial = false) {
  const value = copy[language][partial ? 'clarify' : 'cleared']
  const escaped = value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
  return `<p>${escaped}</p>`
}
