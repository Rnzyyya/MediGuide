import rules from '../../backend/data/chat_short_score.json' with { type: 'json' }

const answer = new RegExp(`^(?:${rules.answer_pattern})$`)

export function shortPainScore(message, stage) {
  if (stage !== 'ASK_SEVERITY' || typeof message !== 'string' || message.length > 80) return null
  const token = message.trim().toLowerCase().match(answer)?.[1]
  if (token === undefined) return null
  if (/^(10|[0-9])$/.test(token)) return Number(token)
  return Object.hasOwn(rules.words, token) ? rules.words[token] : null
}
