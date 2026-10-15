import config from '../config.js'
import { ANATOMY_PARTS } from './chatAnatomy.js'

const FEEDBACK_TIMEOUT_MS = 10000
const CATEGORIES = new Set(['joint', 'muscle', 'injury', 'bone', 'spine', 'nerve'])
const BODY_PARTS = new Set([
  ...ANATOMY_PARTS.map(part => part.key),
  'low back', 'lower back', 'hand', 'finger', 'wrist', 'elbow', 'shoulder',
  'neck', 'back', 'rib', 'hip', 'knee', 'ankle', 'foot', 'toe', 'leg',
  'arm', 'joint', 'muscle', 'bone', 'heel', 'jaw', 'jaw joint', 'thigh',
])
const SEVERITIES = new Set(['mild', 'moderate', 'severe', 'uncertain'])
const DURATIONS = new Set(['acute', 'days', 'chronic', 'uncertain'])
const REASONS = new Set([
  'misunderstood_symptoms',
  'repetitive_questions',
  'guidance_too_generic',
  'language_issue',
  'unclear_next_step',
  'other',
])

const FINAL_ASSESSMENT_MARKERS = [
  'chat-assessment-summary',
  'Some details are uncertain',
  'May hindi tiyak na detalye',
]

export const CHAT_FEEDBACK_REASONS = [
  { value: 'misunderstood_symptoms', english: 'Symptoms were misunderstood', filipino: 'Mali ang pagkaintindi sa sintomas' },
  { value: 'repetitive_questions', english: 'Questions felt repetitive', filipino: 'Paulit-ulit ang mga tanong' },
  { value: 'guidance_too_generic', english: 'Guidance was too general', filipino: 'Masyadong pangkalahatan ang payo' },
  { value: 'language_issue', english: 'Language or wording issue', filipino: 'May problema sa wika o pananalita' },
  { value: 'unclear_next_step', english: 'Next step was unclear', filipino: 'Hindi malinaw ang susunod na hakbang' },
  { value: 'other', english: 'Another reason', filipino: 'Ibang dahilan' },
]

function optionalValue(value, allowed) {
  return allowed.has(value) ? value : null
}

export function createChatFeedbackContext(state, responseSource, botReply) {
  if (!state || state.stage !== 'GUIDANCE') return null
  if (!FINAL_ASSESSMENT_MARKERS.some((marker) => String(botReply || '').includes(marker))) return null

  const category = optionalValue(state.care_category, CATEGORIES)
  if (!category) return null

  const bodyParts = Array.isArray(state.affected_body_parts)
    ? [...new Set(state.affected_body_parts.filter((part) => BODY_PARTS.has(part)))].slice(0, 6)
    : []

  return {
    language: state.language === 'filipino' ? 'filipino' : 'english',
    care_category: category,
    affected_body_parts: bodyParts,
    severity: state.severity_uncertain
      ? 'uncertain'
      : optionalValue(state.severity, SEVERITIES),
    duration: state.duration_uncertain
      ? 'uncertain'
      : optionalValue(state.duration, DURATIONS),
    response_source: responseSource === 'fallback' ? 'fallback' : 'flask',
  }
}

export function buildChatFeedbackPayload(context, rating, reason = null) {
  if (!context || !['helpful', 'needs_improvement'].includes(rating)) return null
  if (rating === 'needs_improvement' && !REASONS.has(reason)) return null

  return {
    rating,
    reason: rating === 'needs_improvement' ? reason : null,
    language: context.language,
    care_category: context.care_category,
    affected_body_parts: context.affected_body_parts,
    severity: context.severity,
    duration: context.duration,
    response_source: context.response_source,
  }
}

export async function submitChatFeedback(context, rating, reason = null) {
  const payload = buildChatFeedbackPayload(context, rating, reason)
  if (!payload) throw new Error('Choose a valid feedback option.')

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FEEDBACK_TIMEOUT_MS)

  try {
    const response = await fetch(`${config.API_URL}/api/chat-feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'Feedback could not be saved.')
    return data.feedback
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('Feedback timed out. Please try again.')
    }
    throw error
  } finally {
    clearTimeout(timeout)
  }
}
