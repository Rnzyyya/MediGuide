const BODY_PART_LABELS = {
  ankle: 'Ankle',
  arm: 'Arm',
  back: 'Back',
  bone: 'Bone',
  elbow: 'Elbow',
  finger: 'Finger',
  foot: 'Foot',
  hand: 'Hand',
  heel: 'Heel',
  hip: 'Hip',
  jaw: 'Jaw joint',
  joint: 'Joint',
  knee: 'Knee',
  leg: 'Leg',
  'low back': 'Lower back',
  muscle: 'Muscle',
  neck: 'Neck',
  rib: 'Rib',
  shoulder: 'Shoulder',
  thigh: 'Thigh',
  toe: 'Toe',
  wrist: 'Wrist',
}

const CATEGORY_LABELS = {
  bone: 'Bone concern',
  injury: 'Orthopedic injury or swelling',
  joint: 'Joint concern',
  muscle: 'Muscle or soft-tissue concern',
  nerve: 'Nerve-related concern',
  spine: 'Back or neck concern',
}

const SEVERITY_LABELS = {
  mild: 'Mild',
  moderate: 'Moderate',
  severe: 'Severe',
  uncertain: 'Not sure',
}

const DURATION_LABELS = {
  acute: 'Today or recent',
  days: 'A few days',
  chronic: 'A week or longer, or recurring',
  uncertain: 'Not sure',
}

const VALID_SEVERITIES = new Set(Object.keys(SEVERITY_LABELS))
const VALID_DURATIONS = new Set(Object.keys(DURATION_LABELS))

function cleanText(value, limit) {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, limit)
}

function titleCase(value) {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function bodyPartLabel(value) {
  const clean = cleanText(value, 40).toLowerCase()
  return BODY_PART_LABELS[clean] || titleCase(clean.replaceAll('_', ' '))
}

function affectedAreaLabel(parts, side) {
  const uniqueParts = [...new Set(parts.map(bodyPartLabel).filter(Boolean))]
  const sideLabel = { left: 'Left', right: 'Right', both: 'Both sides' }[side] || ''
  if (!uniqueParts.length) return ''
  const body = uniqueParts.join(', ')
  if (side === 'both') return `${sideLabel}: ${body}`
  if (sideLabel) return `${sideLabel} ${body.charAt(0).toLowerCase()}${body.slice(1)}`
  return body
}

export function createChatBookingDraft(state) {
  if (!state || typeof state !== 'object') return null

  const parts = Array.isArray(state.affected_body_parts)
    ? state.affected_body_parts.filter((part) => typeof part === 'string').slice(0, 6)
    : []
  const affectedArea = affectedAreaLabel(parts, state.side)
  const symptomItems = Array.isArray(state.symptoms)
    ? [...new Set(state.symptoms.map((item) => cleanText(item, 80)).filter(Boolean))].slice(0, 8)
    : []
  const symptoms = symptomItems.join(', ')
  const description = cleanText(state.original_message || state.originalMessage, 1000)
  const category = CATEGORY_LABELS[state.care_category] || ''

  if (!affectedArea && !symptoms && !description && !category) return null

  const leadingSymptom = symptomItems[0] || ''
  const concern = cleanText(
    affectedArea && leadingSymptom
      ? /^(pain|swelling|stiffness|numbness|weakness)$/i.test(leadingSymptom)
        ? `${affectedArea} ${leadingSymptom}`
        : `${affectedArea}: ${leadingSymptom}`
      : affectedArea ? `${affectedArea} concern` : leadingSymptom || category || 'Orthopedic concern',
    200,
  )

  return {
    version: 1,
    concern,
    affectedArea,
    symptoms,
    severity: state.severity_uncertain
      ? 'uncertain'
      : VALID_SEVERITIES.has(state.severity) ? state.severity : '',
    duration: state.duration_uncertain
      ? 'uncertain'
      : VALID_DURATIONS.has(state.duration) ? state.duration : '',
    description,
  }
}

export function createAppointmentPrefill(draft) {
  if (!draft || typeof draft !== 'object') return null

  const concern = cleanText(draft.concern, 200)
  if (!concern) return null

  const affectedArea = cleanText(draft.affectedArea, 120)
  const symptoms = cleanText(draft.symptoms, 400)
  const description = cleanText(draft.description, 1000)
  const severity = VALID_SEVERITIES.has(draft.severity) ? draft.severity : ''
  const duration = VALID_DURATIONS.has(draft.duration) ? draft.duration : ''
  const lines = []

  if (affectedArea) lines.push(`Affected area: ${affectedArea}`)
  if (symptoms) lines.push(`Reported symptoms: ${symptoms}`)
  if (severity) lines.push(`Severity: ${SEVERITY_LABELS[severity]}`)
  if (duration) lines.push(`Duration: ${DURATION_LABELS[duration]}`)
  if (description) lines.push(`Patient's description: ${description}`)

  return {
    source: 'patient-reviewed-chat-summary',
    version: 1,
    concern,
    symptom_description: lines.join('\n').slice(0, 2000),
  }
}

export function normalizeAppointmentPrefill(value) {
  if (!value || value.source !== 'patient-reviewed-chat-summary' || value.version !== 1) {
    return null
  }

  const concern = cleanText(value.concern, 200)
  if (!concern) return null

  return {
    concern,
    symptom_description: typeof value.symptom_description === 'string'
      ? value.symptom_description.replace(/\r\n/g, '\n').trim().slice(0, 2000)
      : '',
  }
}
