import { SYMPTOM_CATEGORIES, wasLastInputTagalog } from './intentClassifier'

const MEDICAL_DISCLAIMER = '⚠️ This is not a medical diagnosis. Please consult a licensed healthcare professional.'

const MENTAL_HEALTH_CRISIS_KEYWORDS = [
  'suicidal', 'want to die', 'kill myself', 'end my life',
  'self harm', 'hurt myself', 'suicidal thoughts',
]

const chooseRandom = (arr) => arr[Math.floor(Math.random() * arr.length)]

/**
 * Determine urgency from category.urgencyRules instead of old emergency array.
 * Checks EMERGENCY → HIGH → MEDIUM → LOW in that order.
 */
function determineUrgency(intent, severity, extractedSymptoms, duration) {
  const category = SYMPTOM_CATEGORIES[intent]

  if (category && category.urgencyRules) {
    const rules = category.urgencyRules
    const symptomsLower = extractedSymptoms.map((s) => s.toLowerCase())

    // Check EMERGENCY rules
    if (rules.EMERGENCY) {
      const hasEmergency = rules.EMERGENCY.some((rule) => {
        const ruleLower = rule.toLowerCase()
        return symptomsLower.some((s) => s.includes(ruleLower) || ruleLower.includes(s))
      })
      if (hasEmergency) return 'EMERGENCY'
    }

    // Check HIGH rules
    if (rules.HIGH) {
      const hasHigh = rules.HIGH.some((rule) => {
        const ruleLower = rule.toLowerCase()
        return symptomsLower.some((s) => s.includes(ruleLower) || ruleLower.includes(s))
      })
      if (hasHigh) return 'HIGH'
    }

    // Check MEDIUM rules
    if (rules.MEDIUM) {
      const hasMedium = rules.MEDIUM.some((rule) => {
        const ruleLower = rule.toLowerCase()
        return symptomsLower.some((s) => s.includes(ruleLower) || ruleLower.includes(s))
      })
      if (hasMedium) return 'MEDIUM'
    }
  }

  // Severity-based fallback
  if (severity === 'severe' || severity === 'extreme' || severity === 'unbearable') {
    // Severe + long duration → escalate to EMERGENCY
    if (duration && /week|month|year/i.test(duration)) return 'EMERGENCY'
    return 'HIGH'
  }
  if (severity === 'moderate') {
    if (duration && /week|month|year/i.test(duration)) return 'HIGH'
    return 'MEDIUM'
  }

  // Cardiovascular is HIGH by default
  if (intent === 'cardiovascular') return 'HIGH'

  return 'LOW'
}

function getUrgencyMessage(urgency) {
  switch (urgency) {
    case 'EMERGENCY':
      return '🚨 This requires immediate medical attention. Please call emergency services or go to the nearest ER right now.'
    case 'HIGH':
      return '🔴 Please see a doctor as soon as possible today.'
    case 'MEDIUM':
      return '💛 Consider seeing a doctor within the next few days.'
    case 'LOW':
    default:
      return '💚 Here is some general self-care advice.'
  }
}

/**
 * Build a response block for a single category.
 */
function buildCategoryResponse(category, extractedSymptoms, severity, duration) {
  const symptomText = extractedSymptoms.length > 0 ? extractedSymptoms.join(', ') : 'your symptoms'

  // Pick 3 random conditions
  const shuffledConditions = [...category.conditions].sort(() => Math.random() - 0.5)
  const suggestedConditions = shuffledConditions.slice(0, 3).join(', ')

  // Pick a random self-care tip
  const selfCareTip = chooseRandom(category.selfCare)

  let block = ''
  block += `**${category.label}** concern (symptoms: ${symptomText})\n\n`
  if (severity) block += `**Severity:** ${severity}\n`
  if (duration) block += `**Duration:** ${duration}\n`
  if (severity || duration) block += '\n'
  block += `**Possible conditions:** ${suggestedConditions}. However, only a doctor can give you an accurate diagnosis.\n\n`
  block += `**Self-care tip:** ${selfCareTip}\n\n`
  block += `**Recommended specialist:** ${category.doctorType}\n`
  return block
}

export const generateResponse = ({ intent, extractedSymptoms, severity, duration, bodyParts, confidence, secondaryIntent, secondaryConfidence }) => {
  const isTagalog = wasLastInputTagalog()
  const tagalogGreeting = isTagalog ? 'Kumusta! ' : ''

  // --- Emergency handling ---
  if (intent === 'emergency') {
    const isMentalHealthCrisis = extractedSymptoms.some((s) =>
      MENTAL_HEALTH_CRISIS_KEYWORDS.some((k) => s.includes(k) || k.includes(s))
    )

    if (isMentalHealthCrisis) {
      // Use crisisResponse from mental_health category if available
      const mhCategory = SYMPTOM_CATEGORIES.mental_health
      const crisisMsg = mhCategory && mhCategory.crisisResponse
        ? mhCategory.crisisResponse
        : "I hear you and I'm concerned about your safety. Please reach out for help right now:\n\n" +
          '🆘 National Crisis Hotline (Philippines): 1553 (Hopeline) — available 24/7\n' +
          '🆘 In-Touch Crisis Line: (02) 8893-7603\n' +
          '🆘 Emergency: 911\n\n' +
          'You are not alone. Please talk to someone right now.'

      return {
        message: tagalogGreeting + crisisMsg,
        isEmergency: true,
        urgency: 'EMERGENCY',
        suggestions: [
          { id: 1, text: 'Call 911', action: 'call_emergency' },
          { id: 2, text: 'Call Hopeline (1553)', action: 'call_crisis' },
          { id: 3, text: 'Show me map', action: 'show_map' },
        ],
      }
    }

    return {
      message:
        tagalogGreeting +
        '🚨 This sounds like a medical emergency. Please call emergency services (911) or go to the nearest ER immediately.\n\nDo not delay seeking help.',
      isEmergency: true,
      urgency: 'EMERGENCY',
      suggestions: [
        { id: 1, text: 'Call emergency (911)', action: 'call_emergency' },
        { id: 2, text: 'Show me map', action: 'show_map' },
      ],
    }
  }

  // --- Low confidence handling ---
  if (confidence < 0.15) {
    return {
      message:
        tagalogGreeting +
        "I didn't quite understand that. Could you describe your symptoms in more detail? For example: where does it hurt, how long have you had it, and how severe is it?",
      isEmergency: false,
      urgency: 'LOW',
      suggestions: [
        { id: 1, text: 'Tell me more', action: 'more_details' },
        { id: 2, text: 'Find nearby clinic', action: 'find_clinic' },
      ],
    }
  }

  // --- Category-based response ---
  const category = SYMPTOM_CATEGORIES[intent]
  const secondaryCategory = secondaryIntent ? SYMPTOM_CATEGORIES[secondaryIntent] : null

  // Determine urgency for primary (and secondary if present), use the higher
  const primaryUrgency = determineUrgency(intent, severity, extractedSymptoms, duration)
  let finalUrgency = primaryUrgency
  if (secondaryCategory) {
    const secUrgency = determineUrgency(secondaryIntent, severity, extractedSymptoms, duration)
    const urgencyRank = { EMERGENCY: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }
    if ((urgencyRank[secUrgency] || 0) > (urgencyRank[primaryUrgency] || 0)) {
      finalUrgency = secUrgency
    }
  }

  const urgencyMessage = getUrgencyMessage(finalUrgency)

  // Confidence caveat for uncertain matches
  let confidenceCaveat = ''
  if (confidence >= 0.15 && confidence <= 0.4) {
    confidenceCaveat = "I'm not entirely sure about this, but based on what you described... "
  }

  let message = confidenceCaveat

  if (category) {
    // Dual-category response
    if (secondaryCategory) {
      message += 'Based on your symptoms, this could involve **multiple areas**:\n\n'
      message += '**1. ' + buildCategoryResponse(category, extractedSymptoms, severity, duration) + '\n'
      message += '**2. ' + buildCategoryResponse(secondaryCategory, extractedSymptoms, severity, duration) + '\n'
      message += 'Your symptoms overlap these areas. Please describe more specifically which concerns you most, or see a doctor for a proper evaluation.\n\n'
    } else {
      const symptomText = extractedSymptoms.length > 0 ? extractedSymptoms.join(', ') : 'your symptoms'
      message += `Based on your symptoms (${symptomText}), this appears to be a **${category.label}** concern.\n\n`
      if (severity) message += `**Severity:** ${severity}\n`
      if (duration) message += `**Duration:** ${duration}\n`
      if (severity || duration) message += '\n'

      const shuffledConditions = [...category.conditions].sort(() => Math.random() - 0.5)
      const suggestedConditions = shuffledConditions.slice(0, 3).join(', ')
      message += `**Possible conditions:** ${suggestedConditions}. However, only a doctor can give you an accurate diagnosis.\n\n`

      const selfCareTip = chooseRandom(category.selfCare)
      message += `**Self-care tip:** ${selfCareTip}\n\n`
      message += `**Recommended specialist:** ${category.doctorType}\n\n`
    }

    message += `${urgencyMessage}\n\n`
    message += MEDICAL_DISCLAIMER
  } else {
    const symptomText = extractedSymptoms.length > 0 ? extractedSymptoms.join(', ') : 'your symptoms'
    message += `I noticed these symptoms: ${symptomText}.`
    if (severity) message += ` Severity: ${severity}.`
    if (duration) message += ` Duration: ${duration}.`
    message += `\n\n${urgencyMessage}\n\n${MEDICAL_DISCLAIMER}`
  }

  return {
    message: tagalogGreeting + message,
    isEmergency: false,
    urgency: finalUrgency,
    suggestions: [
      { id: 1, text: 'Find nearby clinic', action: 'find_clinic' },
      { id: 2, text: 'Tell me more', action: 'more_details' },
    ],
  }
}

/**
 * Build a complete guidance response from collected conversation state.
 * Called by processMessage after all 3 stages (symptoms, severity, duration) are complete.
 */
export function buildGuidanceResponse(state) {
  const { intent, symptoms, severity, duration } = state
  const category = SYMPTOM_CATEGORIES[intent]
  const isTagalog = wasLastInputTagalog()
  const tagalogGreeting = isTagalog ? 'Kumusta! ' : ''

  if (!category) {
    const symptomText = symptoms.length > 0 ? symptoms.join(', ') : 'your symptoms'
    return (
      `${tagalogGreeting}Based on your symptoms (${symptomText}), severity: **${severity}**, duration: **${duration}**, please consult a healthcare professional for proper evaluation.\n\n` +
      MEDICAL_DISCLAIMER
    )
  }

  const urgency = determineUrgency(intent, severity, symptoms, duration)
  const urgencyMsg = getUrgencyMessage(urgency)
  const symptomText = symptoms.length > 0 ? symptoms.join(', ') : 'your symptoms'

  const shuffledConditions = [...category.conditions].sort(() => Math.random() - 0.5)
  const suggestedConditions = shuffledConditions.slice(0, 3).join(', ')
  const selfCareTip = chooseRandom(category.selfCare)

  let message = tagalogGreeting
  message += `Based on your symptoms (${symptomText}), this appears to be a **${category.label}** concern.\n\n`
  message += `**Severity:** ${severity}\n`
  message += `**Duration:** ${duration}\n\n`
  message += `**Possible conditions:** ${suggestedConditions}. However, only a doctor can give you an accurate diagnosis.\n\n`
  message += `**Self-care tip:** ${selfCareTip}\n\n`
  message += `**Recommended specialist:** ${category.doctorType}\n\n`
  message += `${urgencyMsg}\n\n`
  message += MEDICAL_DISCLAIMER
  message += '\n\nFeel free to describe another symptom if you need more help.'
  return message
}
