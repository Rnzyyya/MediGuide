import { affirmedText, assessmentText, orthopedicWarning } from './chatText.js'
import priorityCopy from '../../backend/data/chat_priority_copy.json' with { type: 'json' }
import { ANATOMY_PARTS, ANATOMY_PATTERN, anatomyParents, normalizeAnatomy, removeDeniedAnatomy } from './chatAnatomy.js'
import { regionCare } from './chatRegionCare.js'

export const ORTHOPEDIC_CATEGORIES = {
  joint_pain: {
    label: 'Joint pain',
    labelFil: 'Concern sa kasukasuan',
    symptoms: ['joint pain', 'knee pain', 'hip pain', 'shoulder pain', 'elbow pain', 'wrist pain', 'ankle pain', 'heel pain', 'jaw joint', 'jaw click', 'arthritis'],
    selfCare: [
      'Rest the affected joint and avoid repetitive or high-impact activity.',
      'Use cold compresses for swelling or warmth for stiffness, whichever feels better.',
      'Keep movement gentle and do not force painful range of motion.',
      'Consult the orthopedic clinic if pain limits daily activity or keeps recurring.',
    ],
  },
  muscle_strain: {
    label: 'Muscle or soft-tissue concern',
    labelFil: 'Concern sa kalamnan o soft tissue',
    symptoms: ['muscle pain', 'strain', 'pulled muscle', 'cramp', 'stiffness', 'spasm', 'overuse', 'sore muscle'],
    selfCare: [
      'Pause strenuous activity and repetitive movement that increases the muscle pain or cramping.',
      'Keep the area moving gently within a comfortable range rather than forcing a stretch.',
      'Use a wrapped cold pack for a recent strain or gentle warmth for stiffness or spasm, if sensation is normal.',
      'Arrange an assessment if weakness, marked bruising, swelling, or loss of normal movement develops.',
    ],
  },
  swelling_injury: {
    label: 'Swelling or injury',
    labelFil: 'Pamamaga o orthopedic injury',
    symptoms: ['swelling', 'sprain', 'twisted', 'fall', 'injury', 'bruise', 'tender', 'inflamed', 'sports injury'],
    selfCare: [
      'Rest and protect the injured area for the first 24 to 48 hours.',
      'Apply a cold compress for 15 to 20 minutes at a time.',
      'Elevate the area and avoid activities that increase pain.',
      'Schedule a clinic visit if swelling, weakness, or difficulty walking persists.',
    ],
  },
  bone_concern: {
    label: 'Bone discomfort',
    labelFil: 'Concern sa buto',
    symptoms: ['bone pain', 'fracture', 'broken bone', 'deformity', 'crack', 'cannot move', 'cannot walk', 'sharp pain'],
    selfCare: [
      'Keep the injured area still and avoid putting weight on it.',
      'Do not massage or attempt to realign a possible fracture.',
      'Use a splint or support only if it can be done safely.',
      'Seek urgent orthopedic care for deformity, severe pain, or loss of movement.',
    ],
  },
  back_neck: {
    label: 'Back or neck pain',
    labelFil: 'Concern sa likod o leeg',
    symptoms: ['back pain', 'lower back', 'neck pain', 'stiff neck', 'sciatica', 'posture', 'spine', 'slipped disc'],
    selfCare: [
      'Stay gently active and continue usual daily activities as able; avoid prolonged bed rest.',
      'Change position regularly and avoid heavy lifting or twisting that clearly worsens pain.',
      'Use a wrapped cold pack for recent pain or swelling, or gentle warmth for stiffness or spasm if sensation is normal.',
      'Seek care quickly if pain radiates, numbness appears, or walking becomes difficult.',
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
      'Avoid repetitive movements that trigger pain, tingling, or weakness.',
      'Support the affected limb in a comfortable neutral position.',
      'Monitor numbness, weakness, or spreading pain closely.',
      'Seek orthopedic evaluation if symptoms affect grip, walking, or daily function.',
    ],
  },
}

const FILIPINO_SELF_CARE = {
  joint_pain: [
    'Ipahinga ang apektadong kasukasuan at iwasan ang paulit-ulit o mabigat na aktibidad.',
    'Gumamit ng cold compress sa pamamaga o warm compress sa paninigas kung mas komportable.',
    'Dahan-dahan lamang ang galaw at huwag pilitin kung masakit.',
    'Kumonsulta sa orthopedic clinic kung naaapektuhan ang araw-araw na gawain o paulit-ulit ang sakit.',
  ],
  muscle_strain: [
    'Itigil muna ang mabigat o paulit-ulit na aktibidad na nagpapalala ng pananakit o pulikat.',
    'Igalaw nang dahan-dahan ang bahagi hanggang komportable at huwag pilitin ang pag-unat.',
    'Gumamit ng nakabalot na cold pack sa bagong strain o banayad na init sa paninigas o spasm kung normal ang pakiramdam ng balat.',
    'Magpasuri kung magkaroon ng panghihina, malaking pasa, pamamaga, o pagkawala ng normal na galaw.',
  ],
  swelling_injury: [
    'Ipahinga at protektahan ang napinsalang bahagi sa unang 24 hanggang 48 oras.',
    'Maglagay ng cold compress nang 15 hanggang 20 minuto bawat beses.',
    'Itaas ang bahagi kung maaari at iwasan ang galaw na nagpapalala ng sakit.',
    'Magpa-schedule sa clinic kung tuloy-tuloy ang pamamaga, panghihina, o hirap maglakad.',
  ],
  bone_concern: [
    'Panatilihing hindi gumagalaw ang apektadong bahagi at iwasang apakan o bigatan ito.',
    'Huwag imasahe o subukang ituwid ang posibleng bali.',
    'Gumamit lamang ng suporta kung ligtas itong gawin.',
    'Magpatingin agad kung may deformity, matinding sakit, o hindi maigalaw ang bahagi.',
  ],
  back_neck: [
    'Manatiling banayad na aktibo at ipagpatuloy ang karaniwang gawain ayon sa kaya; iwasang manatili sa kama nang matagal.',
    'Magpalit ng posisyon nang regular at iwasan ang pagbubuhat o pagpilipit na malinaw na nagpapalala ng sakit.',
    'Gumamit ng nakabalot na cold pack sa bagong sakit o pamamaga, o banayad na init sa paninigas o spasm kung normal ang pakiramdam ng balat.',
    'Magpatingin agad kung kumakalat ang sakit, may pamamanhid, o nahihirapang maglakad.',
  ],
  nerve_concern: [
    'Iwasan ang paulit-ulit na galaw na nagpapasakit, nagpapamanhid, o nagpapahina.',
    'Suportahan ang apektadong bahagi sa komportableng posisyon.',
    'Bantayan ang pamamanhid, panghihina, o sakit na kumakalat.',
    'Magpatingin kung naapektuhan ang paghawak, paglakad, o araw-araw na gawain.',
  ],
}

export function getAssessmentSelfCare(categoryKey, bodyParts = [], normalized = '', language = 'english') {
  const conservative = regionCare(categoryKey, bodyParts, language)
  if (conservative) return conservative
  const bodySet = new Set(anatomyParents(bodyParts))
  if (categoryKey === 'bone_concern' && !/\b(fracture|broken|deformity|crack|accident|fall|fell|hit|injury|injured)\b/.test(normalized)) {
    const guidance = {
      english: [
        'Reduce impact or loading that clearly increases the localized bone discomfort.',
        'Protect the area from further knocks and keep nearby joints moving gently if comfortable.',
        'Do not force movement or massage an area that is sharply painful or newly tender.',
        'Arrange an in-person assessment if the pain is persistent, worsening, or affecting normal movement or weight bearing.',
      ],
      filipino: [
        'Bawasan ang impact o bigat na malinaw na nagpapalala ng pananakit ng buto.',
        'Protektahan ang bahagi mula sa dagdag na tama at igalaw nang dahan-dahan ang kalapit na kasukasuan kung komportable.',
        'Huwag pilitin ang galaw o imasahe ang bahaging matalim ang sakit o bagong maselan.',
        'Magpasuri nang personal kung nagpapatuloy, lumalala, o nakaaapekto sa normal na galaw o pagtapak ang sakit.',
      ],
    }
    return guidance[language] || guidance.english
  }
  if (categoryKey === 'joint_pain') {
    let guidance
    if (/\bswelling\b/.test(normalized)) {
      guidance = {
        english: [
          'Reduce load on the swollen joint and avoid activity that clearly increases pain.',
          'Apply a wrapped cold pack for up to 15 minutes at a time; do not place ice directly on the skin.',
          'Keep the joint moving gently within a comfortable range and elevate the limb when practical.',
          'Seek prompt care if the joint is hot or red, fever is present, or swelling or pain is rapidly worsening.',
        ],
        filipino: [
          'Bawasan ang bigat sa namamagang kasukasuan at iwasan ang aktibidad na malinaw na nagpapalala ng sakit.',
          'Maglagay ng nakabalot na cold pack nang hanggang 15 minuto bawat beses; huwag direktang ilagay ang yelo sa balat.',
          'Igalaw nang dahan-dahan hanggang komportable at itaas ang apektadong braso o binti kung maaari.',
          'Magpatingin agad kung mainit o mapula ang kasukasuan, may lagnat, o mabilis lumalala ang pamamaga o sakit.',
        ],
      }
    } else if (/\bstiffness\b/.test(normalized)) {
      guidance = {
        english: [
          'Use short, gentle movements through a comfortable range to reduce stiffness.',
          'Gentle warmth for up to 15 minutes may help if the joint is not swollen and skin sensation is normal.',
          'Pace repetitive or high-impact activity and stop if pain clearly increases.',
          'Arrange an assessment if stiffness persists, movement becomes limited, or swelling develops.',
        ],
        filipino: [
          'Gumamit ng maiikli at banayad na galaw hanggang komportable para mabawasan ang paninigas.',
          'Maaaring makatulong ang banayad na init nang hanggang 15 minuto kung hindi namamaga at normal ang pakiramdam ng balat.',
          'Bawasan ang paulit-ulit o mabigat na aktibidad at huminto kung malinaw na lumalala ang sakit.',
          'Magpasuri kung nagpapatuloy ang paninigas, nalilimitahan ang galaw, o nagkakaroon ng pamamaga.',
        ],
      }
    } else if ([...bodySet].some((body) => ['hip', 'knee', 'ankle', 'foot', 'toe', 'heel'].includes(body))) {
      guidance = {
        english: [
          'Reduce running, jumping, long walks, and other weight-bearing activity that increases the pain.',
          'Use a wrapped cold pack for up to 15 minutes if the pain is recent; gentle warmth may help stiffness without swelling.',
          'Keep the joint moving gently within a comfortable range and do not force painful movement.',
          'Arrange an assessment if walking or bearing weight is difficult, or if symptoms persist or worsen.',
        ],
        filipino: [
          'Bawasan ang pagtakbo, pagtalon, mahabang paglakad, at ibang aktibidad na may bigat kung nagpapalala ng sakit.',
          'Gumamit ng nakabalot na cold pack nang hanggang 15 minuto kung bago ang sakit; maaaring makatulong ang banayad na init sa paninigas na walang pamamaga.',
          'Igalaw nang dahan-dahan ang kasukasuan hanggang komportable at huwag pilitin ang masakit na galaw.',
          'Magpasuri kung mahirap maglakad o tumapak, o kung nagpapatuloy o lumalala ang sintomas.',
        ],
      }
    } else if ([...bodySet].some((body) => ['shoulder', 'elbow', 'wrist', 'hand', 'finger', 'arm'].includes(body))) {
      guidance = {
        english: [
          'Pause lifting, pushing, strong gripping, and repetitive arm or hand activity that increases the pain.',
          'Use a wrapped cold pack for up to 15 minutes if the pain is recent; gentle warmth may help stiffness without swelling.',
          'Support the area comfortably and use only gentle movement within a pain-limited range.',
          'Arrange an assessment if grip weakens, numbness appears, movement is lost, or symptoms persist or worsen.',
        ],
        filipino: [
          'Itigil muna ang pagbubuhat, pagtulak, mahigpit na paghawak, at paulit-ulit na galaw na nagpapalala ng sakit.',
          'Gumamit ng nakabalot na cold pack nang hanggang 15 minuto kung bago ang sakit; maaaring makatulong ang banayad na init sa paninigas na walang pamamaga.',
          'Suportahan nang komportable ang bahagi at gumamit lamang ng banayad na galaw hanggang kaya.',
          'Magpasuri kung humihina ang hawak, may pamamanhid, nawawala ang galaw, o nagpapatuloy o lumalala ang sintomas.',
        ],
      }
    }
    if (guidance) return guidance[language] || guidance.english
  }
  if (language === 'filipino' && FILIPINO_SELF_CARE[categoryKey]) return FILIPINO_SELF_CARE[categoryKey]
  return ORTHOPEDIC_CATEGORIES[categoryKey]?.selfCare || ORTHOPEDIC_CATEGORIES.joint_pain.selfCare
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
  'hita': { english: 'thigh', label: 'Thigh', labelFil: 'Hita' },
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
  ['hip', 'Hip'], ['thigh', 'Thigh'], ['leg', 'Leg'], ['foot', 'Foot'], ['toe', 'Toe'],
  ['heel', 'Heel'], ['arm', 'Arm'], ['joint', 'Joint'], ['muscle', 'Muscle'],
  ['rib', 'Rib'], ['bone', 'Bone'],
]
const LEGACY_BODY_KEYS = new Set(ENGLISH_BODY_LABELS.map(([key]) => key))
for (const part of ANATOMY_PARTS) {
  if (!ENGLISH_BODY_LABELS.some(([key]) => key === part.key)) ENGLISH_BODY_LABELS.push([part.key, part.label])
}

function escapePattern(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const NON_ANATOMICAL_BODY_PATTERNS = {
  sole: [/\bsole[\s-]+(?:purpose|reason|owner|responsibility|provider|source)\b/],
  thumb: [/\bthumb[\s-]+(?:drive|drives|nail[\s-]+drive)\b/],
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
  'pamamaga': 'swelling',
  'napilay': 'sprain or strain',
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
  let normalized = removeDeniedAnatomy(normalizeAnatomy(affirmedText(text))).trim()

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
    // Assessment-only noun-first denials; warning checks still receive the raw text.
    .replace(new RegExp(`\\b(${ANATOMY_PATTERN})(?:\\s+ko)?\\s+(?:does\\s+not|doesn't)\\s+(?:hurts?|aches?)\\b`, 'g'), '$1')
    .replace(/\b(?:no|without|denies|walang)\s+(?:thigh|leg)s?\s+(?:pain|swelling|stiffness|numbness|tingling|weakness)\b/g, ' ')
    .replace(/\b(?:hurting|painful|sakit)\b/g, 'pain')
    .replace(/\b(knees|wrists|shoulders|ankles|elbows|fingers|hands|thighs|legs|arms|hips|toes|ribs|bones|muscles)\b/g, (word) => word.slice(0, -1))
    .replace(/\bfeet\b/g, 'foot')
    .replace(/\blower back\b/g, 'low back')
    .replace(/\bnumb\b/g, 'numbness')
    .replace(/\bweak\b/g, 'weakness')
    .replace(/\bswollen\b/g, 'swelling')
    .replace(/\bstiff\b/g, 'stiffness')
    .replace(
      new RegExp(`\\b(?:my\\s+)?(${ANATOMY_PATTERN})(?:\\s+ko)?\\s+(?:hurts?|aches?|is\\s+sore)\\b`, 'g'),
      '$1 pain',
    )
    .replace(
      new RegExp(`\\b(?:painful|sore)\\s+(${ANATOMY_PATTERN})\\b`, 'g'),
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
      parts.push({ key: term, label, labelFil: term === 'leg' ? 'Binti' : tagalog?.labelFil || ANATOMY_PARTS.find(part => part.key === term)?.filipino || label })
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
    const bodyKeys = new Set(anatomyParents(affectedParts.map((part) => part.key)))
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
  if (primary?.key === 'joint_pain' && (affectedParts.some(part => !LEGACY_BODY_KEYS.has(part.key))
    || regionCare(primary.key, affectedParts.map(part => part.key), 'english'))) {
    primary = { ...primary, label: 'Orthopedic concern' }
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
  const normalized = normalizeOrthopedicText(assessmentText(`${message} ${selectedSeverity || ''}`))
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
  const normalized = normalizeOrthopedicText(assessmentText(message))
  const patterns = {
    chronic: /\b(?:\d+\s*)?(?:weeks?|months?|years?)\b|\b(?:chronic|long time|matagal|linggo|buwan|taon|paulit ulit|paulit-ulit)\b/g,
    days: /\b(?:\d+\s*days?|(?:a|one|two|three|four|five|six|seven|eight|nine|ten|several)\s+days?|few days|couple days|ilang araw|mga araw|araw)\b/g,
    acute: /\b(?:today|yesterday|just now|this morning|hours?|kanina(?:ng)?|ngayon(?:g)?|kahapon|oras)\b/g,
  }
  const candidates = []
  for (const [label, pattern] of Object.entries(patterns)) {
    for (const match of normalized.matchAll(pattern)) candidates.push([match.index, label])
  }
  return candidates.sort((left, right) => right[0] - left[0])[0]?.[1] || null
}

export function getSeverityGuidance(severity, hasRedFlags = false, language = 'english') {
  const level = hasRedFlags ? 'emergency' : (['moderate', 'severe'].includes(severity) ? severity : 'mild')
  const translations = priorityCopy.fallback[level]
  return { ...(translations[language] || translations.english) }
}
