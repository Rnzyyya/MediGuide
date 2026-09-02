export const ORTHOPEDIC_CATEGORIES = {
  joint_pain: {
    label: 'Joint pain',
    labelFil: 'Concern sa kasukasuan',
    symptoms: ['joint pain', 'knee pain', 'hip pain', 'shoulder pain', 'elbow pain', 'wrist pain', 'ankle pain', 'heel pain', 'jaw joint', 'jaw click', 'arthritis'],
    selfCare: [
      'Rest the affected joint and avoid activities that increase pain.',
      'Use a cold compress for swelling or recent injury, 15 to 20 minutes at a time.',
      'Keep the joint supported and avoid forcing movement.',
      'Arrange an orthopedic consultation if pain persists, worsens, or limits daily activity.',
    ],
  },
  muscle_strain: {
    label: 'Muscle or soft-tissue concern',
    labelFil: 'Concern sa kalamnan o soft tissue',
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
    labelFil: 'Pamamaga o orthopedic injury',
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
    labelFil: 'Concern sa buto',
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
    labelFil: 'Concern sa likod o leeg',
    symptoms: ['back pain', 'lower back', 'neck pain', 'stiff neck', 'sciatica', 'posture', 'spine', 'slipped disc'],
    selfCare: [
      'Avoid heavy lifting and prolonged positions that trigger pain.',
      'Use gentle stretching only if it does not worsen symptoms.',
      'Maintain comfortable posture and take short movement breaks.',
      'Consult an orthopedic specialist if pain radiates, persists, or affects walking.',
    ],
  },
  nerve_concern: {
    label: 'Nerve-related orthopedic concern',
    labelFil: 'Nerve-related orthopedic concern',
    symptoms: [
      'numbness', 'tingling', 'pins and needles', 'grip weakness',
      'hand weakness', 'radiating pain',
    ],
    selfCare: [
      'Avoid repetitive movement that worsens numbness, tingling, or weakness.',
      'Support the affected area in a comfortable neutral position.',
      'Do not force movement or grip through increasing symptoms.',
      'Seek prompt care if weakness, numbness, or loss of function progresses.',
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
  'after fall',
  'odd angle',
  'changed shape',
  'pale limb',
  'cold limb',
  'bladder trouble',
  'bowel trouble',
  'saddle numbness',
  'nakalabas ang buto',
  'malakas ang pagdurugo',
  'tabingi',
]

const ORTHOPEDIC_URGENT_PATTERNS = [
  /\b(?:fever|chills)\b.{0,40}\b(?:hot|red|swollen|swelling)\b/,
  /\b(?:hot|red|swollen|swelling)\b.{0,40}\b(?:fever|chills)\b/,
  /\b(?:lagnat|giniginaw)\b.{0,40}\b(?:mainit|mapula|swelling)\b/,
  /\b(?:mainit|mapula|swelling)\b.{0,40}\b(?:lagnat|giniginaw)\b/,
  /\b(?:sudden|biglang)\b.{0,30}\b(?:weakness|nanghina|panghihina|numbness)\b/,
]

export const TAGALOG_ORTHOPEDIC_MAP = {
  'masakit ang tuhod': 'knee pain',
  'masakit ang balikat': 'shoulder pain',
  'masakit ang likod': 'back pain',
  'masakit ang leeg': 'neck pain',
  'masakit ang buto': 'bone pain',
  'masakit ang kasukasuan': 'joint pain',
  'masakit ang sakong': 'heel pain',
  'masakit ang panga': 'jaw joint pain',
  'pananakit ng kasukasuan': 'joint pain',
  'pananakit ng kalamnan': 'muscle pain',
  'namamaga': 'swelling',
  'napilay': 'sprain twisted ankle',
  'nangangalay': 'numbness tingling',
  'namamanhid': 'numbness',
  'manhid': 'numbness',
  'pinupulikat': 'muscle cramp',
  'pulikat': 'muscle cramp',
  'naninigas': 'stiffness',
  'mahina': 'weakness',
  'lumalala': 'getting worse',
  'masakit': 'pain',
  'hindi makatapak': 'cannot bear weight',
  'di makatapak': 'cannot bear weight',
  'hindi makatulog': 'cannot sleep',
  'di makatulog': 'cannot sleep',
  'hindi makalakad': 'cannot walk',
  'kamay': 'hand',
  'hawak': 'grip',
  'braso': 'arm',
  'binti': 'leg',
  'balikat': 'shoulder',
  'tuhod': 'knee',
  'paa': 'foot',
  'sakong': 'heel',
  'panga': 'jaw joint',
}

export function normalizeOrthopedicText(text) {
  let normalized = text.toLowerCase().trim()
  Object.entries(TAGALOG_ORTHOPEDIC_MAP).forEach(([phrase, replacement]) => {
    normalized = normalized.replaceAll(phrase, replacement)
  })
  normalized = normalized
    .replace(
      /\b(?:my\s+)?(knee|hip|shoulder|elbow|wrist|ankle|back|neck|arm|hand|finger|leg|foot|toe|heel|jaw(?:\s+joint)?)s?\s+(?:hurts?|aches?|is\s+sore)\b/g,
      '$1 pain',
    )
    .replace(
      /\b(?:painful|sore)\s+(knee|hip|shoulder|elbow|wrist|ankle|back|neck|arm|hand|finger|leg|foot|toe|heel|jaw(?:\s+joint)?)s?\b/g,
      '$1 pain',
    )
    .replace(/\b(?:hindi|di) (?:ako )?makalakad\b/g, 'cannot walk')
    .replace(/\b(?:hindi|di) (?:ko )?maigalaw\b/g, 'cannot move')
    .replace(/\b(?:matapos|pagkatapos) (?:maaksidente|madulas)\b/g, 'after accident')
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
    urgentFlags: ORTHOPEDIC_URGENT_PATTERNS
      .filter((pattern) => pattern.test(normalized))
      .map(() => 'same-day warning sign'),
  }
}

export function classifySeverity(message, selectedSeverity) {
  const normalized = normalizeOrthopedicText(`${message} ${selectedSeverity || ''}`)
  const scoreMatch = normalized.match(/\b(10|[0-9])\s*(?:\/|out of)\s*10\b/)
  if (scoreMatch) {
    const score = Number(scoreMatch[1])
    if (score >= 7) return 'severe'
    if (score >= 4) return 'moderate'
    return 'mild'
  }

  if (
    ['severe', 'unbearable', 'extreme', 'very painful', 'cannot walk', 'cannot move',
      'cannot bear weight', 'cannot sleep', 'deformed', 'grabe', 'sobra', 'sobrang sakit']
      .concat(['malubha', 'matindi'])
      .some((term) => normalized.includes(term))
  ) {
    return 'severe'
  }

  if (
    ['moderate', 'swelling', 'few days', 'worse', 'getting worse',
      'painful to move', 'medyo', 'katamtaman']
      .some((term) => normalized.includes(term))
  ) {
    return 'moderate'
  }

  if (
    ['mild', 'slight', 'a little', 'tolerable', 'banayad', 'kaunti', 'konti']
      .some((term) => normalized.includes(term))
  ) {
    return 'mild'
  }

  return null
}

export function classifyDuration(message) {
  const normalized = normalizeOrthopedicText(message)
  if (
    /\b(\d+\s*(weeks?|months?|years?)|weeks?|months?|years?|chronic|long time)\b/.test(normalized)
    || /(matagal|linggo|buwan|taon|paulit-ulit|paulit ulit)/.test(normalized)
  ) {
    return 'chronic'
  }
  if (
    /\b(\d+\s*days?|few days|couple days)\b/.test(normalized)
    || /(ilang araw|mga araw)/.test(normalized)
  ) {
    return 'days'
  }
  if (
    /\b(today|just now|hours?|yesterday)\b/.test(normalized)
    || /(ngayon|kanina|kahapon|oras)/.test(normalized)
  ) {
    return 'acute'
  }
  return null
}

export function getSeverityGuidance(severity, hasRedFlags = false) {
  if (hasRedFlags) {
    return {
      label: 'Severe',
      priority: 'Urgent',
      message: 'Your description includes warning signs that need immediate in-person medical evaluation.',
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
