import config from '../config'

const NAVIGATION_PHRASES = [
  'go to map', 'open map', 'show map', 'map page',
  'find nearby', 'nearby clinic', 'nearby hospital',
  'find clinic', 'find hospital', 'locate clinic',
  'locate hospital', 'where is a clinic', 'where is a hospital',
  'show clinic', 'show hospital', 'go to facilities',
  'medical facilities', 'clinics near me', 'hospitals near me',
]

const GREETING_PHRASES = [
  'hello', 'hi', 'hey', 'yo', 'good morning',
  'good afternoon', 'good evening', 'kumusta',
  'musta', 'magandang umaga', 'magandang hapon',
]

function isNavigationIntent(text) {
  const lower = text.toLowerCase().trim()
  return NAVIGATION_PHRASES.some((p) => lower.includes(p))
}

function isGreetingIntent(text) {
  const lower = text.toLowerCase().trim()
  return GREETING_PHRASES.some((g) => lower.includes(g))
}

/**
 * Client-side fallback responses when Flask is offline.
 * Keeps the app functional during development or before backend deployment.
 */
const FALLBACK_RESPONSES = {
  ASK_SYMPTOMS: {
    reply: 'I understand. How severe would you say your symptoms are?',
    chips: ['Mild', 'Moderate', 'Severe'],
    state: { stage: 'ASK_SEVERITY' },
  },
  ASK_SEVERITY: {
    reply: 'How long have you been experiencing this?',
    chips: ['Less than a day', 'A few days', 'About a week', 'More than a week'],
    state: { stage: 'ASK_DURATION' },
  },
  ASK_DURATION: {
    reply:
      'Thank you for sharing your symptoms.\n\n' +
      'Based on what you described, I recommend consulting a **General Practitioner** for proper evaluation.\n\n' +
      '**Self-care tip:** Rest well, stay hydrated, and monitor your symptoms.\n\n' +
      'If symptoms persist or worsen, please see a doctor soon.\n\n' +
      '⚠️ This is not a medical diagnosis. Please consult a licensed healthcare professional.',
    chips: ['Start new symptom', 'Find nearby clinic'],
    state: {
      stage: 'ASK_SYMPTOMS',
      intent: null,
      symptoms: [],
      severity: null,
      duration: null,
    },
  },
}

/**
 * Send a message to the MediGuide Flask API.
 * Falls back to basic client-side responses if Flask is unreachable.
 * Returns { botReply, newState, showChips, error, source }
 */
export async function sendMessageToAPI(message, conversationState = null) {
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)

    const response = await fetch(`${config.API_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        state: conversationState,
      }),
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
    console.warn('Flask offline, using fallback:', error.message)

    const stage = conversationState?.stage || 'ASK_SYMPTOMS'

    // Navigation intent — redirect to map
    if (isNavigationIntent(message)) {
      return {
        botReply:
          'I\'ll take you to the Map so you can find nearby medical facilities! 📍',
        newState: conversationState || { stage: 'ASK_SYMPTOMS' },
        showChips: [],
        navigateTo: '/map',
        error: false,
        source: 'fallback',
      }
    }

    // Greeting intent — friendly reply without advancing stage
    if (isGreetingIntent(message) && stage === 'ASK_SYMPTOMS') {
      return {
        botReply:
          'Hello! I\'m MediGuide, your health assistant. ' +
          'I can help you understand your symptoms and find nearby medical facilities.\n\n' +
          'Tell me — what symptoms are you experiencing today?',
        newState: { stage: 'ASK_SYMPTOMS' },
        showChips: [
          'I have a headache',
          'I feel anxious',
          'I have a cough',
          'Find nearby clinic',
        ],
        navigateTo: null,
        error: false,
        source: 'fallback',
      }
    }

    const fallback = FALLBACK_RESPONSES[stage] || FALLBACK_RESPONSES.ASK_SYMPTOMS

    return {
      botReply: fallback.reply,
      newState: {
        ...conversationState,
        ...fallback.state,
      },
      showChips: fallback.chips,
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }
}
