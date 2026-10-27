import rules from '../../backend/data/chat_duration_reply.json' with { type: 'json' }

const value = `${rules.qualifier}${rules.approximate}${rules.atom}`
const answer = `(?:${rules.alternatives.replaceAll('{value}', value)}|${value})`
export function durationPatternSource(pattern) {
  for (const [key, text] of Object.entries({ value, answer, denial: rules.denial, polite: rules.polite })) pattern = pattern.replaceAll(`{${key}}`, text)
  return pattern
}
const compile = pattern => new RegExp(`^(?:${durationPatternSource(pattern)})$`)
const corrections = rules.corrections.map(compile)
const denied = rules.denied.map(compile)
const alternatives = compile(`${rules.alternatives}{polite}[.!]*`)

function unclearValue(text, detector) {
  const values = alternatives.test(text) ? [...text.matchAll(new RegExp(`\\b(?:${rules.atom})\\b`, 'g'))].map(match => match[0]) : [text]
  const categories = new Set(values.map(value => detector(value)))
  return categories.size !== 1 || [...categories].some(category => !['acute', 'days', 'chronic'].includes(category))
}

export function durationReply(message, stage, detector) {
  if (stage !== 'ASK_DURATION' || typeof message !== 'string' || message.length > rules.max_characters) return null
  const text = message.trim().toLowerCase()
  for (const pattern of corrections) {
    const match = text.match(pattern)
    if (match) return { kind: 'correction', text: match[1], unclear: unclearValue(match[1], detector) }
  }
  if (denied.some(pattern => pattern.test(text))) return { kind: 'denied', text: '', unclear: true }
  if (alternatives.test(text)) {
    return { kind: 'alternatives', text, unclear: unclearValue(text, detector) }
  }
  return null
}
