import rules from '../../backend/data/chat_score_ambiguity.json' with { type: 'json' }
import scoreRules from '../../backend/data/chat_short_score.json' with { type: 'json' }

const number = `(?:10|[0-9]|${Object.keys(scoreRules.words).join('|')})`
const score = `${number}(?:[ \\t]*(?:/|out of)[ \\t]*10)?`
export { number as NUMBER_PATTERN, score as SCORE_PATTERN }
const approximate = new RegExp(`^(?:${rules.approximate.replaceAll('{score}', score)})$`)
const alternatives = new RegExp(`^(?:${rules.alternatives.replaceAll('{score}', score)})$`)
const tokens = new RegExp(`\\b${number}\\b`, 'g')
const denominator = new RegExp(rules.denominator, 'g')
export const SCORE_AMBIGUITY_COPY = rules.clarify

export function scoreAmbiguity(message, stage) {
  if (stage !== 'ASK_SEVERITY' || typeof message !== 'string' || message.length > 80) return null
  const text = message.trim().toLowerCase()
  if (approximate.test(text)) return 'approximate'
  if (!alternatives.test(text)) return null
  // Scale denominators are not alternative values.
  const values = new Set([...text.replace(denominator, '').matchAll(tokens)]
    .map(([token]) => /^(10|[0-9])$/.test(token) ? Number(token) : scoreRules.words[token]))
  return values.size > 1 ? 'alternatives' : null
}
