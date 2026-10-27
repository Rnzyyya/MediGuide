import rules from '../../backend/data/chat_initial_duration.json' with { type: 'json' }
import scoreRules from '../../backend/data/chat_initial_score.json' with { type: 'json' }
import durationRules from '../../backend/data/chat_duration_reply.json' with { type: 'json' }
import { durationReply, durationPatternSource } from './chatDurationReply.js'
import { scoreStatement } from './chatScoreStatement.js'
import { scoreAmbiguity } from './chatScoreAmbiguity.js'

const unpunctuatedCorrections = rules.unpunctuated_corrections.map(pattern => new RegExp(`^(?:${durationPatternSource(pattern)})$`, 'i'))
const temporalSpans = [...rules.unpunctuated_corrections, ...durationRules.denied, `${durationRules.alternatives}{polite}[.!]*`]
  .map(pattern => new RegExp(`\\b(?:${durationPatternSource(pattern)})(?=$|[ \\t.!?])`, 'gi'))

function unpunctuatedDuration(message, detector, allowScoreDetails = false) {
  if (/[,;\r\n]/.test(message)) return null
  const spans = []
  for (const pattern of temporalSpans) {
    for (const match of message.matchAll(pattern)) {
      spans.push({ start: match.index, end: match.index + match[0].length, text: match[0] })
      if (spans.length > rules.max_temporal_matches) return null
    }
  }
  for (const span of spans.sort((a, b) => (b.end - b.start) - (a.end - a.start) || a.start - b.start)) {
    // A correction must include its denied fragment; separate onsets cannot be discarded.
    if (spans.some(other => other.start < span.start || other.end > span.end)) continue
    let answer = durationReply(span.text, 'ASK_DURATION', detector)
    if (!answer) {
      for (const pattern of unpunctuatedCorrections) {
        const match = span.text.match(pattern)
        if (match) {
          answer = durationReply(`${match[1]}, ${match[2]}`, 'ASK_DURATION', detector)
          break
        }
      }
    }
    if (!answer) continue
    const facts = `${message.slice(0, span.start)} ${message.slice(span.end)}`.trim().replace(/\s+/g, ' ')
    if (!facts || ['acute', 'days', 'chronic'].includes(detector(facts))) continue
    if (allowScoreDetails !== true) {
      for (const boundary of facts.matchAll(new RegExp(scoreRules.inline_separator, 'gi'))) {
        const score = facts.slice(boundary.index + boundary[0].length).trim()
        if (scoreStatement(score, 'ASK_SEVERITY') || scoreAmbiguity(score, 'ASK_SEVERITY')) return null
      }
    }
    return { facts, answer }
  }
  return null
}

function internalDuration(message, detector, allowScoreDetails = false) {
  const clauses = message.split(new RegExp(rules.internal_separator)).map(text => text.trim())
  if (clauses.length < 2 || clauses.length > rules.max_clauses || clauses.some(text => !text)) return null
  // Try complete corrections before their shorter denied fragments.
  for (let width = clauses.length - 1; width >= 1; width--) {
    for (let start = 0; start + width <= clauses.length; start++) {
      const answer = durationReply(clauses.slice(start, start + width).join(', '), 'ASK_DURATION', detector)
      if (!answer) continue
      const facts = [...clauses.slice(0, start), ...clauses.slice(start + width)].join(' ')
      if (['acute', 'days', 'chronic'].includes(detector(facts))) continue
      if (allowScoreDetails !== true) {
        for (const boundary of facts.matchAll(new RegExp(scoreRules.inline_separator, 'gi'))) {
          const score = facts.slice(boundary.index + boundary[0].length).trim()
          if (scoreStatement(score, 'ASK_SEVERITY') || scoreAmbiguity(score, 'ASK_SEVERITY')) return null
        }
      }
      return { facts, answer }
    }
  }
  return null
}

export function initialDuration(message, stage, detector, { allowScoreDetails = false } = {}) {
  if ((stage != null && stage !== 'ASK_SYMPTOMS') || typeof message !== 'string' || message.length > rules.max_characters) return null
  for (const boundary of message.matchAll(new RegExp(scoreRules.inline_separator, 'gi'))) {
    const head = message.slice(0, boundary.index).trim()
    const answer = durationReply(message.slice(boundary.index + boundary[0].length).trim(), 'ASK_DURATION', detector)
    if (!head || !answer) continue
    if (['acute', 'days', 'chronic'].includes(detector(head))) return null
    // Keep recognized score statements on their existing parsing path.
    if (allowScoreDetails !== true) {
      for (const scoreBoundary of head.matchAll(new RegExp(scoreRules.inline_separator, 'gi'))) {
        const score = head.slice(scoreBoundary.index + scoreBoundary[0].length).trim()
        if (scoreStatement(score, 'ASK_SEVERITY') || scoreAmbiguity(score, 'ASK_SEVERITY')) return null
      }
    }
    return { facts: head, answer }
  }
  return internalDuration(message, detector, allowScoreDetails) || unpunctuatedDuration(message, detector, allowScoreDetails)
}
