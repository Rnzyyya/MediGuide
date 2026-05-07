import config from '../config'
import {
  analyzeOrthopedicSymptoms,
  classifySeverity,
  getSeverityGuidance,
} from './orthopedicKnowledge'

const NAVIGATION_PHRASES = [
  'go to clinic', 'open clinic', 'show clinic', 'clinic info',
  'doctor schedule', 'doctor availability', 'directions',
  'navigate', 'map', 'location', 'where is the clinic',
]

const GREETING_PHRASES = [
  'hello', 'hi', 'hey', 'good morning', 'good afternoon',
  'good evening', 'kumusta', 'musta',
]

function includesAny(text, phrases) {
  const lower = text.toLowerCase().trim()
  return phrases.some((phrase) => lower.includes(phrase))
}

function buildFallbackGuidance(state, durationText) {
  const analysis = state.analysis || analyzeOrthopedicSymptoms(state.originalMessage || '')
  const severity = classifySeverity(`${state.originalMessage || ''} ${durationText}`, state.severity)
  const severityGuidance = getSeverityGuidance(severity, analysis.redFlags.length > 0)
  const category = analysis.primary

  if (!category) {
    return {
      botReply:
        'I can only assist with orthopedic concerns such as joint pain, muscle strain, swelling, injuries, bone discomfort, and back or neck pain.\n\n' +
        'Please describe the affected body part and what happened, or contact the partner clinic for proper guidance.',
      newState: { stage: 'ASK_SYMPTOMS' },
      showChips: ['Knee pain', 'Back pain', 'Twisted ankle', 'Clinic info'],
    }
  }

  const selfCare = category.selfCare.map((tip) => `<li>${tip}</li>`).join('')
  const redFlags = analysis.redFlags.length
    ? `<p><strong>Warning signs noticed:</strong> ${analysis.redFlags.join(', ')}</p>`
    : ''

  return {
    botReply: `
      <p><strong>${severityGuidance.priority}:</strong> ${severityGuidance.message}</p>
      <p><strong>Orthopedic concern:</strong> ${category.label}</p>
      <p><strong>Severity level:</strong> ${severityGuidance.label}</p>
      ${redFlags}
      <p><strong>General self-care guidance:</strong></p>
      <ul>${selfCare}</ul>
      <p><strong>Next step:</strong> Check the partner clinic schedule or request directions if you need in-person orthopedic care.</p>
      <p><em>This is not a medical diagnosis and is not a substitute for consultation with a licensed healthcare professional.</em></p>
    `.trim(),
    newState: { stage: 'ASK_SYMPTOMS' },
    showChips: ['Clinic info', 'Doctor availability', 'Directions', 'Describe new symptoms'],
  }
}

function fallbackOrthopedicReply(message, conversationState = null) {
  const stage = conversationState?.stage || 'ASK_SYMPTOMS'

  if (includesAny(message, NAVIGATION_PHRASES)) {
    return {
      botReply: 'Opening the partner orthopedic clinic page with schedule, location, and directions.',
      newState: conversationState || { stage: 'ASK_SYMPTOMS' },
      showChips: [],
      navigateTo: '/map',
      error: false,
      source: 'fallback',
    }
  }

  if (includesAny(message, GREETING_PHRASES) && stage === 'ASK_SYMPTOMS') {
    return {
      botReply:
        'Hello! I can help with orthopedic concerns only, such as joint pain, muscle strain, swelling, injuries, bone discomfort, or back and neck pain.\n\n' +
        'What orthopedic symptom are you experiencing today?',
      newState: { stage: 'ASK_SYMPTOMS' },
      showChips: ['Knee pain', 'Back pain', 'Twisted ankle', 'Shoulder pain'],
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }

  if (stage === 'ASK_SYMPTOMS') {
    const analysis = analyzeOrthopedicSymptoms(message)

    if (!analysis.primary) {
      return {
        botReply:
          'I am focused on orthopedic concerns only. Please describe bone, joint, muscle, posture, or injury-related symptoms, including the affected body part.',
        newState: { stage: 'ASK_SYMPTOMS' },
        showChips: ['Joint pain', 'Muscle strain', 'Swelling', 'Back pain'],
        navigateTo: null,
        error: false,
        source: 'fallback',
      }
    }

    return {
      botReply:
        `I understand this may be related to <strong>${analysis.primary.label}</strong>. ` +
        'How severe is it right now?',
      newState: {
        stage: 'ASK_SEVERITY',
        originalMessage: message,
        analysis,
      },
      showChips: ['Mild', 'Moderate', 'Severe'],
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }

  if (stage === 'ASK_SEVERITY') {
    return {
      botReply: 'How long has this been happening?',
      newState: {
        ...conversationState,
        stage: 'ASK_DURATION',
        severity: classifySeverity(conversationState?.originalMessage || '', message),
      },
      showChips: ['Today', 'A few days', 'More than a week', 'After an injury'],
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }

  if (stage === 'ASK_DURATION') {
    const guidance = buildFallbackGuidance(conversationState || {}, message)
    return {
      ...guidance,
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }

  return {
    botReply: 'Please describe your orthopedic symptom or open the clinic page for schedule and directions.',
    newState: { stage: 'ASK_SYMPTOMS' },
    showChips: ['Describe symptoms', 'Clinic info'],
    navigateTo: null,
    error: false,
    source: 'fallback',
  }
}

export async function sendMessageToAPI(message, conversationState = null) {
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)

    const response = await fetch(`${config.API_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, state: conversationState }),
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    const data = await response.json()

    return {
      botReply: data.reply,
      newState: data.state,
      showChips: data.chips || [],
      navigateTo: data.navigate_to || null,
      error: false,
      source: 'flask',
    }
  } catch (error) {
    console.warn('Flask offline, using orthopedic fallback:', error.message)
    return fallbackOrthopedicReply(message, conversationState)
  }
}
