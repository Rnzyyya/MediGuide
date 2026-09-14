import { affirmedText, orthopedicWarning } from './chatText.js'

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


const TAGALOG_BODY_PARTS = {
  'ibabang likod': { english: 'low back', label: 'Lower back', labelFil: 'Ibabang likod' },
  'daliri ng paa': { english: 'toe', label: 'Toe', labelFil: 'Daliri ng paa' },
  'bukong-bukong': { english: 'ankle', label: 'Ankle', labelFil: 'Bukong-bukong' },
  'bukong bukong': { english: 'ankle', label: 'Ankle', labelFil: 'Bukong-bukong' },
  'kasukasuan': { english: 'joint', label: 'Joint', labelFil: 'Kasukasuan' },
  'kasu-kasuan': { english: 'joint', label: 'Joint', labelFil: 'Kasukasuan' },
  'kalamnan': { english: 'muscle', label: 'Muscle', labelFil: 'Kalamnan' },
  'balikat': { english: 'shoulder', label: 'Shoulder', labelFil: 'Balikat' },
  'balakang': { english: 'hip', label: 'Hip', labelFil: 'Balakang' },
  'tuhod': { english: 'knee', label: 'Knee', labelFil: 'Tuhod' },
  'likod': { english: 'back', label: 'Back', labelFil: 'Likod' },
  'leeg': { english: 'neck', label: 'Neck', labelFil: 'Leeg' },
  'braso': { english: 'arm', label: 'Arm', labelFil: 'Braso' },
  'siko': { english: 'elbow', label: 'Elbow', labelFil: 'Siko' },
  'pulso': { english: 'wrist', label: 'Wrist', labelFil: 'Pulso' },
  'kamay': { english: 'hand', label: 'Hand', labelFil: 'Kamay' },
  'daliri': { english: 'finger', label: 'Finger', labelFil: 'Daliri' },
  'hita': { english: 'leg', label: 'Thigh', labelFil: 'Hita' },
  'binti': { english: 'leg', label: 'Leg', labelFil: 'Binti' },
  'paa': { english: 'foot', label: 'Foot', labelFil: 'Paa' },
  'sakong': { english: 'heel', label: 'Heel', labelFil: 'Sakong' },
  'panga': { english: 'jaw joint', label: 'Jaw joint', labelFil: 'Panga' },
  'tadyang': { english: 'rib', label: 'Rib', labelFil: 'Tadyang' },
  'buto': { english: 'bone', label: 'Bone', labelFil: 'Buto' },
}

const ENGLISH_BODY_LABELS = [
  ['low back', 'Lower back'], ['jaw joint', 'Jaw joint'], ['shoulder', 'Shoulder'],
  ['finger', 'Finger'], ['elbow', 'Elbow'], ['wrist', 'Wrist'], ['ankle', 'Ankle'],
  ['knee', 'Knee'], ['back', 'Back'], ['neck', 'Neck'], ['hand', 'Hand'],
  ['hip', 'Hip'], ['leg', 'Leg'], ['foot', 'Foot'], ['toe', 'Toe'],
  ['heel', 'Heel'], ['arm', 'Arm'], ['joint', 'Joint'], ['muscle', 'Muscle'],
  ['rib', 'Rib'], ['bone', 'Bone'],
]

function escapePattern(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const NON_ANATOMICAL_BODY_PATTERNS = {
  back: [
    /\b(?:send|give|put|take|bring|call|get|come|go|write|reply|print|look|move|switch|turn|navigate|return)(?:\s+\w+){0,4}\s+back\b/,
    /\bback\s+(?:to|again|later|home|there|here|online|button|page|menu)\b/,
    /\b(?:welcome|be|been|coming|going)\s+back\b/,
  ],
  hand: [
    /\bon\s+the\s+other\s+hand\b/,
    /\b(?:first|second|third|other|one)\s+hand\b/,
    /\bat\s+hand\b/,
    /\bhand\s+(?:me|over|in|out|back)\b/,
  ],
  joint: [/\bjoint\s+(?:account|venture|effort|project|statement|ownership)\b/],
  arm: [
    /\b(?:business|company|research|service)\s+arm\b/,
    /\barm\s+of\s+(?:the|a|an)\s+(?:business|company|chair|sofa|organization)\b/,
  ],
  bone: [/\bbone\s+to\s+pick\b/],
}

function isNonAnatomicalBodyUsage(body, normalized) {
  if (body === 'back') {
    const anatomicalBack = /^(?:(?:my|left|right|upper|lower|low|middle|mid|sa|ang|yung|aking)\s+)*back(?:\s+ko)?$/.test(normalized)
      || /\b(?:my|left|right|upper|lower|low|middle|mid|sa|ang|yung|aking)\s+back\b/.test(normalized)
      || /\bback(?:\s+ko)?\s+(?:pain|hurt|hurts|ache|aching|sore|stiff|stiffness|swelling|numbness|tingling|injury|injured|strain|spasm)\b/.test(normalized)
      || /\b(?:pain|hurt|hurts|ache|aching|sore|stiffness|swelling|numbness|tingling|injury)\s+(?:in|on|around|near|at)\s+(?:my\s+)?back\b/.test(normalized)
    if (anatomicalBack) return false
  }
  return (NON_ANATOMICAL_BODY_PATTERNS[body] || []).some((pattern) => pattern.test(normalized))
}

export const TAGALOG_ORTHOPEDIC_MAP = {
  'masakit ang tuhod': 'knee pain',
  'masakit ang balikat': 'shoulder pain',
  'masakit ang likod': 'back pain',
  'masakit ang leeg': 'neck pain',
  'masakit ang buto': 'bone pain',
  'sakit ng buto': 'bone pain',
  'masakit ang kalamnan': 'muscle pain',
  'masakit ang kasukasuan': 'joint pain',
  'masakit ang sakong': 'heel pain',
  'masakit ang panga': 'jaw joint pain',
  'pananakit ng kasukasuan': 'joint pain',
  'pananakit ng kalamnan': 'muscle pain',
  'namamaga': 'swelling',
  'napilay': 'sprain twisted ankle',
  'nangangalay': 'numbness tingling',
  'parang kinukuryente': 'tingling',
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
  'nadulas': 'fall injury',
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
  let normalized = affirmedText(text).trim()

  Object.entries(TAGALOG_ORTHOPEDIC_MAP)
    .sort(([left], [right]) => right.length - left.length)
    .forEach(([phrase, replacement]) => {
      normalized = normalized.replaceAll(phrase, replacement)
    })

  Object.entries(TAGALOG_BODY_PARTS)
    .sort(([left], [right]) => right.length - left.length)
    .forEach(([tagalog, body]) => {
      const part = escapePattern(tagalog)
      normalized = normalized
        .replace(
          new RegExp(`\\b(?:masakit|sumasakit)\\s+(?:(?:ang|yung|aking|ang aking|yung aking)\\s+)?${part}(?:\\s+ko)?\\b`, 'g'),
          `${body.english} pain`,
        )
        .replace(
          new RegExp(`\\b${part}(?:\\s+ko)?\\s+(?:ay\\s+)?(?:masakit|sumasakit)\\b`, 'g'),
          `${body.english} pain`,
        )
        .replace(new RegExp(`\\b${part}\\b`, 'g'), body.english)
    })

  normalized = normalized
    .replace(/\b(knees|wrists|shoulders|ankles|elbows|fingers|hands|legs|arms|hips|toes|ribs|bones|muscles)\b/g, (word) => word.slice(0, -1))
    .replace(/\bfeet\b/g, 'foot')
    .replace(/\blower back\b/g, 'low back')
    .replace(/\bnumb\b/g, 'numbness')
    .replace(/\bweak\b/g, 'weakness')
    .replace(/\bswollen\b/g, 'swelling')
    .replace(/\bstiff\b/g, 'stiffness')
    .replace(
      /\b(?:my\s+)?(knee|hip|shoulder|elbow|wrist|ankle|back|neck|arm|hand|finger|leg|foot|toe|heel|rib|bone|muscle|jaw(?:\s+joint)?)s?\s+(?:hurts?|aches?|is\s+sore)\b/g,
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
  const warning = orthopedicWarning(text, normalized)
  const affectedParts = ENGLISH_BODY_LABELS
    .slice()
    .sort(([left], [right]) => right.length - left.length)
    .filter(([term]) => new RegExp(`\\b${escapePattern(term)}\\b`).test(normalized)
      && !isNonAnatomicalBodyUsage(term, normalized))
    .reduce((parts, [term, label]) => {
      if (parts.some((part) => part.key.includes(term))) return parts
      const tagalog = Object.values(TAGALOG_BODY_PARTS)
        .find((part) => part.english === term)
      parts.push({ key: term, label, labelFil: tagalog?.labelFil || label })
      return parts
    }, [])
  const matches = Object.entries(ORTHOPEDIC_CATEGORIES)
    .map(([key, category]) => {
      const matchedTerms = category.symptoms.filter((term) => normalized.includes(term))
      return { key, ...category, matchedTerms, score: matchedTerms.length }
    })
    .filter((category) => category.score > 0)
    .sort((a, b) => b.score - a.score)

  let primary = matches[0] || null
  if (affectedParts.length && /\b(pain|hurts?|aches?|aching|sore|swelling|stiffness|numbness|tingling|weakness|injur(?:y|ed)|sprain(?:ed)?|strain(?:ed)?|twist(?:ed)?|fall|fell|accident|hit|fracture|broken|cramp|spasm)\b/.test(normalized)) {
    const bodyKeys = new Set(affectedParts.map((part) => part.key))
    const key = /\b(injur(?:y|ed)|sprain(?:ed)?|strain(?:ed)?|twist(?:ed)?|fall|fell|accident|hit|fracture|broken|bruise)\b/.test(normalized) ? 'swelling_injury'
      : /\b(numbness|tingling|radiating|nerve)\b/.test(normalized) ? 'nerve_concern'
        : ([...bodyKeys].some((body) => ['back', 'low back', 'neck'].includes(body)) || /\bspine\b/.test(normalized)) ? 'back_neck'
          : [...bodyKeys].some((body) => ['bone', 'rib'].includes(body)) ? 'bone_concern'
            : (bodyKeys.has('muscle') || /\b(cramp|spasm)\b/.test(normalized)) ? 'muscle_strain' : 'joint_pain'
    primary = {
      key,
      ...ORTHOPEDIC_CATEGORIES[key],
      matchedTerms: normalized.match(/\b(pain|aches?|aching|sore|swelling|stiffness|numbness|tingling|weakness|injur(?:y|ed)|sprain(?:ed)?|strain(?:ed)?|twist(?:ed)?|fall|fell|accident|hit|fracture|broken|cramp|spasm)\b/g) || [],
    }
  }
  return {
    normalized,
    affectedParts,
    primary,
    matches,
    warning,
    redFlags: ['EMERGENCY', 'MENTAL_HEALTH_CRISIS'].includes(warning) ? ['Emergency warning sign'] : [],
    urgentFlags: warning === 'URGENT' ? ['Same-day warning sign'] : [],
  }
}

export function classifySeverity(message, selectedSeverity) {
  const normalized = normalizeOrthopedicText(`${message} ${selectedSeverity || ''}`)
  const candidates = []
  const scoreLabel = (score) => {
    if (score >= 7) return 'severe'
    if (score >= 4) return 'moderate'
    return 'mild'
  }
  for (const match of normalized.matchAll(/\b(10|[0-9])\s*(?:\/|out of)\s*10\b/g)) {
    candidates.push([match.index, scoreLabel(Number(match[1]))])
  }
  const phrases = {
    severe: ['severe', 'unbearable', 'extreme', 'very painful', 'cannot walk', 'cannot move', 'cannot bear weight', 'cannot sleep', 'deformed', 'grabe', 'sobra', 'sobrang sakit', 'malubha', 'matindi'],
    moderate: ['moderate', 'worse', 'getting worse', 'painful to move', 'medyo', 'katamtaman', 'sakto lang'],
    mild: ['mild', 'slight', 'a little', 'tolerable', 'banayad', 'kaunti', 'konti', 'hindi masyado', 'kaya pa naman'],
  }
  for (const [label, terms] of Object.entries(phrases)) {
    for (const term of terms) {
      let index = normalized.indexOf(term)
      while (index !== -1) {
        candidates.push([index, label])
        index = normalized.indexOf(term, index + term.length)
      }
    }
  }
  return candidates.sort((left, right) => right[0] - left[0])[0]?.[1] || null
}

export function classifyDuration(message) {
  const normalized = normalizeOrthopedicText(message)
  const patterns = {
    chronic: /\b(?:\d+\s*)?(?:weeks?|months?|years?)\b|\b(?:chronic|long time|matagal|linggo|buwan|taon|paulit ulit|paulit-ulit)\b/g,
    days: /\b(?:\d+\s*days?|few days|couple days|ilang araw|mga araw|araw)\b/g,
    acute: /\b(?:today|yesterday|just now|hours?|kanina(?:ng)?|ngayon(?:g)?|kahapon|oras)\b/g,
  }
  const candidates = []
  for (const [label, pattern] of Object.entries(patterns)) {
    for (const match of normalized.matchAll(pattern)) candidates.push([match.index, label])
  }
  return candidates.sort((left, right) => right[0] - left[0])[0]?.[1] || null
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
