const MEDICAL_DISCLAIMER = '⚠️ This is not a medical diagnosis. Please consult a licensed healthcare professional.'

const responseTemplates = {
  respiratory: [
    'It sounds like youre dealing with {severity} respiratory symptoms like {symptom} affecting {bodyParts} for {duration}. {disclaimer}',
    'Your description fits a respiratory issue ({symptom}). {severityText} period: {duration}. {disclaimer}',
    'Those signs point to something respiratory such as {symptom}. I recommend evaluation soon. {disclaimer}'
  ],
  gastrointestinal: [
    'It appears to be a gastrointestinal concern: {symptom}. {severityText} and duration {duration}. {disclaimer}',
    'Symptoms like {symptom} often come from digestive issues. {severityText}, {duration}. {disclaimer}',
    'GI symptoms detected: {symptom}. Consider staying hydrated and seeing a provider if it persists. {disclaimer}'
  ],
  neurological: [
    'Neurological symptoms ({symptom}) noticed. {severityText}, {duration}. {disclaimer}',
    'You may be experiencing a neurological concern with {symptom}. {disclaimer}',
    '{severityText} {symptom} in {bodyParts} for {duration} suggests an evaluation is wise. {disclaimer}'
  ],
  musculoskeletal: [
    'Sounds like musculoskeletal pain: {symptom} in {bodyParts}. {severityText} for {duration}. {disclaimer}',
    '{symptom} may indicate a muscle/joint issue. {disclaimer}',
    'Injury-type report ({symptom}) won’t ignore. Seek care if severe. {disclaimer}'
  ],
  dermatological: [
    'Skin-related concern ({symptom}) noted. {severityText} and {duration}. {disclaimer}',
    'Dermatological issue possible: {symptom}. Please observe and consult if persistent. {disclaimer}',
    'Eczema/ rash-like symptoms ({symptom}) may need topical care or doctor visit. {disclaimer}'
  ],
  mental_health: [
    'Mental health signal: {symptom}. {severityText} since {duration}. {disclaimer}',
    'I hear stress/anxiety symptoms ({symptom}). Reach out to support and provider too. {disclaimer}',
    'You are experiencing {symptom}. Immediate coping and professional support is valuable. {disclaimer}'
  ],
  fever_infection: [
    'Fever/infection signs ({symptom}) detected. {severityText} for {duration}. {disclaimer}',
    'You may have an infection syndrome. Stay hydrated and seek care if persistent. {disclaimer}',
    'Body ache/fever signals ({symptom}); monitor temperature and get medical help if it worsens. {disclaimer}'
  ],
  default: [
    'I did not understand fully, but I registered: {symptom}. Could you describe severity or duration? {disclaimer}',
    'Thanks for sharing. {severityText} {symptom}. Can you add duration? {disclaimer}',
    'I’m processing your info. {symptom} with {severityText} and {duration}. {disclaimer}'
  ]
}

const chooseRandom = (arr) => arr[Math.floor(Math.random() * arr.length)]

export const generateResponse = ({ intent, extractedSymptoms, severity, duration, bodyParts, confidence }) => {
  if (intent === 'emergency') {
    return {
      message:
        '🚨 This sounds like a medical emergency. Please call emergency services (911 / local emergency number) or go to the nearest ER right now.',
      isEmergency: true,
      suggestions: [
        { id: 1, text: 'Call emergency (911)', action: 'call_emergency' },
        { id: 2, text: 'Show me map', action: 'show_map' }
      ]
    }
  }

  if (confidence < 0.15) {
    return {
      message:
        "I didn't quite understand that. Could you describe your symptoms in more detail? For example: where does it hurt, how long have you had it, and how severe is it?",
      isEmergency: false,
      suggestions: [
        { id: 1, text: 'Tell me more', action: 'more_details' },
        { id: 2, text: 'Find nearby clinic', action: 'find_clinic' }
      ]
    }
  }

  const symptom = extractedSymptoms.length > 0 ? extractedSymptoms.join(', ') : 'your symptom'
  const parts = bodyParts.length > 0 ? bodyParts.join(', ') : 'your body'
  const sev = severity ? severity : 'unspecified severity'
  const dur = duration || 'unspecified duration'

  const templateSet = responseTemplates[intent] || responseTemplates.default
  const template = chooseRandom(templateSet)

  const replacement = template
    .replace('{symptom}', symptom)
    .replace('{bodyParts}', parts)
    .replace('{severity}', sev)
    .replace('{duration}', dur)
    .replace('{disclaimer}', MEDICAL_DISCLAIMER)
    .replace('{severityText}', severity ? `Severity: ${severity}.` : 'Severity not provided.')

  return {
    message: replacement,
    isEmergency: false,
    suggestions: [
      { id: 1, text: 'Find nearby clinic', action: 'find_clinic' },
      { id: 2, text: 'Tell me more', action: 'more_details' }
    ]
  }
}
