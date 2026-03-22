import nlp from 'compromise'
import intentClassifier from './intentClassifier'
import { initializeConversation, updateConversation, matchSeverity, matchDuration, freshSymptomState, isRestartRequest, STATES } from './conversationManager'
import { generateResponse } from './responseGenerator'

const YES_VALUES = ['yes', 'y', 'sure', 'ok', 'okay', 'yeah', 'yep']

const BODY_PART_KEYWORDS = ['head', 'chest', 'stomach', 'back', 'arm', 'leg', 'throat', 'eye', 'ear', 'skin', 'joint']
const SEVERITY_KEYWORDS = [
  'mild', 'slight', 'a little', 'moderate', 'quite', 'very', 'severe', 'extreme', 'unbearable', 'sharp', 'dull', 'constant', 'intermittent', 'comes and goes'
]

export const GREETING_MESSAGE = "Hello! I'm MediGuide, your health assistant. Please tell me your main symptom so I can help."

export const FOLLOW_UP_SUGGESTIONS = [
  { id: 1, text: 'Tell me more', action: 'more_details' },
  { id: 2, text: 'Find nearby clinic', action: 'find_clinic' }
]

const VARIANT_PROMPT_FALLBACK =
  "I didn't quite understand that. Could you describe your symptoms in more detail? For example: where does it hurt, how long have you had it, and how severe is it?"

function normalize(text = '') {
  return text
    .toLowerCase()
    .replace(/[.,!?;:()"\[\]\/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function detectNegatedSymptoms(text, symptoms) {
  const normalized = normalize(text)
  return symptoms.filter((symptom) => {
    const escaped = symptom.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')
    const pattern = new RegExp(`(no|not|don't have|do not have|without|never).*\\b${escaped}\\b`, 'i')
    return !pattern.test(normalized)
  })
}

function extractEntities(text) {
  const doc = nlp(text)

  const nouns = doc.nouns().out('array')
  const adjectives = doc.adjectives().out('array')

  const bodyParts = new Set()
  BODY_PART_KEYWORDS.forEach((part) => {
    if (new RegExp(`\\b${part}\\b`, 'i').test(text)) bodyParts.add(part)
  })

  const durationRegex = /\b(for\s+\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?)|since\s+(yesterday|today|this morning|last night|this evening|this afternoon)|for\s+a\s+(day|week|month))\b/i
  const durationMatch = text.match(durationRegex)
  const duration = durationMatch ? durationMatch[0] : null

  const severity = SEVERITY_KEYWORDS.find((word) => new RegExp(`\\b${word.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text)) || null

  const verbs = doc.verbs().out('array')
  const symptomVerbs = verbs.filter((v) => /hurt|ache|feel|experienc|have|suffer/i.test(v))

  return {
    nouns,
    adjectives,
    bodyParts: Array.from(bodyParts),
    duration,
    severity,
    symptomVerbs
  }
}

function buildEntities(text, intentResult) {
  const entities = extractEntities(text)
  const symptoms = intentResult.extractedSymptoms || []
  const validSymptoms = detectNegatedSymptoms(text, symptoms)

  return {
    symptoms: validSymptoms,
    bodyParts: entities.bodyParts,
    duration: intentResult.duration || entities.duration,
    severity: intentResult.severity || entities.severity,
    nouns: entities.nouns,
    adjectives: entities.adjectives,
    symptomVerbs: entities.symptomVerbs
  }
}

function shouldSuggestFacility(context) {
  return (context.lowConfidenceCount || 0) >= 3
}

export async function sendMessage(userText, conversationState = null) {
  const normalizedText = normalize(userText)
  const context = conversationState || initializeConversation()

  console.log('Current state:', context.state)

  // Handle restart from any state
  if (isRestartRequest(normalizedText)) {
    const freshState = freshSymptomState()
    return {
      botReply: {
        message: GREETING_MESSAGE,
        suggestions: FOLLOW_UP_SUGGESTIONS,
        confidence: 1,
        entities: {},
        isEmergency: false
      },
      updatedState: freshState,
      entities: {}
    }
  }

  // Emergency detection — from any state
  const intentResult = intentClassifier.scoreIntent(userText)
  if (intentResult.intent === 'emergency' && intentResult.confidence >= 0.15) {
    const entities = buildEntities(userText, intentResult)
    const reply = generateResponse({
      intent: 'emergency',
      extractedSymptoms: entities.symptoms,
      severity: entities.severity,
      duration: entities.duration,
      bodyParts: entities.bodyParts,
      confidence: intentResult.confidence,
      secondaryIntent: intentResult.secondaryIntent || null,
      secondaryConfidence: intentResult.secondaryConfidence || 0,
    })
    return {
      botReply: { ...reply, confidence: intentResult.confidence, entities },
      updatedState: { ...context, state: STATES.DONE },
      entities
    }
  }

  // --- CLARIFY_SEVERITY: bypass intent classifier, match severity directly ---
  if (context.state === STATES.CLARIFY_SEVERITY) {
    const severity = matchSeverity(userText)
    if (severity) {
      const updatedState = { ...context, severity, state: STATES.CLARIFY_DURATION }
      const entities = buildEntities(userText, { extractedSymptoms: [], severity, duration: null })
      return {
        botReply: {
          message: 'Thanks. How long have you been experiencing this?',
          suggestions: [
            { id: 1, text: 'Less than a day', action: 'set_duration' },
            { id: 2, text: 'A few days', action: 'set_duration' },
            { id: 3, text: 'A week or more', action: 'set_duration' }
          ],
          confidence: 1,
          entities,
          isEmergency: false
        },
        updatedState,
        entities
      }
    }
    return {
      botReply: {
        message: 'Please describe the severity \u2014 is it mild, moderate, or severe?',
        suggestions: [
          { id: 1, text: 'Mild', action: 'set_severity' },
          { id: 2, text: 'Moderate', action: 'set_severity' },
          { id: 3, text: 'Severe', action: 'set_severity' }
        ],
        confidence: 1,
        entities: buildEntities(userText, { extractedSymptoms: [], severity: null, duration: null }),
        isEmergency: false
      },
      updatedState: context,
      entities: buildEntities(userText, { extractedSymptoms: [], severity: null, duration: null })
    }
  }

  // --- CLARIFY_DURATION: bypass intent classifier, match duration directly ---
  if (context.state === STATES.CLARIFY_DURATION) {
    const duration = matchDuration(userText)
    if (duration) {
      const updatedState = { ...context, duration, state: STATES.SUGGEST_FACILITY }
      const entities = buildEntities(userText, { extractedSymptoms: [], severity: null, duration })
      const resp = generateResponse({
        intent: updatedState.lastIntent || 'unknown',
        extractedSymptoms: updatedState.symptoms,
        severity: updatedState.severity,
        duration: updatedState.duration,
        bodyParts: updatedState.bodyParts,
        confidence: 1,
        secondaryIntent: updatedState.secondaryIntent || null,
        secondaryConfidence: updatedState.secondaryConfidence || 0,
      })

      // Append facility prompt to the guidance response
      resp.message += '\n\nWould you like me to show you nearby medical facilities?'
      resp.suggestions = [
        { id: 1, text: 'Yes, show map', action: 'show_map' },
        { id: 2, text: 'No thanks', action: 'no' },
      ]

      return {
        botReply: { ...resp, confidence: 1, entities, isEmergency: false },
        updatedState,
        entities
      }
    }
    return {
      botReply: {
        message: 'Please describe how long you have had this symptom.',
        suggestions: [
          { id: 1, text: 'Less than a day', action: 'set_duration' },
          { id: 2, text: 'A few days', action: 'set_duration' },
          { id: 3, text: 'A week or more', action: 'set_duration' }
        ],
        confidence: 1,
        entities: buildEntities(userText, { extractedSymptoms: [], severity: null, duration: null }),
        isEmergency: false
      },
      updatedState: context,
      entities: buildEntities(userText, { extractedSymptoms: [], severity: null, duration: null })
    }
  }

  // --- Normal flow: run intent classifier ---
  const entities = buildEntities(userText, intentResult)

  let updatedState = updateConversation(context, {
    intent: intentResult.intent,
    confidence: intentResult.confidence,
    symptoms: entities.symptoms,
    severity: entities.severity,
    duration: entities.duration,
    bodyParts: entities.bodyParts
  })

  // Pass through secondary intent for dual-category support
  if (intentResult.secondaryIntent) {
    updatedState.secondaryIntent = intentResult.secondaryIntent
    updatedState.secondaryConfidence = intentResult.secondaryConfidence
  }

  if (intentResult.confidence < 0.15) {
    const weakReply = {
      message: VARIANT_PROMPT_FALLBACK,
      suggestions: [
        { id: 1, text: 'Tell me more', action: 'more_details' },
        { id: 2, text: 'Find nearby clinic', action: 'find_clinic' }
      ],
      confidence: intentResult.confidence,
      entities,
      isEmergency: false
    }

    if (shouldSuggestFacility(updatedState)) {
      weakReply.message = 'It seems I\u2019m having trouble understanding. Would you like me to show you nearby medical facilities instead?'
      weakReply.suggestions.push({ id: 3, text: 'Show map', action: 'show_map' })
    }

    return { botReply: weakReply, updatedState, entities }
  }

  let botReply

  // GREETING → ASK_SYMPTOMS (updateConversation already advanced)
  if (context.state === STATES.GREETING) {
    // Symptoms detected on first message — skip ASK_SYMPTOMS, go to severity
    if (entities.symptoms.length > 0) {
      updatedState.state = STATES.CLARIFY_SEVERITY
      botReply = {
        message: 'How severe would you say it is \u2014 mild, moderate, or severe?',
        suggestions: [
          { id: 1, text: 'Mild', action: 'set_severity' },
          { id: 2, text: 'Moderate', action: 'set_severity' },
          { id: 3, text: 'Severe', action: 'set_severity' }
        ],
        confidence: intentResult.confidence,
        entities
      }
    } else {
      updatedState.state = STATES.ASK_SYMPTOMS
      botReply = {
        message: "Please describe your symptoms or say 'I feel' followed by what bothers you.",
        suggestions: FOLLOW_UP_SUGGESTIONS,
        confidence: intentResult.confidence,
        entities
      }
    }
  } else if (context.state === STATES.ASK_SYMPTOMS || updatedState.state === STATES.ASK_SYMPTOMS) {
    if (entities.symptoms.length === 0) {
      updatedState.state = STATES.ASK_SYMPTOMS
      botReply = {
        message: "Can you please tell me what symptoms you're experiencing? For example: 'My head hurts' or 'I have a cough'.",
        suggestions: FOLLOW_UP_SUGGESTIONS,
        confidence: intentResult.confidence,
        entities
      }
    } else {
      updatedState.state = STATES.CLARIFY_SEVERITY
      botReply = {
        message: 'How severe would you say it is \u2014 mild, moderate, or severe?',
        suggestions: [
          { id: 1, text: 'Mild', action: 'set_severity' },
          { id: 2, text: 'Moderate', action: 'set_severity' },
          { id: 3, text: 'Severe', action: 'set_severity' }
        ],
        confidence: intentResult.confidence,
        entities
      }
    }
  } else if (updatedState.state === STATES.SUGGEST_FACILITY) {
    // If the conversation was auto-reset by updateConversation (new symptoms detected),
    // this won't trigger because updatedState would be CLARIFY_SEVERITY instead
    botReply = {
      message: 'Would you like me to show you nearby medical facilities?',
      suggestions: [
        { id: 1, text: 'Yes', action: 'show_map' },
        { id: 2, text: 'No', action: 'no' }
      ],
      confidence: intentResult.confidence,
      entities
    }
    updatedState.state = STATES.DONE
  } else if (updatedState.state === STATES.CLARIFY_SEVERITY) {
    // Auto-reset from GIVE_GUIDANCE/SUGGEST_FACILITY/DONE with new symptoms
    botReply = {
      message: 'How severe would you say it is — mild, moderate, or severe?',
      suggestions: [
        { id: 1, text: 'Mild', action: 'set_severity' },
        { id: 2, text: 'Moderate', action: 'set_severity' },
        { id: 3, text: 'Severe', action: 'set_severity' }
      ],
      confidence: intentResult.confidence,
      entities
    }
  } else {
    const resp = generateResponse({
      intent: intentResult.intent,
      extractedSymptoms: updatedState.symptoms,
      severity: updatedState.severity,
      duration: updatedState.duration,
      bodyParts: updatedState.bodyParts,
      confidence: intentResult.confidence,
      secondaryIntent: intentResult.secondaryIntent || null,
      secondaryConfidence: intentResult.secondaryConfidence || 0,
    })
    botReply = { ...resp, confidence: intentResult.confidence, entities }
  }

  return { botReply, updatedState, entities }
}

export const chatEngine = {
  sendMessage,
  initializeConversation,
  STATES,
  GREETING_MESSAGE,
  FOLLOW_UP_SUGGESTIONS
}

export default {
  ...chatEngine
}
