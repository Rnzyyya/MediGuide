import rules from '../../backend/data/chat_score_statement.json' with { type: 'json' }
import ambiguityRules from '../../backend/data/chat_score_ambiguity.json' with { type: 'json' }
import scoreRules from '../../backend/data/chat_short_score.json' with { type: 'json' }
import { NUMBER_PATTERN, SCORE_PATTERN } from './chatScoreAmbiguity.js'

const ambiguous = `(?:${['approximate', 'alternatives'].map(key => ambiguityRules[key].replaceAll('{score}', SCORE_PATTERN)).join('|')})`
const qualified = `${rules.qualifier}[ \\t]+${SCORE_PATTERN}`
const uncertain = `(?:${ambiguous}|${qualified})`
const macros = { value: `(?:${SCORE_PATTERN}|${uncertain})`, uncertain,
  affirmed: `(${NUMBER_PATTERN})(?:[ \\t]*(?:/|out of)[ \\t]*10)?`,
  qualified, report: rules.report, denial: rules.denial, polite: rules.polite }
function compile(pattern) {
  for (const [key, value] of Object.entries(macros)) pattern = pattern.replaceAll(`{${key}}`, value)
  return new RegExp(`^(?:${pattern})$`)
}
const corrections = rules.corrections.map(compile)
const unclear = rules.unclear.map(compile)

export function scoreStatement(message, stage) {
  if (stage !== 'ASK_SEVERITY' || typeof message !== 'string' || message.length > 160) return null
  const text = message.trim().toLowerCase()
  for (const pattern of corrections) {
    const token = text.match(pattern)?.[1]
    if (token !== undefined) {
      const score = /^(10|[0-9])$/.test(token) ? Number(token) : scoreRules.words[token]
      return { kind: 'correction', score }
    }
  }
  return unclear.some(pattern => pattern.test(text)) ? { kind: 'unclear', score: null } : null
}
