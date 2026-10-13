import { getChatBookingCopy } from './chatBookingCopy.js'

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

const FILIPINO_BODY_PART_LABELS = {
  ankle: 'Bukong-bukong', arm: 'Braso', back: 'Likod', bone: 'Buto',
  elbow: 'Siko', finger: 'Daliri', foot: 'Paa', hand: 'Kamay', heel: 'Sakong',
  hip: 'Balakang', jaw: 'Panga', 'jaw joint': 'Panga', joint: 'Kasukasuan',
  knee: 'Tuhod', leg: 'Binti', 'low back': 'Ibabang likod', muscle: 'Kalamnan',
  neck: 'Leeg', rib: 'Tadyang', shoulder: 'Balikat', thigh: 'Hita',
  toe: 'Daliri ng paa', wrist: 'Pulso',
}

const FILIPINO_SYMPTOM_LABELS = {
  pain: 'sakit', swelling: 'pamamaga', stiffness: 'paninigas',
  numbness: 'pamamanhid', weakness: 'panghihina', tingling: 'pangingilig',
}

const FILIPINO_CATEGORY_LABELS = {
  bone: 'Concern sa buto', injury: 'Orthopedic injury o pamamaga',
  joint: 'Concern sa kasukasuan', muscle: 'Concern sa kalamnan o soft tissue',
  nerve: 'Concern na may kaugnayan sa nerve', spine: 'Concern sa likod o leeg',
}

const CATEGORY_LABELS = {
  bone: 'Bone concern',
  injury: 'Orthopedic injury or swelling',
  joint: 'Joint concern',
  muscle: 'Muscle or soft-tissue concern',
  nerve: 'Nerve-related concern',
  spine: 'Back or neck concern',
}

const VALID_SEVERITIES = new Set(Object.keys(getChatBookingCopy('english').severityOptions))
const VALID_DURATIONS = new Set(Object.keys(getChatBookingCopy('english').durationOptions))

function cleanText(value, limit) {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, limit)
}

function titleCase(value) {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function bodyPartLabel(value, language) {
  const clean = cleanText(value, 40).toLowerCase()
  const labels = language === 'filipino' ? FILIPINO_BODY_PART_LABELS : BODY_PART_LABELS
  return Object.hasOwn(labels, clean) ? labels[clean] : titleCase(clean.replaceAll('_', ' '))
}

function affectedAreaLabel(parts, side, language) {
  const uniqueParts = [...new Set(parts.map((part) => bodyPartLabel(part, language)).filter(Boolean))]
  const sides = language === 'filipino'
    ? { left: 'Kaliwang', right: 'Kanang', both: 'Magkabilang panig' }
    : { left: 'Left', right: 'Right', both: 'Both sides' }
  const sideLabel = sides[side] || ''
  if (!uniqueParts.length) return ''
  const body = uniqueParts.join(', ')
  if (side === 'both') return `${sideLabel}: ${body}`
  if (sideLabel) return `${sideLabel} ${body.charAt(0).toLowerCase()}${body.slice(1)}`
  return body
}

function filipinoSymptomLabel(value) {
  const normalized = value.toLowerCase()
  if (Object.hasOwn(FILIPINO_SYMPTOM_LABELS, normalized)) return FILIPINO_SYMPTOM_LABELS[normalized]
  // Flask can return body-prefixed labels; translate only exact known pairs.
  for (const [symptom, label] of Object.entries(FILIPINO_SYMPTOM_LABELS)) {
    if (!normalized.endsWith(` ${symptom}`)) continue
    const body = normalized.slice(0, -(symptom.length + 1))
    const canonicalBody = body === 'lower back' ? 'low back' : body
    if (Object.hasOwn(FILIPINO_BODY_PART_LABELS, canonicalBody)) {
      return `${label} sa ${FILIPINO_BODY_PART_LABELS[canonicalBody].toLowerCase()}`
    }
  }
  return value
}

export function createChatBookingDraft(state) {
  if (!state || typeof state !== 'object') return null
  const preference = ['english', 'filipino'].includes(state.preferred_language) ? state.preferred_language : state.language
  const language = preference === 'filipino' ? 'filipino' : 'english'

  const parts = Array.isArray(state.affected_body_parts)
    ? state.affected_body_parts.filter((part) => typeof part === 'string').slice(0, 6)
    : []
  const affectedArea = affectedAreaLabel(parts, state.side, language)
  const symptomItems = Array.isArray(state.symptoms)
    ? [...new Set(state.symptoms.map((item) => cleanText(item, 80)).filter(Boolean))].slice(0, 8)
    : []
  const displaySymptoms = symptomItems.map((item) => language === 'filipino'
    ? filipinoSymptomLabel(item)
    : item)
  const symptoms = displaySymptoms.join(', ')
  const description = cleanText(state.original_message || state.originalMessage, 1000)
  const categories = language === 'filipino' ? FILIPINO_CATEGORY_LABELS : CATEGORY_LABELS
  const category = Object.hasOwn(categories, state.care_category) ? categories[state.care_category] : ''

  if (!affectedArea && !symptoms && !description && !category) return null

  const leadingSymptom = displaySymptoms[0] || ''
  let concern = leadingSymptom || category || 'Orthopedic concern'
  if (affectedArea && leadingSymptom) {
    concern = language === 'english' && /^(pain|swelling|stiffness|numbness|weakness)$/i.test(leadingSymptom)
      ? `${affectedArea} ${leadingSymptom}` : `${affectedArea}: ${leadingSymptom}`
  } else if (affectedArea) {
    concern = language === 'filipino' ? `Concern sa ${affectedArea}` : `${affectedArea} concern`
  }

  return {
    version: 1,
    language,
    concern: cleanText(concern, 200),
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
  const copy = getChatBookingCopy(draft.language)
  const lines = []

  if (affectedArea) lines.push(`${copy.affectedArea}: ${affectedArea}`)
  if (symptoms) lines.push(`${copy.symptoms}: ${symptoms}`)
  if (severity) lines.push(`${copy.severity}: ${copy.severityOptions[severity]}`)
  if (duration) lines.push(`${copy.duration}: ${copy.durationOptions[duration]}`)
  if (description) lines.push(`${copy.patientDescription}: ${description}`)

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
