import policy from '../../backend/data/chat_area_reports.json' with { type: 'json' }
import textRules from '../../backend/data/chat_rules.json' with { type: 'json' }
import pairPolicy from '../../backend/data/chat_multi_area.json' with { type: 'json' }
import { ANATOMY_PATTERN, ANATOMY_BY_KEY, normalizeAnatomy } from './chatAnatomy.js'
import { requestedLanguage } from './chatText.js'

const normalize = text => normalizeAnatomy(text.toLowerCase().trim().replace(/\s+/g, ' '))
const patterns = policy.patterns.map(pattern => new RegExp(pattern
  .replaceAll('{body}', policy.body).replaceAll('{details}', policy.details).replaceAll('{part}', ANATOMY_PATTERN)
  .replaceAll('{duration}', textRules.assessment_details.duration_value)))
const label = (part, language) => ANATOMY_BY_KEY[part][language === 'filipino' ? 'filipino' : 'label']
const nextChip = (part, language) => pairPolicy.copy[language].next.replace('{area}', label(part, language))

export function parseAreaReport(text) {
  if (typeof text !== 'string' || text.length > policy.max_report_characters) return null
  const value = normalize(text)
  if (!patterns.some(pattern => pattern.test(value))) return null
  const parts = [...value.matchAll(new RegExp(`\\b(?:${ANATOMY_PATTERN})\\b`, 'g'))].map(match => match[0])
  if (parts.length !== 1 || !policy.groups.includes(ANATOMY_BY_KEY[parts[0]].group)) return null
  return { part: parts[0], text: value }
}

const report = parseAreaReport

function independent(reports) {
  return reports.length === 2 && reports.every(Boolean) && reports[0].part !== reports[1].part
    && ANATOMY_BY_KEY[reports[0].part].group !== ANATOMY_BY_KEY[reports[1].part].group
}

export function captureAreaReports(message, source = {}) {
  if (typeof message !== 'string' || message.length > policy.max_characters
      || ![undefined, 'ASK_SYMPTOMS'].includes(source.stage)
      || source.original_message || source.originalMessage || source.symptoms?.length
      || source.focus_required || source.reference_required || source.area_flow || source.area_reports) return null
  const reports = message.split(new RegExp(policy.separator)).map(report)
  return independent(reports) ? { reports: reports.map(row => row.text), active: null } : null
}

export function validAreaReports(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).sort().join(',') !== 'active,reports'
      || !Array.isArray(value.reports) || value.reports.length !== 2) return null
  const reports = value.reports.map(report)
  if (!independent(reports) || (value.active !== null && !reports.some(row => row.part === value.active))) return null
  return { reports: reports.map(row => row.text), active: value.active }
}

export const AREA_REPORT_CHOICE = policy.choice

export function areaReportTurn(message, source) {
  const saved = validAreaReports(source.area_reports)
  if (!saved || source.area_flow || requestedLanguage(message)) return null
  const reports = saved.reports.map(report)
  const text = normalize(String(message)).replace(/^(?:my|ang|sa) /, '').replace(/(?: first| muna)?[.!]?$/, '')
  const selected = reports.find(row => row.part === text)
  const remaining = saved.active ? reports.find(row => row.part !== saved.active) : null
  const command = remaining && ['english', 'filipino'].some(language => String(message).trim().toLowerCase() === nextChip(remaining.part, language).toLowerCase())
  if (source.stage === 'ASK_SAFETY' && ((selected && remaining && selected.part === remaining.part) || command)) return { kind: 'hold' }
  if (source.safety_screen || ['urgent', 'uncertain'].includes(source.safety_outcome)) return null
  if (!saved.active && selected) return {
    kind: 'assess', text: selected.text, reports: { ...saved, active: selected.part },
  }
  if (remaining && (selected?.part === remaining.part || (source.stage === 'GUIDANCE' && command))) return {
    kind: 'assess', text: remaining.text, reports: null,
  }
  return null
}

export function keepAreaReports(result, source) {
  const stored = validAreaReports(result.newState?.area_reports)
  const saved = stored || validAreaReports(source?.area_reports)
  if (result.newState && Object.hasOwn(result.newState, 'area_reports')) {
    const { area_reports: _reports, ...state } = result.newState
    result = { ...result, newState: state }
  }
  if (!saved || source?.area_flow || result.newState?.area_flow || result.isEmergency || result.isUrgent || result.navigateTo
      || ['urgent', 'uncertain'].includes(result.newState?.safety_outcome)) return result
  const reports = saved.reports.map(report)
  if (saved.active === null) {
    return result.newState.focus_required === true && result.newState.stage === 'ASK_SYMPTOMS'
      ? { ...result, newState: { ...result.newState, area_reports: saved } } : result
  }
  if (result.newState.focus_required || result.newState.reference_required
      || result.newState.affected_body_parts?.length !== 1 || result.newState.affected_body_parts[0] !== saved.active) return result
  const language = result.newState.language
  const remaining = reports.find(row => row.part !== saved.active)
  const chip = nextChip(remaining.part, language)
  const complete = result.newState.stage === 'GUIDANCE'
  return { ...result, newState: { ...result.newState, area_reports: saved },
    botReply: complete && !result.showChips?.includes(chip)
      ? `${result.botReply}<br><br>${pairPolicy.copy[language].offer.replace('{area}', label(remaining.part, language).toLowerCase())}` : result.botReply,
    showChips: complete ? [...new Set([chip, ...(result.showChips || [])])] : result.showChips }
}
