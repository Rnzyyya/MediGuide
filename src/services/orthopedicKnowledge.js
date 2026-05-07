export const ORTHOPEDIC_CATEGORIES = {
  joint_pain: {
    label: 'Joint pain',
    symptoms: ['joint pain', 'knee pain', 'hip pain', 'shoulder pain', 'elbow pain', 'wrist pain', 'ankle pain', 'arthritis'],
    selfCare: [
      'Rest the affected joint and avoid activities that increase pain.',
      'Use a cold compress for swelling or recent injury, 15 to 20 minutes at a time.',
      'Keep the joint supported and avoid forcing movement.',
      'Arrange an orthopedic consultation if pain persists, worsens, or limits daily activity.',
    ],
  },
  muscle_strain: {
    label: 'Muscle strain',
    symptoms: ['muscle pain', 'strain', 'pulled muscle', 'cramp', 'stiffness', 'spasm', 'overuse', 'sore muscle'],
    selfCare: [
      'Rest from strenuous activity for the first 24 to 48 hours.',
      'Apply cold compresses early, then gentle heat later if stiffness remains.',
      'Do gentle movement only within a comfortable range.',
      'Seek care if weakness, bruising, or pain with movement is significant.',
    ],
  },
  swelling_injury: {
    label: 'Swelling or injury',
    symptoms: ['swelling', 'sprain', 'twisted', 'fall', 'injury', 'bruise', 'tender', 'inflamed', 'sports injury'],
    selfCare: [
      'Rest, protect the area, and avoid putting full weight on it if painful.',
      'Apply cold compresses and elevate the injured part when possible.',
      'Use gentle compression if available and comfortable.',
      'Visit the clinic promptly if swelling increases or walking/using the limb is difficult.',
    ],
  },
  bone_concern: {
    label: 'Bone discomfort',
    symptoms: ['bone pain', 'fracture', 'broken bone', 'deformity', 'crack', 'cannot move', 'cannot walk', 'sharp pain'],
    selfCare: [
      'Keep the injured area still and avoid attempting to realign it.',
      'Use a splint or support only if it can be done safely.',
      'Seek urgent medical evaluation for possible fracture or deformity.',
      'Do not massage a suspected fracture or serious injury.',
    ],
  },
  back_neck: {
    label: 'Back or neck pain',
    symptoms: ['back pain', 'lower back', 'neck pain', 'stiff neck', 'sciatica', 'posture', 'spine', 'slipped disc'],
    selfCare: [
      'Avoid heavy lifting and prolonged positions that trigger pain.',
      'Use gentle stretching only if it does not worsen symptoms.',
      'Maintain comfortable posture and take short movement breaks.',
      'Consult an orthopedic specialist if pain radiates, persists, or affects walking.',
    ],
  },
}

export const ORTHOPEDIC_RED_FLAGS = [
  'bone sticking out',
  'open fracture',
  'cannot feel',
  'numb after injury',
  'limb is blue',
  'severe bleeding',
  'cannot move',
  'cannot walk',
  'deformed',
  'deformity',
  'loss of bladder',
  'loss of bowel',
  'after accident',
  'car accident',
]

export const TAGALOG_ORTHOPEDIC_MAP = {
  'masakit ang tuhod': 'knee pain',
  'masakit ang balikat': 'shoulder pain',
  'masakit ang likod': 'back pain',
  'masakit ang leeg': 'neck pain',
  'masakit ang buto': 'bone pain',
  'masakit ang kasukasuan': 'joint pain',
  'pananakit ng kasukasuan': 'joint pain',
  'pananakit ng kalamnan': 'muscle pain',
  'namamaga': 'swelling',
  'napilay': 'sprain twisted ankle',
  'nangangalay': 'numbness tingling',
  'hindi makalakad': 'cannot walk',
}

export function normalizeOrthopedicText(text) {
  let normalized = text.toLowerCase().trim()
  Object.entries(TAGALOG_ORTHOPEDIC_MAP).forEach(([phrase, replacement]) => {
    normalized = normalized.replaceAll(phrase, replacement)
  })
  return normalized
}

export function analyzeOrthopedicSymptoms(text) {
  const normalized = normalizeOrthopedicText(text)
  const matches = Object.entries(ORTHOPEDIC_CATEGORIES)
    .map(([key, category]) => {
      const matchedTerms = category.symptoms.filter((term) => normalized.includes(term))
      return { key, ...category, matchedTerms, score: matchedTerms.length }
    })
    .filter((category) => category.score > 0)
    .sort((a, b) => b.score - a.score)

  return {
    normalized,
    primary: matches[0] || null,
    matches,
    redFlags: ORTHOPEDIC_RED_FLAGS.filter((term) => normalized.includes(term)),
  }
}

export function classifySeverity(message, selectedSeverity) {
  const normalized = normalizeOrthopedicText(`${message} ${selectedSeverity || ''}`)

  if (
    ['severe', 'unbearable', 'extreme', 'very painful', 'cannot walk', 'cannot move', 'deformed', 'grabe', 'sobra']
      .some((term) => normalized.includes(term))
  ) {
    return 'severe'
  }

  if (
    ['moderate', 'swelling', 'few days', 'worse', 'painful to move', 'medyo', 'katamtaman']
      .some((term) => normalized.includes(term))
  ) {
    return 'moderate'
  }

  return 'mild'
}

export function getSeverityGuidance(severity, hasRedFlags = false) {
  if (hasRedFlags) {
    return {
      label: 'Severe',
      priority: 'Urgent',
      message: 'Your description includes warning signs that need urgent in-person medical evaluation.',
    }
  }

  if (severity === 'severe') {
    return {
      label: 'Severe',
      priority: 'High priority',
      message: 'Please seek orthopedic care as soon as possible, especially if movement or walking is limited.',
    }
  }

  if (severity === 'moderate') {
    return {
      label: 'Moderate',
      priority: 'Clinic visit advised',
      message: 'Schedule a clinic visit if symptoms continue, swelling is present, or normal activity is affected.',
    }
  }

  return {
    label: 'Mild',
    priority: 'Monitor',
    message: 'Monitor symptoms and use basic self-care. Consult the clinic if symptoms persist or worsen.',
  }
}
