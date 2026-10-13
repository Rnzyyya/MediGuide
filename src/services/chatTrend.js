import rules from '../../backend/data/chat_trend_rules.json' with { type: 'json' }
import followupCopy from '../../backend/data/chat_followup_copy.json' with { type: 'json' }

export function trendRequest(message) {
  let value = String(message || '')
  if (value.length > 2000) return null
  value = value.toLowerCase().trim().replace(/\s+/g, ' ')
  const score = value.match(new RegExp(rules.score_suffix))
  if (score) value = score[1].trim()
  const reference = value.match(new RegExp(followupCopy.body_reference))
  if (reference) value = reference[1]
  const direction = Object.entries(rules.patterns).find(([, pattern]) => new RegExp(pattern).test(value))?.[0]
  return direction ? { direction, score: score ? `${score[2]}/10` : null, reference: reference?.[2] || null } : null
}

export function currentTrendDetails(context, score, severityDetector, repeating = false) {
  const result = { ...context }
  for (const field of ['severity', 'severity_uncertain']) delete result[field]
  if (!repeating) delete result.severity_clarifications
  if (score) result.severity = severityDetector(score)
  return result
}
