import config from '../config'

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
      error: false,
      source: 'flask',
    }
  } catch (error) {
    console.warn('Flask offline, using fallback:', error.message)

    const stage = conversationState?.stage || 'ASK_SYMPTOMS'
    const fallback = FALLBACK_RESPONSES[stage] || FALLBACK_RESPONSES.ASK_SYMPTOMS

    return {
      botReply: fallback.reply,
      newState: {
        ...conversationState,
        ...fallback.state,
      },
      showChips: fallback.chips,
      error: false,
      source: 'fallback',
    }
  }
}
