import config from '../config'
import {
  analyzeOrthopedicSymptoms,
  classifyDuration,
  classifySeverity,
  getSeverityGuidance,
} from './orthopedicKnowledge'

const CHAT_API_TIMEOUT_MS = 6000
const BACKEND_RETRY_DELAY_MS = 5000
let backendUnavailableUntil = 0

const NAVIGATION_PHRASES = [
  'go to clinic', 'open clinic', 'show clinic', 'clinic info',
  'doctor schedule', 'doctor availability', 'directions',
  'navigate', 'map', 'location', 'where is the clinic',
]

const APPOINTMENT_PHRASES = [
  'book appointment', 'appointment', 'schedule visit', 'book visit',
  'consultation', 'see doctor', 'clinic booking',
]

const GREETING_PHRASES = [
  'hello', 'hi', 'hey', 'good morning', 'good afternoon',
  'good evening', 'kumusta', 'musta',
]

const TAGALOG_HINTS = [
  'ako', 'ang', 'ng', 'sa', 'ko', 'may', 'masakit', 'namamaga',
  'namamanhid', 'mahina', 'tuhod', 'kamay', 'paa', 'likod', 'balikat',
]

function includesAny(text, phrases) {
  const lower = text.toLowerCase().trim()
  return phrases.some((phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(^|[^a-z0-9_])${escaped}([^a-z0-9_]|$)`).test(lower)
  })
}

function fallbackLanguage(message, state) {
  if (state?.language) return state.language
  return includesAny(message, TAGALOG_HINTS) ? 'filipino' : 'english'
}

function pickFallback(language, english, filipino) {
  return language === 'filipino' ? filipino : english
}

function affectedPartText(analysis, language) {
  if (!analysis?.affectedParts?.length) return ''
  return analysis.affectedParts
    .map((part) => (language === 'filipino' ? part.labelFil : part.label))
    .join(', ')
}

function buildFallbackGuidance(state, durationText) {
  const analysis = state.analysis || analyzeOrthopedicSymptoms(state.originalMessage || '')
  const severity = state.severity
    || classifySeverity(`${state.originalMessage || ''} ${durationText}`)
    || 'moderate'
  const severityGuidance = getSeverityGuidance(severity, analysis.redFlags.length > 0)
  const category = analysis.primary
  const language = state.language || 'english'
  const affectedPart = affectedPartText(analysis, language)

  if (!category) {
    return {
      botReply: pickFallback(
        language,
        'I can only assist with orthopedic concerns. Please describe the affected body part and what happened.',
        'Orthopedic concerns lamang ang sakop ko. Pakilarawan ang apektadong bahagi at kung ano ang nangyari.',
      ),
      newState: { stage: 'ASK_SYMPTOMS', language },
      showChips: language === 'filipino'
        ? ['Masakit ang tuhod', 'Masakit ang likod', 'Napilay']
        : ['Knee pain', 'Back pain', 'Twisted ankle'],
    }
  }

  const filipinoTips = [
    'Ipahinga ang apektadong bahagi at iwasan ang galaw na nagpapalala ng sintomas.',
    'Gumamit ng cold compress kung may bagong pamamaga o injury.',
    'Huwag pilitin ang masakit o mahinang bahagi.',
    'Magpatingin agad kung lumalala, namamanhid, o nahihirapang gumalaw.',
  ]
  const selfCare = (
    language === 'filipino' ? filipinoTips : category.selfCare
  ).map((tip) => `<li>${tip}</li>`).join('')
  const redFlags = analysis.redFlags.length
    ? `<p><strong>Warning signs noticed:</strong> ${analysis.redFlags.join(', ')}</p>`
    : ''

  const englishReply = `
      <p><strong>${severityGuidance.priority}:</strong> ${severityGuidance.message}</p>
      <p><strong>Orthopedic concern:</strong> ${category.label}</p>
      ${affectedPart ? `<p><strong>Affected body part:</strong> ${affectedPart}</p>` : ''}
      <p><strong>Preliminary urgency level:</strong> ${severityGuidance.label}</p>
      ${redFlags}
      <p><strong>General self-care guidance:</strong></p>
      <ul>${selfCare}</ul>
      <p><strong>Next step:</strong> Check the partner clinic schedule or request directions if you need in-person orthopedic care.</p>
      <p><em>This is not a medical diagnosis and is not a substitute for consultation with a licensed healthcare professional.</em></p>
    `.trim()
  const filipinoReply = `
      <p><strong>Payo sa prayoridad:</strong> Magpatingin agad kung lumalala o nalilimitahan ang galaw.</p>
      <p><strong>Orthopedic concern:</strong> ${category.labelFil || category.label}</p>
      ${affectedPart ? `<p><strong>Apektadong bahagi:</strong> ${affectedPart}</p>` : ''}
      <p><strong>Preliminary urgency level:</strong> ${severityGuidance.label}</p>
      ${redFlags}
      <p><strong>Pangkalahatang payo:</strong></p>
      <ul>${selfCare}</ul>
      <p><strong>Susunod:</strong> Tingnan ang partner clinic para sa schedule at konsultasyon.</p>
      <p><em>Hindi ito diagnosis at hindi kapalit ng konsultasyon sa lisensyadong healthcare professional.</em></p>
    `.trim()

  return {
    botReply: pickFallback(language, englishReply, filipinoReply),
    newState: { stage: 'ASK_SYMPTOMS', language },
      showChips: language === 'filipino'
        ? ['Magpa-appointment', 'Impormasyon ng klinika', 'Bagong sintomas']
        : ['Book appointment', 'Clinic info', 'Doctor availability', 'Describe new symptoms'],
    }
}

function fallbackOrthopedicReply(message, conversationState = null) {
  const stage = conversationState?.stage || 'ASK_SYMPTOMS'
  const language = fallbackLanguage(message, conversationState)
  const currentAnalysis = analyzeOrthopedicSymptoms(message)

  if (currentAnalysis.redFlags.length > 0) {
    return {
      botReply: pickFallback(
        language,
        'This may need emergency assessment. Keep the injured area still, do not try to straighten it, and call 911 or go to the nearest emergency room now.',
        'Maaaring kailangan ito ng emergency assessment. Huwag igalaw o subukang ituwid ang napinsalang bahagi. Tumawag sa 911 o pumunta agad sa pinakamalapit na emergency room.',
      ),
      newState: { stage: 'ASK_SYMPTOMS', language },
      showChips: language === 'filipino' ? ['Impormasyon ng klinika'] : ['Clinic info'],
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }

  if (currentAnalysis.urgentFlags.length > 0) {
    return {
      botReply: pickFallback(
        language,
        'Your symptoms include warning signs that need prompt in-person assessment today. Please contact the clinic or go to an urgent-care or emergency facility if they worsen. This is not a diagnosis.',
        'May warning signs ang sintomas mo na kailangang masuri nang personal ngayong araw. Makipag-ugnayan sa clinic o pumunta sa urgent-care o emergency facility kung lumalala. Hindi ito diagnosis.',
      ),
      newState: { stage: 'ASK_SYMPTOMS', language },
      showChips: language === 'filipino'
        ? ['Impormasyon ng klinika', 'Mag-book']
        : ['Clinic info', 'Book a visit'],
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }

  if (includesAny(message, APPOINTMENT_PHRASES)) {
    return {
      botReply: 'Opening appointment booking so you can request an orthopedic consultation.',
      newState: conversationState || { stage: 'ASK_SYMPTOMS' },
      showChips: [],
      navigateTo: '/appointments',
      error: false,
      source: 'fallback',
    }
  }

  if (includesAny(message, NAVIGATION_PHRASES)) {
    return {
      botReply: 'Opening the partner orthopedic clinic page with schedule, location, and directions.',
      newState: conversationState || { stage: 'ASK_SYMPTOMS' },
      showChips: [],
      navigateTo: '/map',
      error: false,
      source: 'fallback',
    }
  }

  if (includesAny(message, GREETING_PHRASES) && stage === 'ASK_SYMPTOMS') {
    return {
      botReply: pickFallback(
        language,
        'Hello! I can help with orthopedic concerns only. What orthopedic symptom are you experiencing today?',
        'Kumusta! Orthopedic concerns lamang ang sakop ko. Anong sintomas ang nararamdaman mo ngayon?',
      ),
      newState: { stage: 'ASK_SYMPTOMS', language },
      showChips: language === 'filipino'
        ? ['Masakit ang tuhod', 'Masakit ang likod', 'Napilay']
        : ['Knee pain', 'Back pain', 'Twisted ankle', 'Shoulder pain'],
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }

  if (stage === 'ASK_SYMPTOMS') {
    const analysis = analyzeOrthopedicSymptoms(message)

    if (!analysis.primary) {
      return {
        botReply: pickFallback(
          language,
          'I am focused on orthopedic concerns only. Please include the affected body part and symptom.',
          'Orthopedic concerns lamang ang sakop ko. Isama ang apektadong bahagi at sintomas.',
        ),
        newState: { stage: 'ASK_SYMPTOMS', language },
        showChips: language === 'filipino'
          ? ['Masakit ang tuhod', 'Namamaga', 'Masakit ang likod']
          : ['Joint pain', 'Muscle strain', 'Swelling', 'Back pain'],
        navigateTo: null,
        error: false,
        source: 'fallback',
      }
    }

    return {
      botReply: pickFallback(
        language,
        `This matches a broad <strong>${analysis.primary.label}</strong> pattern.${affectedPartText(analysis, language) ? ` <strong>Affected body part:</strong> ${affectedPartText(analysis, language)}.` : ''} This is not a diagnosis. How much does it affect movement or daily activities? You may also give a 0-10 pain score.`,
        `Tumutugma ito sa broad pattern na <strong>${analysis.primary.labelFil || analysis.primary.label}</strong>.${affectedPartText(analysis, language) ? ` <strong>Apektadong bahagi:</strong> ${affectedPartText(analysis, language)}.` : ''} Hindi ito diagnosis. Gaano naaapektuhan ang paggalaw o pang-araw-araw na gawain mo? Maaari ka ring magbigay ng 0-10 pain score.`,
      ),
      newState: {
        stage: 'ASK_SEVERITY',
        originalMessage: message,
        analysis,
        language,
      },
      showChips: language === 'filipino'
        ? ['Banayad', 'Katamtaman', 'Malubha']
        : ['Mild', 'Moderate', 'Severe'],
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }

  if (stage === 'ASK_SEVERITY') {
    const severity = classifySeverity(conversationState?.originalMessage || '', message)
    if (!severity) {
      return {
        botReply: pickFallback(
          language,
          'Choose mild, moderate, or severe based on its effect on movement and daily activities, or enter a pain score such as 6/10.',
          'Piliin ang banayad, katamtaman, o malubha batay sa epekto sa paggalaw at araw-araw na gawain, o magbigay ng pain score gaya ng 6/10.',
        ),
        newState: conversationState,
        showChips: ['Mild', 'Moderate', 'Severe'],
        navigateTo: null,
        error: false,
        source: 'fallback',
      }
    }
    return {
      botReply: pickFallback(
        language,
        `Recorded as a ${severity} preliminary urgency level. How long has this been happening?`,
        `Naitala bilang ${severity} na preliminary urgency level. Gaano na ito katagal?`,
      ),
      newState: {
        ...conversationState,
        stage: 'ASK_DURATION',
        severity,
      },
      showChips: language === 'filipino'
        ? ['Ngayon lang', 'Ilang araw', 'Mahigit isang linggo']
        : ['Today', 'A few days', 'More than a week', 'After an injury'],
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }

  if (stage === 'ASK_DURATION') {
    if (!classifyDuration(message)) {
      return {
        botReply: pickFallback(
          language,
          'Please tell me whether it started today, a few days ago, or more than a week ago.',
          'Sabihin kung nagsimula ito ngayon, ilang araw na, o mahigit isang linggo na.',
        ),
        newState: conversationState,
        showChips: language === 'filipino'
          ? ['Ngayon lang', 'Ilang araw', 'Mahigit isang linggo']
          : ['Today', 'A few days', 'More than a week'],
        navigateTo: null,
        error: false,
        source: 'fallback',
      }
    }
    const guidance = buildFallbackGuidance(conversationState || {}, message)
    return {
      ...guidance,
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }

  return {
    botReply: 'Please describe your orthopedic symptom or open the clinic page for schedule and directions.',
      newState: { stage: 'ASK_SYMPTOMS' },
      showChips: ['Describe symptoms', 'Book appointment', 'Clinic info'],
      navigateTo: null,
      error: false,
      source: 'fallback',
  }
}

export async function sendMessageToAPI(message, conversationState = null) {
  const browserIsOffline = typeof navigator !== 'undefined' && !navigator.onLine
  if (browserIsOffline || Date.now() < backendUnavailableUntil) {
    return fallbackOrthopedicReply(message, conversationState)
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), CHAT_API_TIMEOUT_MS)

  try {
    const response = await fetch(`${config.API_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, state: conversationState }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    const data = await response.json()

    return {
      botReply: data.reply,
      newState: data.state,
      showChips: data.chips || [],
      navigateTo: data.navigate_to || null,
      error: false,
      source: 'flask',
    }
  } catch (error) {
    backendUnavailableUntil = Date.now() + BACKEND_RETRY_DELAY_MS
    console.info('Using instant local orthopedic guidance:', error.message)
    return fallbackOrthopedicReply(message, conversationState)
  } finally {
    clearTimeout(timeout)
  }
}
