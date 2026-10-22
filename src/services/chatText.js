import rules from '../../backend/data/chat_rules.json' with { type: 'json' }
import typoRules from '../../backend/data/chat_typo_rules.json' with { type: 'json' }
import emergencyCopy from '../../backend/data/chat_emergency_copy.json' with { type: 'json' }
import { anatomyWarningText } from './chatAnatomy.js'

// A comma list needs an explicit final conjunction, not a new symptom clause.
const negatableTerms = `(?:${rules.saddle_warning.negatable_terms}|${rules.negatable_terms})`
const commaList = `(?:\\s*,\\s*${negatableTerms})+${rules.negation_list_separator}${negatableTerms}`
const negation = new RegExp(`\\b${rules.negation_prefix}\\s+${negatableTerms}(?:${commaList}|(?:${rules.negation_list_separator}${negatableTerms})*)\\b`, 'gi')

function normalizeAliases(value) {
  let text = String(value || '').toLowerCase().replaceAll('\u2019', "'")
  // Whole word tokens preserve identifiers, numbers and ambiguous leg/leeg/paa.
  text = text.replace(/[\p{L}\p{N}_]+/gu, token => Object.hasOwn(typoRules.aliases, token) ? typoRules.aliases[token] : token)
  for (const [alias, replacement] of Object.entries(rules.aliases)) {
    text = text.replace(new RegExp(`\\b${alias}\\b`, 'g'), replacement)
  }
  // Expand only explicit integer + known units, never ambiguous "m" or bare units.
  return text.replace(new RegExp(rules.numeric_duration_aliases.pattern, 'g'),
    (_, count, unit) => `${count} ${rules.numeric_duration_aliases.units[unit]}`)
}

export function affirmedText(value) {
  return normalizeAliases(value).replace(negation, ' ')
}

export function generalEmergency(text) {
  return rules.emergency_patterns.some((pattern) => new RegExp(pattern).test(affirmedText(text)))
}

export function saddleEmergency(text) {
  // Saddle/control clauses must not be joined across translated copies of the input.
  const raw = affirmedText(text)
  return rules.saddle_warning.patterns.some((pattern) => new RegExp(pattern).test(raw))
}

// Response wording only: this must never determine whether a warning is urgent.
export function injuryContext(text) {
  const pattern = emergencyCopy.injury_context_pattern
  const denied = new RegExp(`\\b(?:${rules.negation_prefix}|did not|didn't|never)\\s+(?:(?:have|suffer|sustain)\\s+)?(?:(?:a|an|the|any)\\s+)?${pattern}\\b`, 'g')
  return new RegExp(`\\b${pattern}\\b`).test(affirmedText(text).replace(denied, ' '))
}

export function assessmentText(text) {
  const details = rules.assessment_details
  return affirmedText(text)
    .replace(new RegExp(details.denied_score, 'g'), ' ')
    .replace(new RegExp(`${details.detail_denial_prefix}${details.severity_value}\\b`, 'g'), ' ')
    .replace(new RegExp(`${details.detail_denial_prefix}${details.duration_value}\\b`, 'g'), ' ')
}

export function deniedOnset(text) {
  const details = rules.assessment_details
  return new RegExp(`${details.detail_denial_prefix}${details.duration_value}\\b`).test(affirmedText(text))
}

export function hasSeparateDetails(text) {
  const details = rules.assessment_details
  const value = assessmentText(text)
  for (const field of ['severity', 'duration']) {
    const values = [...value.matchAll(new RegExp(`\\b${details[`${field}_value`]}\\b`, 'g'))]
      .map((match) => match[0].replace(/\s+/g, ''))
    if (new Set(values).size > 1) return true
  }
  const sideText = value.replace(new RegExp(details.non_anatomical_side, 'g'), '')
    .replace(new RegExp(`${details.detail_denial_prefix}${details.side_value}\\b`, 'g'), '')
  const sides = [...sideText.matchAll(new RegExp(`\\b${details.side_value}\\b`, 'g'))]
    .map((match) => /^(left|kaliwa)/.test(match[0]) ? 'left' : 'right')
  return new Set(sides).size > 1
}

export function detailConflicts(text) {
  const value = assessmentText(text)
  return Object.fromEntries(['severity', 'duration'].map((field) => {
    const term = rules.assessment_details[`${field}_value`]
    // Overlapping pairs also detect the last alternative in a three-value list.
    const alternatives = new RegExp(`(?=\\b(${term})\\s+(?:or|o)\\s+(${term})\\b)`, 'g')
    const conflict = [...value.matchAll(alternatives)].some((match) => match[1].replace(/\s+/g, '') !== match[2].replace(/\s+/g, ''))
    return [field, conflict]
  }))
}

export function requestedLanguage(value) {
  const text = String(value || '').trim().toLowerCase().replace(/\s+/g, ' ')
  return Object.entries(rules.language_requests).find(([, pattern]) => new RegExp(pattern).test(text))?.[0] || null
}

export function retractSymptoms(original, message) {
  const text = normalizeAliases(message)
  if (!new RegExp(rules.correction_prefix).test(text)) return original
  const denied = [...text.matchAll(negation)].map((match) => match[0]).join(' ')
  for (const pattern of rules.retractable_symptoms) {
    if (new RegExp(`\\b${pattern}\\b`).test(denied)) {
      original = original.replace(new RegExp(`\\b${pattern}\\b`, 'gi'), ' ')
    }
  }
  return original
}

export function orthopedicWarning(text, normalized) {
  const raw = affirmedText(text)
  const safety = rules.orthopedic_safety
  if (safety.MENTAL_HEALTH_CRISIS_PHRASES.some((term) => raw.includes(term))) return 'MENTAL_HEALTH_CRISIS'
  if (generalEmergency(raw) || saddleEmergency(raw)) return 'EMERGENCY'
  const versions = [raw, anatomyWarningText(normalized)]
  // Never connect a symptom in one copy to a body part in the other copy.
  if (versions.some(value => safety.RED_FLAGS.some(term => value.includes(term))
      || safety.RED_FLAG_PATTERNS.some(pattern => new RegExp(pattern).test(value)))) return 'EMERGENCY'
  if (versions.some(value => safety.URGENT_PATTERNS.some(pattern => new RegExp(pattern).test(value)))) return 'URGENT'
  return null
}

export function laterality(text) {
  const value = affirmedText(text)
    .replace(new RegExp(rules.assessment_details.non_anatomical_side, 'g'), '')
    .replace(/\b(?:not|hindi|di)\s+(?:the |my |ang )?(?:left|right|kaliwa(?:ng)?|kanan(?:g)?)\b/g, '')
  if (/\b(?:both|bilateral|pareho|magkabilang)\b|\bdalawang\s+(?:tuhod|balikat|siko|pulso|kamay|braso|hita|binti|paa|sakong|knee|shoulder|elbow|wrist|hand|arm|thigh|leg|foot|ankle)s?\b/.test(value)) return 'both'
  const matches = [...value.matchAll(/\b(left|right|kaliwa(?:ng)?|kanan(?:g)?)\b/g)]
  if (!matches.length) return null
  return /^(left|kaliwa)/.test(matches.at(-1)[1]) ? 'left' : 'right'
}
