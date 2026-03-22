// Conversation state machine — strict ASK_SYMPTOMS → ASK_SEVERITY → ASK_DURATION → guidance

import intentClassifier from './intentClassifier'
import { SYMPTOM_CATEGORIES, EMERGENCY_KEYWORDS } from './intentClassifier'
import { buildGuidanceResponse } from './responseGenerator'
import { translateTagalog } from './synonymMap'

export const initialState = {
  stage: 'ASK_SYMPTOMS',
  intent: null,
  symptoms: [],
  bodyPart: null,
  severity: null,
  duration: null,
  confidence: 0,
}

export const GREETING_MESSAGE =
  "Hello! I'm MediGuide, your health assistant. Please tell me your main symptom so I can help."

const RESET_PHRASES = [
  'start over', 'restart', 'new symptom', 'different symptom',
  'another symptom', 'reset', 'begin again', 'start again',
]

function isResetCommand(text) {
  const lower = text.toLowerCase().trim()
  return RESET_PHRASES.some((p) => lower.includes(p))
}

function isEmergency(text) {
  const lower = text.toLowerCase()
  return EMERGENCY_KEYWORDS.some((kw) => lower.includes(kw.toLowerCase()))
}

function detectSeverity(text) {
  const lower = text.toLowerCase().trim()
  const map = {
    mild: ['mild', 'slight', 'a little', 'not that bad', 'minor', 'light', 'konti lang', 'kaunti lang', 'onti lang', 'banayad', 'mild / banayad'],
    moderate: ['moderate', 'medium', 'somewhat', 'average', 'manageable', 'katamtaman', 'moderate / katamtaman'],
    severe: ['severe', 'very', 'extreme', 'bad', 'really bad', 'unbearable', 'sharp', 'intense', 'terrible', 'horrible', 'super', 'matindi', 'grabe', 'sobra', 'malubha', 'severe / malubha'],
  }
  for (const [level, words] of Object.entries(map)) {
    if (words.some((w) => lower.includes(w))) return level
  }
  return null
}

function detectDuration(text) {
  const lower = text.toLowerCase().trim()
  const chipPhrases = [
    'less than a day',
    'a few days',
    'about a week',
    'more than a week',
  ]
  const found = chipPhrases.find((p) => lower.includes(p))
  if (found) return found
  const regex = /\b(for\s+\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?|years?)|since\s+(yesterday|today|this morning|last night|this evening|this afternoon|last week|last month)|for\s+a\s+(day|week|month|few\s+days|couple\s+of\s+days|long\s+time)|\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s*(ago|now|already)?|a\s+(day|week|month|few\s+days)|just\s+(started|now|today)|on\s+and\s+off|comes\s+and\s+goes)\b/i
  const match = lower.match(regex)
  return match ? match[0] : null
}

export function processMessage(userText, currentState) {
  const text = userText.trim()
  const state = { ...currentState }

  // Reset from any stage
  if (isResetCommand(text)) {
    return {
      reply: "Sure! Let's start fresh. What symptoms are you experiencing?",
      newState: { ...initialState },
      chips: null,
    }
  }

  // Emergency from any stage
  if (isEmergency(text)) {
    return {
      reply: '🚨 This sounds like a medical emergency. Please call emergency services (911) or go to the nearest ER immediately.\n\nDo not delay seeking help.',
      newState: { ...initialState },
      chips: null,
    }
  }

  switch (state.stage) {
    case 'ASK_SYMPTOMS': {
      // Detect Tagalog and translate before classification
      const { translated, isTagalog } = translateTagalog(text)
      const textToClassify = isTagalog ? translated : text
      const result = intentClassifier.scoreIntent(textToClassify)

      if (result.intent === 'emergency' && result.confidence >= 0.15) {
        const emergencyMsg = isTagalog
          ? '🚨 Ito ay mukhang emergency. Tumawag agad sa emergency services (911) o pumunta sa pinakamalapit na ER.\n\n🚨 This sounds like a medical emergency. Please call emergency services (911) or go to the nearest ER immediately.'
          : '🚨 This sounds like a medical emergency. Please call emergency services (911) or go to the nearest ER immediately.\n\nDo not delay seeking help.'
        return {
          reply: emergencyMsg,
          newState: { ...initialState },
          chips: null,
        }
      }

      if (result.confidence < 0.15 || result.intent === 'unknown') {
        const unknownMsg = isTagalog
          ? 'Pasensya, hindi ko lubos na naintindihan. Maaari mo bang ilarawan ang iyong sintomas nang mas detalyado?\n\nI didn\'t quite understand that. Could you describe your symptoms in more detail?'
          : "I didn't quite understand that. Could you describe your symptoms in more detail? For example: where does it hurt, how long have you had it, and how severe is it?"
        return {
          reply: unknownMsg,
          newState: state,
          chips: null,
        }
      }

      const category = SYMPTOM_CATEGORIES[result.intent]
      const label = category ? category.label : result.intent

      if (isTagalog) {
        return {
          reply: `Naiintindihan kita — mukhang may **${label}** concern ka. Gaano po ito kalala?\n\nI understand — it sounds like a **${label}** concern. How severe would you say it is?`,
          newState: {
            ...state,
            stage: 'ASK_SEVERITY',
            intent: result.intent,
            symptoms: result.extractedSymptoms || [],
            confidence: result.confidence,
          },
          chips: ['Mild / Banayad', 'Moderate / Katamtaman', 'Severe / Malubha'],
        }
      }

      return {
        reply: `I see — it sounds like a **${label}** concern. How severe would you say it is?`,
        newState: {
          ...state,
          stage: 'ASK_SEVERITY',
          intent: result.intent,
          symptoms: result.extractedSymptoms || [],
          confidence: result.confidence,
        },
        chips: ['Mild', 'Moderate', 'Severe'],
      }
    }

    case 'ASK_SEVERITY': {
      const severity = detectSeverity(text)
      if (!severity) {
        return {
          reply: 'Please select or type your severity level: mild, moderate, or severe.',
          newState: state,
          chips: ['Mild', 'Moderate', 'Severe'],
        }
      }
      return {
        reply: `Got it — **${severity}**. How long have you been experiencing this?`,
        newState: { ...state, stage: 'ASK_DURATION', severity },
        chips: ['Less than a day', 'A few days', 'About a week', 'More than a week'],
      }
    }

    case 'ASK_DURATION': {
      const duration = detectDuration(text)
      if (!duration) {
        return {
          reply: 'Please select or describe how long you have had this symptom.',
          newState: state,
          chips: ['Less than a day', 'A few days', 'About a week', 'More than a week'],
        }
      }
      const finalState = { ...state, duration }
      const guidance = buildGuidanceResponse(finalState)
      return {
        reply: guidance,
        newState: { ...initialState },
        chips: null,
      }
    }

    default:
      return {
        reply: 'What symptoms are you experiencing?',
        newState: { ...initialState },
        chips: null,
      }
  }
}
