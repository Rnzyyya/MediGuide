import rules from '../../backend/data/chat_report_rules.json' with { type: 'json' }

export const REPORT_COPY = rules.clarify
export const REPORT_CONDITIONAL = rules.conditional_emergency

// Only explicit sample tasks and clause-initial hypotheticals are excluded.
// Bare quotes, uncertainty and unrecognized constructions keep existing warning checks.
export function reportScope(message) {
  const raw = String(message || '')
  if (raw.length > 2000) return null
  const value = raw.toLowerCase().replaceAll('\u2019', "'").replace(/[\u201c\u201d]/g, '"')
  let text = value.replace(new RegExp(`${rules.clause_start}${rules.quoted_task}`, 'g'), '. ')
    .replace(new RegExp(`${rules.clause_start}${rules.hypothetical}`, 'g'), '. ')
  const excluded = text !== value
  const thirdPerson = new RegExp(rules.third_person).test(text)
  if (!excluded && !thirdPerson) return null
  if (!text.replace(/\b(?:and|but|at|pero|kaso)\b|[^\w]/g, '')) text = ''
  return { text: text.trim(), clarify: !text || thirdPerson }
}
