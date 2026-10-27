import rules from '../../backend/data/chat_initial_score.json' with { type: 'json' }
import { scoreAmbiguity } from './chatScoreAmbiguity.js'
import { scoreStatement } from './chatScoreStatement.js'

const trailingOnset = new RegExp(`[ \\t]*[,;]?[ \\t]+((?:${rules.inline_onset})${rules.inline_onset_suffix})(?:[ \\t]+po)?[.!]*[ \\t]*$`, 'i')

function candidate(message, separator, onset = '') {
  for (const match of message.matchAll(new RegExp(separator, 'gi'))) {
    const facts = message.slice(0, match.index).trim()
    const suffix = message.slice(match.index + match[0].length).trim()
    if (!facts) continue
    const statement = scoreStatement(suffix, 'ASK_SEVERITY')
    if (statement || scoreAmbiguity(suffix, 'ASK_SEVERITY')) return {
      facts: onset ? `${facts}. ${onset}` : facts, score: statement ? statement.score : null,
    }
  }
  return null
}

// Only split finite clauses here; the caller validates a fresh, single complaint.
export function initialScore(message, stage, { allowInline = false } = {}) {
  if ((stage != null && stage !== 'ASK_SYMPTOMS') || typeof message !== 'string' || message.length > rules.max_characters) return null
  const suffix = candidate(message, rules.separator)
  if (suffix) return suffix
  if (allowInline === true) {
    const inline = candidate(message, rules.inline_separator)
    if (inline) return inline
  }
  const onset = message.match(trailingOnset)
  return onset ? candidate(message.slice(0, onset.index).trimEnd(), rules.inline_separator, onset[1]) : null
}
