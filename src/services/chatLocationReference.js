import policy from '../../backend/data/chat_location_reference.json' with { type: 'json' }
import reportPolicy from '../../backend/data/chat_area_reports.json' with { type: 'json' }
import scopePolicy from '../../backend/data/chat_scope_rules.json' with { type: 'json' }
import { ANATOMY_PATTERN, ANATOMY_BY_KEY, normalizeAnatomy } from './chatAnatomy.js'
import { parseAreaReport, validAreaReports } from './chatAreaReports.js'
import { requestedLanguage } from './chatText.js'

const normalize = text => normalizeAnatomy(text.toLowerCase().trim().replace(/\s+/g, ' '))
const body = reportPolicy.body.replaceAll('{part}', ANATOMY_PATTERN)
const cues = [...policy.bare_patterns, ...policy.patterns].map(pattern => new RegExp(pattern.replaceAll('{body}', body)))
const candidatePattern = new RegExp(`^(${body}) hurts(?: .+)?[.!]?$`)
const parts = text => [...text.matchAll(new RegExp(`\\b(?:${ANATOMY_PATTERN})\\b`, 'g'))].map(match => match[0])
const label = (key, language) => ANATOMY_BY_KEY[key][language === 'filipino' ? 'filipino' : 'label'].toLowerCase()
const simplePain = text => {
  const parsed = parseAreaReport(text)
  return parsed && /\b(?:hurts?|aches?|masakit|sumasakit)\b/.test(parsed.text) ? parsed : null
}

function candidate(text) {
  if (typeof text !== 'string' || text.length > policy.max_report_characters) return null
  const value = normalize(text), named = parts(value)
  if (!candidatePattern.test(value) || !/^[a-z0-9 /,.'-]+$/.test(value)
    || new RegExp(scopePolicy.non_report).test(value) || named.length !== 1
    || !reportPolicy.groups.includes(ANATOMY_BY_KEY[named[0]].group)) return null
  return { part: named[0], text: value }
}

const independent = (before, after) => before && after && before.part !== after.part
  && ANATOMY_BY_KEY[before.part].group !== ANATOMY_BY_KEY[after.part].group

export function validLocationReference(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join(',') !== 'attempts,before,candidate'
    || !Number.isInteger(value.attempts) || value.attempts < 0 || value.attempts > 1) return null
  const before = simplePain(value.before), after = candidate(value.candidate)
  return independent(before, after) ? { before: before.text, candidate: after.text, attempts: value.attempts } : null
}

export function locationReferenceTurn(message, source) {
  if (typeof message !== 'string' || message.length > policy.max_message_characters
    || source.focus_required || source.reference_required || source.area_flow || source.area_reports) return null
  const saved = source.stage === 'ASK_SYMPTOMS' ? validLocationReference(source.location_reference) : null
  if (saved) {
    if (source.safety_screen || source.safety_screened && source.safety_outcome !== 'clear') return { kind: 'hold' }
    const text = message.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!]$/, '')
    if (requestedLanguage(message)) return { kind: 'question', pending: saved }
    for (const language of ['english', 'filipino']) {
      if (text === policy.copy[language].moved.toLowerCase()) return { kind: 'moved', pending: saved }
      if (text === policy.copy[language].both.toLowerCase()) return { kind: 'both', pending: saved }
    }
    if (new RegExp(policy.ambiguous).test(text)) return saved.attempts === 1
      ? { kind: 'unable', pending: saved } : { kind: 'question', pending: { ...saved, attempts: 1 } }
    return null
  }
  if (!policy.stages.includes(source.stage)) return null
  const value = normalize(message)
  const match = cues.map(pattern => pattern.exec(value)).find(Boolean)
  if (!match) return null
  const after = candidate(`${match[1]} hurts ${match[2] || ''}`)
  if (!after) return null
  // Recognize the cue before the simple-report gate so retained safety cannot be bypassed.
  if (source.safety_screen || source.safety_screened && source.safety_outcome !== 'clear') return { kind: 'hold' }
  const before = simplePain(source.original_message || source.originalMessage)
  if (independent(before, after)) return { kind: 'question', pending: { before: before.text, candidate: after.text, attempts: 0 } }
  const history = source.original_message || source.originalMessage
  if (typeof history !== 'string' || history.length > policy.max_report_characters) return null
  const previous = normalize(history), named = parts(previous)
  if (named.length !== 1 || !reportPolicy.groups.includes(ANATOMY_BY_KEY[named[0]].group)
    || new RegExp(scopePolicy.non_report).test(previous) || !new RegExp(scopePolicy.symptom).test(previous)) return null
  // Ask for current facts rather than infer which of the previous symptoms moved.
  return independent({ part: named[0] }, after) ? { kind: 'clarify', parts: [after.part], candidate: after.text } : null
}

export function locationReferenceQuestion(pending, language) {
  const before = simplePain(pending.before), after = candidate(pending.candidate), copy = policy.copy[language]
  return { text: copy.question.replaceAll('{before}', label(before.part, language)).replaceAll('{after}', label(after.part, language)),
    chips: [copy.moved, copy.both], parts: [before.part, after.part] }
}

export const locationReferenceUnable = language => policy.copy[language].unable

export function locationReferenceReports(pending, state) {
  if (typeof state.original_message !== 'string') return null
  const affirmed = state.original_message.replace(/[.;]/g, ' ').replace(/\s+/g, ' ').trim()
  const after = simplePain(affirmed)
  return after ? validAreaReports({ reports: [pending.before, after.text], active: after.part }) : null
}
