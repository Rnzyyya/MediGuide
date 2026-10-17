import rules from '../../backend/data/chat_symptom_summary_rules.json' with { type: 'json' }
import { ANATOMY_PATTERN, normalizeAnatomy } from './chatAnatomy.js'
import { affirmedText } from './chatText.js'
import { localizedSymptomLabel } from './chatDisplayCopy.js'

const patterns = Object.entries(rules.patterns).map(([key, pattern]) => [key, new RegExp(`\\b(?:${pattern})\\b`)])
const token = `(?:${Object.values(rules.patterns).join('|')})`
const commaList = `(?:\\s*,\\s*${token})+${rules.list_separator}${token}`
const denial = new RegExp(`\\b${rules.denial_prefix}(?:(?:${ANATOMY_PATTERN})\\s+)?${token}(?:${commaList}|(?:${rules.list_separator}${token})*)\\b`, 'g')
const keysIn = text => patterns.filter(([, pattern]) => pattern.test(text)).map(([key]) => key)

export function reportedSymptoms(symptoms, original) {
  const raw = normalizeAnatomy(String(original || '').slice(0, 2000).replaceAll('\u2019', "'"))
  const report = raw.replace(new RegExp(rules.non_report_clause, 'g'), ' ')
  const current = new Set(keysIn(affirmedText(report.replace(denial, ' '))))
  const denied = new Set(keysIn(raw).filter(key => !current.has(key)))
  const labels = (Array.isArray(symptoms) ? symptoms : []).filter(value => typeof value === 'string')
    .slice(0, 10).map(value => value.slice(0, 160))
    .filter(value => !keysIn(value.toLowerCase()).some(key => denied.has(key)))
  // Preserve existing labels; append only missing selected affirmative symptom types.
  const represented = new Set(labels.flatMap(value => keysIn(value.toLowerCase())))
  for (const key of current) if (!represented.has(key)) labels.push(key)
  return [...new Set(labels)]
}

export function symptomSummaryHtml(symptoms, original, language) {
  const labels = reportedSymptoms(symptoms, original).map(value => localizedSymptomLabel(value, language))
  const value = labels.length ? labels.join(', ') : language === 'filipino' ? 'Hindi nabanggit' : 'Not specified'
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
}
