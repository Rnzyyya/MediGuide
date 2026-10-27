import config from '../config.js'
import emergencyCopy from '../../backend/data/chat_emergency_copy.json' with { type: 'json' }
import { anatomyOptions, anatomyQuestion } from './chatAnatomy.js'
import { FILIPINO_CONCERN_HEADING, localizedConcernLabel } from './chatDisplayCopy.js'
import { followupIntent, followupReply, followupRequest, referenceMismatchReply, withGuidanceQuestion } from './chatFollowup.js'
import { resolutionIntent, partialResolution, resolutionReply, qualifiedResolution, remainingStatement, historicalResolution, historicalReply } from './chatResolution.js'
import { trendRequest, currentTrendDetails } from './chatTrend.js'
import { recurrenceRequest } from './chatRecurrence.js'
import { compoundRecurrenceRequest } from './chatCompoundRecurrence.js'
import { symptomSummaryHtml } from './chatSymptomSummary.js'
import { scopedConcern, SCOPE_COPY } from './chatScope.js'
import { partialReference, referenceHints, REFERENCE_COPY, REFERENCE_UNABLE } from './chatReference.js'
import {
  analyzeOrthopedicSymptoms,
  classifyDuration,
  classifySeverity,
  getAssessmentSelfCare,
  getSeverityGuidance,
} from './orthopedicKnowledge.js'
import { affirmedText, deniedOnset, detailConflicts, generalEmergency, hasSeparateDetails, injuryContext, laterality, retractSymptoms, requestedLanguage, saddleEmergency } from './chatText.js'
import { regionCare } from './chatRegionCare.js'
import { legWarning, LEG_WARNING_COPY } from './chatLegWarning.js'
import { breathingWarning, BREATHING_WARNING_COPY } from './chatBreathingWarning.js'
import { reportScope, REPORT_COPY, REPORT_CONDITIONAL } from './chatReport.js'
import { educationalRequest, educationalReply } from './chatEducation.js'
import { boundaryRequest, boundaryReply } from './chatBoundaries.js'
import { shortPainScore } from './chatShortScore.js'
import { scoreAmbiguity, SCORE_AMBIGUITY_COPY } from './chatScoreAmbiguity.js'
import { scoreStatement } from './chatScoreStatement.js'
import { initialScore } from './chatInitialScore.js'
import { durationReply } from './chatDurationReply.js'
import { initialDuration } from './chatInitialDuration.js'
import { initialUncertainty } from './chatInitialUncertainty.js'
import { followupUncertainty } from './chatFollowupUncertainty.js'
import { concernTransition } from './chatConcernTransition.js'
import { locationReferenceTurn, locationReferenceQuestion, locationReferenceUnable, locationReferenceReports } from './chatLocationReference.js'
import { multiAreaTurn, keepAreaFlow } from './chatMultiArea.js'
import { captureAreaReports, areaReportTurn, keepAreaReports, AREA_REPORT_CHOICE } from './chatAreaReports.js'

const CHAT_API_TIMEOUT_MS = 3500
const BACKEND_RETRY_DELAY_MS = 30000
let backendUnavailableUntil = 0

const NAVIGATION_PHRASES = [
  'go to clinic', 'open clinic', 'show clinic', 'clinic info',
  'doctor schedule', 'doctor availability', 'directions',
  'navigate', 'map', 'location', 'where is the clinic', 'impormasyon ng klinika',
]

const APPOINTMENT_PHRASES = [
  'book appointment', 'appointment', 'schedule visit', 'book visit',
  'consultation', 'see doctor', 'clinic booking', 'magpa-appointment', 'mag-book',
]

const GREETING_PHRASES = [
  'hello', 'hi', 'hey', 'good morning', 'good afternoon',
  'good evening', 'kumusta', 'musta',
]

const TAGALOG_HINTS = [
  'ako', 'ang', 'ng', 'sa', 'ko', 'masakit', 'namamaga',
  'namamanhid', 'mahina', 'napilay', 'nadulas', 'naninigas', 'pinupulikat',
  'pulikat', 'kinukuryente', 'tuhod', 'kamay', 'paa', 'likod', 'balikat',
  'balakang', 'leeg', 'braso', 'binti', 'tadyang', 'buto', 'kalamnan',
]

const UNCERTAIN_ANSWERS = [
  "i don't know", 'i do not know', 'not sure', 'unsure', "can't remember",
  'cannot remember', 'skip', 'hindi ko alam', 'di ko alam',
  'hindi sigurado', 'di sigurado', 'hindi ko maalala', 'di ko maalala',
  'hindi maalala', 'di maalala',
]

const SAFETY_SCREEN_COPY = {
  breathing: BREATHING_WARNING_COPY,
  leg_swelling: LEG_WARNING_COPY.question,
  injury: {
    english: 'Before general guidance: after the injury, is the area misshapen, numb or tingling, cold or blue, or impossible to move?',
    filipino: 'Bago ang pangkalahatang payo: pagkatapos ng injury, tabingi ba ang bahagi, manhid o nangingilig, malamig o nangingitim, o hindi maigalaw?',
  },
  spine: {
    english: 'Before general guidance: do you have new bladder or bowel control trouble, numbness around the groin or bottom, or rapidly worsening weakness in either leg?',
    filipino: 'Bago ang pangkalahatang payo: may bago ka bang problema sa pagkontrol ng ihi o dumi, pamamanhid sa singit o puwitan, o mabilis na lumalalang panghihina ng binti?',
  },
  nerve: {
    english: 'Before general guidance: did the numbness or weakness start suddenly, become rapidly worse, or cause loss of movement or feeling?',
    filipino: 'Bago ang pangkalahatang payo: biglaan ba o mabilis lumalala ang pamamanhid o panghihina, o nawalan ka ba ng galaw o pakiramdam?',
  },
  joint_infection: {
    english: 'Before general guidance: is the joint hot or red, and do you have fever, chills, or feel unwell?',
    filipino: 'Bago ang pangkalahatang payo: mainit o mapula ba ang kasukasuan, at may lagnat, giniginaw, o masama ang pakiramdam mo?',
  },
}

function includesAny(text, phrases) {
  const lower = text.toLowerCase().trim()
  return phrases.some((phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(^|[^a-z0-9_])${escaped}([^a-z0-9_]|$)`).test(lower)
  })
}

function fallbackLanguage(message, state) {
  if (['english', 'filipino'].includes(state?.preferred_language)) return state.preferred_language
  if (includesAny(message, TAGALOG_HINTS)) return 'filipino'
  if (state?.language) return state.language
  return includesAny(message, TAGALOG_HINTS) ? 'filipino' : 'english'
}

function pickFallback(language, english, filipino) {
  return language === 'filipino' ? filipino : english
}

function resetConversationState(language, state) {
  return {
    schema_version: 1, stage: 'ASK_SYMPTOMS', language,
    ...(['english', 'filipino'].includes(state?.preferred_language)
      ? { preferred_language: state.preferred_language } : {}),
  }
}

function scopeInvitation(language) {
  return pickFallback(language,
    'Ask me about orthopedic symptoms, such as knee pain or a muscle strain.',
    'Tanungin mo ako tungkol sa orthopedia, gaya ng masakit na tuhod o napilay na bukong-bukong.')
}

function affectedPartText(analysis, language) {
  if (!analysis?.affectedParts?.length) return ''
  const genericParts = new Set(['joint', 'muscle', 'bone'])
  const specificParts = analysis.affectedParts.filter((part) => !genericParts.has(part.key))
  return (specificParts.length ? specificParts : analysis.affectedParts)
    .map((part) => (language === 'filipino' ? part.labelFil : part.label))
    .join(', ')
}

function durationLabel(duration, language) {
  const values = language === 'filipino'
    ? { acute: 'Ngayon o kamakailan', days: 'Ilang araw', chronic: 'Isang linggo o higit pa, o paulit-ulit' }
    : { acute: 'Today or recent', days: 'A few days', chronic: 'A week or longer, or recurring' }
  return values[duration] || ''
}

function knownDetailSummary(state, language) {
  const details = []
  if (['mild', 'moderate', 'severe'].includes(state.severity) && !state.severity_uncertain) {
    const values = language === 'filipino'
      ? { mild: 'Banayad', moderate: 'Katamtaman', severe: 'Malubha' }
      : { mild: 'Mild', moderate: 'Moderate', severe: 'Severe' }
    details.push(`${language === 'filipino' ? 'Tindi' : 'Severity'}: ${values[state.severity]}`)
  }
  if (['acute', 'days', 'chronic'].includes(state.duration) && !state.duration_uncertain) {
    details.push(`${language === 'filipino' ? 'Tagal' : 'Duration'}: ${durationLabel(state.duration, language)}`)
  }
  if (!details.length) return ''
  return `<strong>${language === 'filipino' ? 'Naintindihan ko' : 'What I understood'}:</strong> ${details.join('; ')}. `
}

function safetyAnswer(text) {
  const value = String(text || '').toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').replace(/\s+/g, ' ').trim()
  if (includesAny(value, [
    'not sure', 'unsure', "i don't know", 'i do not know', 'hindi ko alam',
    'di ko alam', 'hindi sigurado', 'di sigurado',
  ])) return 'uncertain'
  if (/^(yes|yeah|yep|yes i do|yes naman|oo|opo|oo naman|oo meron|meron|mayroon)( po)?$/.test(value)) return 'yes'
  if (/^(no|nope|none|wala|wala naman|hindi|di)( po)?$/.test(value)) return 'no'
  return null
}

function safetyScreenFor(state, analysis) {
  const category = state.care_category
  let screen = null
  if (category === 'injury') screen = 'injury'
  else if (category === 'spine') screen = 'spine'
  else if (category === 'nerve') screen = 'nerve'
  else if (category === 'joint' && (
    /\b(swelling|swollen|hot|red|inflamed)\b/.test(analysis.normalized)
    || (state.severity === 'severe' && state.duration === 'acute')
  )) screen = 'joint_infection'
  return state.safety_screened === screen ? null : screen
}

function safetyQuestion(screen, language, state, prefix = '') {
  if (screen === 'breathing') return safetyScreenResult(screen, language, state)
  return {
    botReply: prefix + SAFETY_SCREEN_COPY[screen][language],
    newState: { ...state, stage: 'ASK_SAFETY', safety_screen: screen },
    showChips: language === 'filipino' ? ['Oo', 'Wala', 'Hindi ko alam'] : ['Yes', 'No', "I'm not sure"],
    source: 'fallback',
  }
}

function safetyScreenResult(screen, language, state, uncertain = false) {
  const nextState = { ...state, stage: 'GUIDANCE', safety_screened: screen }
  delete nextState.safety_screen
  delete nextState.safety_clarifications
  if (screen === 'breathing') return {
    botReply: BREATHING_WARNING_COPY[language],
    newState: { ...nextState, safety_outcome: 'urgent' },
    showChips: language === 'filipino' ? ['Bagong sintomas', 'Impormasyon ng klinika', 'Ulit'] : ['Describe new symptoms', 'Clinic info', 'Start over'],
    isEmergency: false, isUrgent: true, source: 'fallback',
  }
  if (screen === 'leg_swelling') return {
    botReply: (uncertain ? LEG_WARNING_COPY.uncertain_prefix[language] : '') + LEG_WARNING_COPY.urgent[language],
    newState: { ...nextState, safety_outcome: uncertain ? 'uncertain' : 'urgent' },
    showChips: language === 'filipino' ? ['Bagong sintomas', 'Impormasyon ng klinika', 'Ulit'] : ['Describe new symptoms', 'Clinic info', 'Start over'],
    isEmergency: false, isUrgent: true, source: 'fallback',
  }
  if (uncertain) return {
    botReply: pickFallback(
      language,
      'Because the warning signs are uncertain, please arrange prompt in-person assessment today. Go to an emergency room now if any listed warning sign is present or symptoms rapidly worsen. This is not a diagnosis.',
      'Dahil hindi tiyak ang mga babalang palatandaan, magpasuri nang personal ngayong araw. Pumunta agad sa emergency room kung mayroon sa mga nabanggit o mabilis lumalala ang sintomas. Hindi ito diagnosis.',
    ),
    newState: { ...nextState, safety_outcome: 'uncertain' },
    showChips: language === 'filipino'
      ? ['Magpa-appointment', 'Bagong sintomas', 'Impormasyon ng klinika', 'Ulit']
      : ['Book appointment', 'Describe new symptoms', 'Clinic info', 'Start over'],
    isEmergency: false, isUrgent: true,
    source: 'fallback',
  }
  if (screen === 'joint_infection') return {
    botReply: pickFallback(
      language,
      'A hot or red swollen joint with fever or chills needs urgent in-person assessment today. Contact the clinic or go to an urgent-care or emergency facility, especially if symptoms worsen. This is not a diagnosis.',
      'Ang mainit o mapulang namamagang kasukasuan na may lagnat o panginginig ay kailangang masuri nang personal ngayong araw. Makipag-ugnayan sa clinic o pumunta sa urgent-care o emergency facility, lalo na kung lumalala. Hindi ito diagnosis.',
    ),
    newState: { ...nextState, safety_outcome: 'urgent' },
    showChips: language === 'filipino'
      ? ['Magpa-appointment', 'Bagong sintomas', 'Impormasyon ng klinika', 'Ulit']
      : ['Book appointment', 'Describe new symptoms', 'Clinic info', 'Start over'],
    isEmergency: false,
    isUrgent: true,
    source: 'fallback',
  }
  return {
    botReply: pickFallback(
      language,
      'Your answer indicates a warning sign that needs emergency assessment. Go to the nearest emergency room or call 911 now. Do not drive yourself; ask someone nearby to help. This is not a diagnosis.',
      'May babalang palatandaan sa sagot mo na kailangang masuri agad. Pumunta sa pinakamalapit na emergency room o tumawag sa 911 ngayon. Huwag magmaneho; humingi ng tulong sa taong malapit sa iyo. Hindi ito diagnosis.',
    ),
    newState: resetConversationState(language, state),
    showChips: [],
    isEmergency: true,
    source: 'fallback',
  }
}

function buildFallbackGuidance(state, durationText) {
  const analysis = state.analysis || analyzeOrthopedicSymptoms(state.originalMessage || '')
  const severity = state.severity
    || classifySeverity(`${state.originalMessage || ''} ${durationText}`)
    || 'moderate'
  const category = analysis.primary
  const language = state.language || 'english'
  const severityGuidance = getSeverityGuidance(severity, analysis.redFlags.length > 0, language)
  const duration = durationLabel(state.duration, language)
  const affectedPart = affectedPartText(analysis, language)

  if (!category) {
    return {
      botReply: pickFallback(
        language,
        'I can only assist with orthopedic concerns. Please describe the affected body part and what happened.',
        'Orthopedic concerns lamang ang sakop ko. Pakilarawan ang apektadong bahagi at kung ano ang nangyari.',
      ),
      newState: resetConversationState(language, state),
      showChips: language === 'filipino'
        ? ['Masakit ang tuhod', 'Masakit ang likod', 'Napilay']
        : ['Knee pain', 'Back pain', 'Twisted ankle'],
    }
  }

  const careTips = getAssessmentSelfCare(
    category.key,
    analysis.affectedParts.map((part) => part.key),
    analysis.normalized,
    language,
  )
  const conservative = regionCare(category.key, analysis.affectedParts.map(part => part.key), language)
  const selfCare = (conservative ? careTips.slice(0, -1) : careTips).map(tip => `<li>${tip}</li>`).join('')
  const safetyNote = conservative ? `<p><strong>${language === 'filipino' ? 'Kailan magpapasuri:' : 'When to seek medical help:'}</strong></p><ul class="chat-assessment-safety"><li>${conservative.at(-1)}</li></ul>` : ''
  const redFlags = analysis.redFlags.length
    ? `<p><strong>Warning signs noticed:</strong> ${analysis.redFlags.join(', ')}</p>`
    : ''
  const symptoms = symptomSummaryHtml(category.matchedTerms, state.original_message || state.originalMessage || '', language)

  const englishReply = `
      <p class="chat-assessment-priority"><strong>${severityGuidance.priority}:</strong> ${severityGuidance.message}</p>
      <dl class="chat-assessment-summary">
        <div><dt>Orthopedic concern</dt><dd>${category.label}</dd></div>
        ${affectedPart ? `<div><dt>Affected body part</dt><dd>${affectedPart}</dd></div>` : ''}
        <div><dt>Your symptoms</dt><dd>${symptoms}</dd></div>
        <div><dt>Symptom severity</dt><dd>${severityGuidance.label}</dd></div>
        ${duration ? `<div><dt>Duration</dt><dd>${duration}</dd></div>` : ''}
      </dl>
      ${redFlags}
      ${safetyNote}
      <details class="chat-guidance-details">
        <summary>General self-care guidance${affectedPart ? ` for your ${affectedPart}` : ''}</summary>
        <ul>${selfCare}</ul>
      </details>
      <p class="chat-assessment-next"><strong>Next step:</strong> Check the partner clinic schedule or request directions if you need in-person orthopedic care.</p>
      <p class="chat-assessment-disclaimer"><em>This is not a medical diagnosis and is not a substitute for consultation with a licensed healthcare professional.</em></p>
    `.trim()
  const filipinoReply = `
      <p class="chat-assessment-priority"><strong>${severityGuidance.priority}:</strong> ${severityGuidance.message}</p>
      <dl class="chat-assessment-summary">
        <div><dt>${FILIPINO_CONCERN_HEADING}</dt><dd>${localizedConcernLabel(category.label, language)}</dd></div>
        ${affectedPart ? `<div><dt>Apektadong bahagi</dt><dd>${affectedPart}</dd></div>` : ''}
        <div><dt>Mga sintomas</dt><dd>${symptoms}</dd></div>
        <div><dt>Tindi ng sintomas</dt><dd>${severityGuidance.label}</dd></div>
        ${duration ? `<div><dt>Tagal</dt><dd>${duration}</dd></div>` : ''}
      </dl>
      ${redFlags}
      ${safetyNote}
      <details class="chat-guidance-details">
        <summary>Pangkalahatang payo${affectedPart ? ` para sa ${affectedPart}` : ''}</summary>
        <ul>${selfCare}</ul>
      </details>
      <p class="chat-assessment-next"><strong>Susunod:</strong> Tingnan ang partner clinic para sa schedule at konsultasyon.</p>
      <p class="chat-assessment-disclaimer"><em>Hindi ito diagnosis at hindi kapalit ng konsultasyon sa lisensyadong healthcare professional.</em></p>
    `.trim()

  return {
    botReply: pickFallback(language, englishReply, filipinoReply),
    newState: resetConversationState(language, state),
      showChips: withGuidanceQuestion(language === 'filipino'
        ? ['Magpa-appointment', 'Impormasyon ng klinika', 'Bagong sintomas']
        : ['Book appointment', 'Clinic info', 'Doctor availability', 'Describe new symptoms'],
      { ...state, stage: 'GUIDANCE' }, language),
    }
}

function focusQuestion(language, source, analysis) {
  return {
    botReply: source.scope_focus === true ? SCOPE_COPY[language] : pickFallback(language,
      'I heard different details for more than one body part. Describe one concern first, including its body part, symptom, intensity and when it started, so I do not mix them.',
      'May magkakaibang detalye para sa higit sa isang bahagi ng katawan. Ilarawan muna ang isang concern: bahagi ng katawan, sintomas, tindi at kailan nagsimula, para hindi ko mapaghalo ang mga ito.'),
    newState: {
      ...resetConversationState(language, source),
      original_message: String(source.original_message || '').slice(0, 2000),
      affected_body_parts: analysis.affectedParts.map((part) => part.key),
      focus_required: true,
      ...(source.scope_focus === true ? { scope_focus: true } : {}),
      ...(source.focus_clarifications === 1 ? { focus_clarifications: 1 } : {}),
    },
    showChips: analysis.affectedParts.filter((part) => !['bone', 'muscle', 'joint'].includes(part.key))
      .map((part) => language === 'filipino' ? part.labelFil : part.label),
    source: 'fallback',
  }
}

function referenceQuestion(language, source, parts, advance = false) {
  const fresh = resetConversationState(language, source)
  if (advance && source.reference_clarifications === 1) return {
    botReply: REFERENCE_UNABLE[language], newState: fresh, showChips: [], source: 'fallback',
  }
  const analysis = analyzeOrthopedicSymptoms(parts.join(' '))
  const label = analysis.affectedParts.length === 1 ? affectedPartText(analysis, language) : null
  return {
    botReply: REFERENCE_COPY[language],
    newState: { ...fresh, original_message: parts.join(' '), affected_body_parts: parts, reference_required: true,
      ...(advance || source.reference_clarifications === 1 ? { reference_clarifications: 1 } : {}) },
    showChips: label ? (language === 'filipino' ? [`Kaliwang ${label}`, `Kanang ${label}`] : [`Left ${label}`, `Right ${label}`]) : [],
    source: 'fallback',
  }
}

function completedFollowup(topic, language, context, analysis, references = []) {
  const screen = context.safety_screened
  if (Object.hasOwn(SAFETY_SCREEN_COPY, screen)) {
    if (['urgent', 'uncertain'].includes(context.safety_outcome)) {
      return safetyScreenResult(screen, language, context, context.safety_outcome === 'uncertain')
    }
    if (context.safety_outcome !== 'clear') return safetyQuestion(screen, language, context)
  }
  for (const reference of references) {
    const parts = analyzeOrthopedicSymptoms(reference).affectedParts.map((part) => part.key)
    const side = laterality(reference)
    if (parts.length !== 1 || analysis.affectedParts.length !== 1 || parts[0] !== analysis.affectedParts[0].key
        || (side && side !== context.side)) return {
      botReply: referenceMismatchReply(language), newState: { ...context, stage: 'GUIDANCE' },
      showChips: language === 'filipino' ? ['Magpa-appointment', 'Impormasyon ng klinika', 'Bagong sintomas'] : ['Book appointment', 'Clinic info', 'Describe new symptoms'],
      source: 'fallback',
    }
  }
  context.display_label = analysis.primary.label
  const categoryKey = { joint: 'joint_pain', muscle: 'muscle_strain', injury: 'swelling_injury', bone: 'bone_concern', spine: 'back_neck', nerve: 'nerve_concern' }[context.care_category] || analysis.primary.key
  const selfCare = getAssessmentSelfCare(categoryKey, analysis.affectedParts.map((part) => part.key), analysis.normalized, language)
  const safetyAdvice = regionCare(categoryKey, analysis.affectedParts.map(part => part.key), language)?.at(-1)
  const uncertain = Boolean(context.severity_uncertain || context.duration_uncertain || !context.severity || !context.duration)
  const summary = !uncertain ? knownDetailSummary(context, language) : ''
  const prefix = summary ? `<p class="chat-followup-context">${summary.trim()}</p>` : ''
  return {
    botReply: prefix + followupReply(topic, language, affectedPartText(analysis, language), selfCare,
      getSeverityGuidance(context.severity, false, language).message, uncertain, safetyAdvice),
    newState: { ...context, stage: 'GUIDANCE' },
    showChips: withGuidanceQuestion(language === 'filipino'
      ? ['Magpa-appointment', 'Impormasyon ng klinika', 'Bagong sintomas']
      : ['Book appointment', 'Clinic info', 'Describe new symptoms'], { ...context, stage: 'GUIDANCE' }, language, topic),
    source: 'fallback',
  }
}

export function fallbackOrthopedicReply(message, conversationState = null) {
  return keepAreaReports(keepAreaFlow(fallbackOrthopedicTurn(message, conversationState), conversationState), conversationState)
}

function fallbackOrthopedicTurn(message, conversationState = null) {
  const preference = requestedLanguage(message)
  let source = preference ? { ...conversationState, preferred_language: preference } : (conversationState || {})
  const language = fallbackLanguage(message, source)
  const report = reportScope(message)
  const sampleWarning = report?.clarify && analyzeOrthopedicSymptoms(message).warning === 'EMERGENCY'
  if (report) message = report.text
  const education = report?.clarify ? null : educationalRequest(message)
  if (education?.facts) {
    const result = fallbackOrthopedicReply(education.facts, source)
    if (result.isEmergency || result.isUrgent || result.newState.stage === 'ASK_SAFETY') return result
    return { ...result, botReply: result.botReply + educationalReply(education.topics, result.newState.language) }
  }
  const educationalWarning = education && analyzeOrthopedicSymptoms(message).warning === 'EMERGENCY'
  if (education) message = ''
  const boundary = report?.clarify || education ? null : boundaryRequest(message)
  let clean = affirmedText(message)
  let topic = followupIntent(message)
  const requestParts = followupRequest(message)
  const resolved = String(message).length <= 2000 ? resolutionIntent(requestParts?.facts || message) : null
  const qualified = qualifiedResolution(message)
  const historical = historicalResolution(message)
  const trend = String(message).length <= 2000 ? trendRequest(requestParts?.facts || message) : null
  const recurrence = compoundRecurrenceRequest(message) || recurrenceRequest(message)
  if (requestParts && !requestParts.facts) topic = requestParts.topic
  let mixedTopic = null
  let conflicts = detailConflicts(message)
  let ambiguousScore = scoreAmbiguity(message, source.stage)
  let statement = scoreStatement(message, source.stage)
  let durationAnswer = durationReply(message, source.stage, classifyDuration)
  if (durationAnswer) conflicts.duration = durationAnswer.unclear
  if (ambiguousScore || statement?.kind === 'unclear') conflicts.severity = true
  let original = String(source.original_message || source.originalMessage || '').slice(0, 2000)
  if (!original && Array.isArray(source.symptoms)) original = source.symptoms.filter((s) => typeof s === 'string').slice(0, 10).join(' ').slice(0, 2000)
  const originalBeforeMessage = original
  let context = { schema_version: 1, language, stage: source.stage || 'ASK_SYMPTOMS' }
  if (['english', 'filipino'].includes(source.preferred_language)) context.preferred_language = source.preferred_language
  for (const field of ['severity_uncertain', 'duration_uncertain']) {
    if (source[field] === true) context[field] = true
  }
  for (const field of ['severity_clarifications', 'duration_clarifications', 'safety_clarifications']) {
    if (Number.isInteger(source[field]) && source[field] >= 0 && source[field] <= 1) context[field] = source[field]
  }
  for (const field of ['safety_screen', 'safety_screened']) {
    if (Object.hasOwn(SAFETY_SCREEN_COPY, source[field])) context[field] = source[field]
  }
  if (['clear', 'urgent', 'uncertain'].includes(source.safety_outcome)) context.safety_outcome = source.safety_outcome
  for (const [key, values] of Object.entries({ severity: ['mild', 'moderate', 'severe'], duration: ['acute', 'days', 'chronic'], side: ['left', 'right', 'both'] })) {
    if (values.includes(source[key])) context[key] = source[key]
  }
  if (original) context.original_message = original
  if (Array.isArray(source.affected_body_parts)) {
    context.affected_body_parts = source.affected_body_parts
      .filter((part) => typeof part === 'string')
      .slice(0, 10)
  }
  if (Array.isArray(source.symptoms)) {
    context.symptoms = source.symptoms
      .filter((symptom) => typeof symptom === 'string')
      .slice(0, 10)
  }
  if (['joint', 'muscle', 'injury', 'bone', 'spine', 'nerve'].includes(source.care_category)) {
    context.care_category = source.care_category
  }
  let current = analyzeOrthopedicSymptoms(clean)
  const old = analyzeOrthopedicSymptoms(original)
  const scoped = scopedConcern(message, old.affectedParts.map(part => part.key))
  const reference = partialReference(message)
  const safetyText = original && (!['ASK_SYMPTOMS', 'GUIDANCE'].includes(context.stage) || ((requestParts || resolved || qualified || historical || trend || recurrence || scoped || reference || boundary) && context.stage === 'GUIDANCE')) ? `${original} ${clean}` : clean
  const breathing = breathingWarning(message)
  if (breathing === 'emergency') return {
    botReply: emergencyCopy.saddle_control[language], newState: resetConversationState(language, source),
    showChips: [], isEmergency: true, source: 'fallback',
  }
  const safety = analyzeOrthopedicSymptoms(safetyText)
  if (safety.redFlags.length || safety.urgentFlags.length) {
    const result = legacyFallbackReply(safetyText, context)
    if (safety.warning === 'MENTAL_HEALTH_CRISIS') result.botReply = pickFallback(language,
      'You deserve immediate human support. Please contact emergency services now, go to the nearest emergency room, or ask a trusted person to stay with you.',
      'Mahalaga ang kaligtasan mo. Tumawag agad sa emergency services, pumunta sa pinakamalapit na emergency room, o magpasama sa taong pinagkakatiwalaan mo.')
    if (generalEmergency(safetyText)) result.botReply = pickFallback(language,
      'This may be a medical emergency. Call 911 or seek emergency care now. Do not wait for a clinic appointment or drive yourself. Ask someone nearby to help.',
      'Maaaring medical emergency ito. Tumawag sa 911 o humingi agad ng emergency care. Huwag maghintay ng clinic appointment o magmaneho. Humingi ng tulong sa taong malapit sa iyo.')
    else if (safety.warning === 'EMERGENCY' && (saddleEmergency(safetyText) || !injuryContext(safetyText))) {
      result.botReply = emergencyCopy.saddle_control[language]
    }
    return { ...result, showChips: safety.redFlags.length ? [] : result.showChips, isEmergency: safety.redFlags.length > 0, isUrgent: safety.urgentFlags.length > 0 }
  }
  const legWarningResult = legWarning(message, original)
  if (legWarningResult) {
    if (legWarningResult.outcome === 'emergency') return {
      botReply: emergencyCopy.saddle_control[language], newState: resetConversationState(language, context),
      showChips: [], isEmergency: true, source: 'fallback',
    }
    const legAnalysis = analyzeOrthopedicSymptoms(legWarningResult.text)
    return safetyScreenResult('leg_swelling', language, {
      ...context, original_message: String(legWarningResult.text).slice(-2000),
      affected_body_parts: legAnalysis.affectedParts.map(part => part.key),
    }, legWarningResult.outcome === 'uncertain')
  }
  if (breathing) return safetyScreenResult('breathing', language, {
    ...resetConversationState(language, source), original_message: String(message).slice(0, 2000),
  })
  if (boundary?.facts) {
    const result = fallbackOrthopedicReply(boundary.facts, source)
    if (result.isEmergency || result.isUrgent || result.newState.stage === 'ASK_SAFETY') return result
    return { ...result, botReply: boundaryReply(boundary.kinds, result.newState.language) + result.botReply }
  }
  if (report?.clarify || education || boundary) {
    const screen = context.safety_screen || context.safety_screened
    if (Object.hasOwn(SAFETY_SCREEN_COPY, screen)) {
      if (['urgent', 'uncertain'].includes(context.safety_outcome)) return safetyScreenResult(screen, language, context, context.safety_outcome === 'uncertain')
      if (context.safety_screen) return safetyQuestion(screen, language, context)
    }
    for (const field of ['reference_required', 'focus_required', 'scope_focus']) if (source[field] === true) context[field] = true
    for (const field of ['reference_clarifications', 'focus_clarifications']) {
      if (Number.isInteger(source[field]) && source[field] >= 0 && source[field] <= 1) context[field] = source[field]
    }
    const explanation = boundary ? boundaryReply(boundary.kinds, language, context)
      : education ? educationalReply(education.topics, language) : REPORT_COPY[language]
    return { botReply: explanation + (sampleWarning || educationalWarning ? REPORT_CONDITIONAL[language] : ''), newState: context, showChips: [], source: 'fallback' }
  }
  if (reference || (scoped && source.focus_required !== true)) {
    const screen = context.safety_screen || context.safety_screened
    if (Object.hasOwn(SAFETY_SCREEN_COPY, screen)) {
      if (['urgent', 'uncertain'].includes(context.safety_outcome)) return safetyScreenResult(screen, language, context, context.safety_outcome === 'uncertain')
      if (context.safety_screen) return safetyQuestion(screen, language, context)
    }
    if (reference) return referenceQuestion(language, source,
      referenceHints(current.affectedParts.map(part => part.key), old.affectedParts.map(part => part.key)), source.reference_required === true)
    // Retain locations for clarification, never attach the separate clauses' details to them.
    const locations = scoped.join(' ')
    const result = focusQuestion(language, { ...source, scope_focus: true, original_message: locations }, analyzeOrthopedicSymptoms(locations))
    const reports = captureAreaReports(message, source)
    return reports ? { ...result, botReply: AREA_REPORT_CHOICE[language], newState: { ...result.newState, area_reports: reports } } : result
  }
  if (source.reference_required === true && (resolved || qualified || historical || trend || recurrence)) {
    const named = current.affectedParts.filter(part => !['bone', 'muscle', 'joint'].includes(part.key))
    if (named.length === 1 && laterality(message) && !hasSeparateDetails(message)) {
      return fallbackOrthopedicReply(message, resetConversationState(language, source))
    }
    return referenceQuestion(language, source,
      referenceHints(current.affectedParts.map(part => part.key), old.affectedParts.map(part => part.key)), true)
  }
  if (resolved || qualified || historical || trend || recurrence) {
    let trendScope = false
    if (trend) {
      const parts = old.affectedParts.map((part) => part.key)
      context.affected_body_parts = parts
      const references = [...(trend.reference ? [trend.reference] : []), ...(requestParts?.references || [])]
      trendScope = Boolean(old.primary && parts.length === 1 && !['bone', 'muscle', 'joint'].includes(parts[0])
        && references.every((reference) => {
          const namedParts = analyzeOrthopedicSymptoms(reference).affectedParts.map((part) => part.key)
          const side = laterality(reference)
          return namedParts.length === 1 && namedParts[0] === parts[0] && (!side || side === context.side)
        }))
    }
    const screen = context.safety_screen || context.safety_screened
    if (Object.hasOwn(SAFETY_SCREEN_COPY, screen)) {
      if (['urgent', 'uncertain'].includes(context.safety_outcome)) return safetyScreenResult(screen, language, context, context.safety_outcome === 'uncertain')
      if (context.safety_screen || context.safety_outcome !== 'clear') {
        if (trendScope) context = currentTrendDetails(context, trend.score, classifySeverity)
        return safetyQuestion(screen, language, context)
      }
    }
    context.care_category = { joint_pain: 'joint', muscle_strain: 'muscle', swelling_injury: 'injury', bone_concern: 'bone', back_neck: 'spine', nerve_concern: 'nerve' }[old.primary?.key]
    const neededScreen = safetyScreenFor(context, old)
    if (neededScreen) {
      if (trendScope) context = currentTrendDetails(context, trend.score, classifySeverity)
      return safetyQuestion(neededScreen, language, context)
    }
    if (recurrence) {
      const parts = old.affectedParts.map(part => part.key)
      const implicit = !recurrence.body && old.primary && parts.length === 1 && !['bone', 'muscle', 'joint'].includes(parts[0])
      const body = recurrence.body || (implicit ? [context.side, parts[0]].filter(Boolean).join(' ') : null)
      const fresh = resetConversationState(language, source)
      // Do not carry scores, onset, symptoms or a prior negative safety screen into a new episode.
      const symptom = recurrence.denied ? '' : recurrence.symptom || ''
      return fallbackOrthopedicReply(`${body || ''} pain ${symptom} ${recurrence.details}`.trim(), fresh)
    }
    if (historical) {
      if (historical.remaining) return fallbackOrthopedicReply(historical.remaining, resetConversationState(language, source))
      return { botReply: historicalReply(language), newState: resetConversationState(language, source),
        showChips: language === 'filipino' ? ['Bagong sintomas', 'Impormasyon ng klinika'] : ['Describe new symptoms', 'Clinic info'],
        source: 'fallback' }
    }
    if (trend) {
      if (!trendScope) return {
        botReply: referenceMismatchReply(language), newState: old.primary ? context : resetConversationState(language, source),
        showChips: [], source: 'fallback',
      }
      const repeating = source.stage === 'ASK_SEVERITY' && !trend.score
      context = currentTrendDetails(context, trend.score, classifySeverity, repeating)
      if (trend.direction === 'worsening' && context.safety_outcome === 'clear') {
        delete context.safety_screened
        delete context.safety_outcome
      }
      context.stage = repeating ? 'ASK_SEVERITY' : 'ASK_SYMPTOMS'
      // Reuse normal detail/safety routing without treating now/ngayon as a new onset.
      const answer = `${trend.score || ''} ${requestParts?.question || ''}`.trim()
      return fallbackOrthopedicReply(answer, context)
    }
    if (qualified) {
      const currentRemaining = analyzeOrthopedicSymptoms(qualified.remaining)
      const oldParts = old.affectedParts.filter((part) => !['bone', 'muscle', 'joint'].includes(part.key)).map((part) => part.key)
      const remaining = remainingStatement(qualified.remaining, currentRemaining.normalized, oldParts, currentRemaining.affectedParts)
      if (!remaining) return {
        botReply: resolutionReply(language, true), newState: resetConversationState(language, source),
        showChips: [], source: 'fallback',
      }
      // Recollect current details, never reuse the resolved complaint's score or onset.
      return fallbackOrthopedicReply(remaining, resetConversationState(language, source))
    }
    const partial = !old.primary || partialResolution(resolved, old.normalized, old.affectedParts.length)
    return { botReply: resolutionReply(language, partial), newState: resetConversationState(language, source),
      showChips: language === 'filipino' ? ['Magpa-appointment', 'Impormasyon ng klinika', 'Bagong sintomas'] : ['Book appointment', 'Clinic info', 'Describe new symptoms'],
      source: 'fallback' }
  }
  if (requestParts?.facts) {
    const facts = requestParts.facts
    const factAnalysis = analyzeOrthopedicSymptoms(facts)
    const shortAnswer = facts.trim().toLowerCase()
    const pendingAnswer = shortPainScore(facts, source.stage) !== null || scoreAmbiguity(facts, source.stage) !== null || scoreStatement(facts, source.stage) !== null || durationReply(facts, source.stage, classifyDuration) !== null
      || (['ASK_SEVERITY', 'ASK_DURATION'].includes(source.stage) && includesAny(shortAnswer, UNCERTAIN_ANSWERS))
    const hasUpdate = Boolean(factAnalysis.primary || factAnalysis.affectedParts.length
      || classifySeverity(facts) || classifyDuration(facts) || deniedOnset(facts)
      || laterality(facts) || retractSymptoms(original, facts) !== original
      || pendingAnswer
      || (source.stage === 'ASK_SAFETY' && safetyAnswer(facts)))
    if (hasUpdate) {
      // Safety used the whole input above; only facts update the assessment.
      mixedTopic = requestParts.topic
      message = facts
      clean = affirmedText(facts)
      topic = null
      current = factAnalysis
      conflicts = detailConflicts(facts)
      ambiguousScore = scoreAmbiguity(facts, source.stage)
      statement = scoreStatement(facts, source.stage)
      durationAnswer = durationReply(facts, source.stage, classifyDuration)
      if (durationAnswer) conflicts.duration = durationAnswer.unclear
      if (ambiguousScore || statement?.kind === 'unclear') conflicts.severity = true
    }
  }
  if (includesAny(message, [
    'start over', 'reset', 'new conversation', 'new symptoms',
    'describe new symptoms', 'restart', 'clear',
    'simula ulit', 'bagong usapan', 'bagong sintomas',
    'panibagong sintomas',
  ]) || /^ulit[.!?]*$/i.test(String(message).trim())) {
    return {
      botReply: pickFallback(
        language,
        'Conversation restarted. Tell me what joint, muscle, bone, back, neck, or injury symptom you are experiencing.',
        'Na-restart ang usapan. Sabihin mo kung anong sintomas sa kasukasuan, kalamnan, buto, likod, leeg, o injury ang nararamdaman mo.',
      ),
      newState: resetConversationState(language, context),
      showChips: language === 'filipino'
        ? ['Masakit ang tuhod', 'Masakit ang likod', 'Napilay', 'Masakit ang balikat']
        : ['Knee pain', 'Back pain', 'Twisted ankle', 'Shoulder pain'],
      source: 'fallback',
    }
  }
  if ((topic || preference) && source.stage === 'GUIDANCE'
      && ((old.primary && old.affectedParts.length) || context.safety_screened === 'breathing')) {
    const screen = context.safety_screened
    if (Object.hasOwn(SAFETY_SCREEN_COPY, screen)) {
      if (['urgent', 'uncertain'].includes(context.safety_outcome)) {
        return safetyScreenResult(screen, language, context, context.safety_outcome === 'uncertain')
      }
      if (context.safety_outcome !== 'clear' && topic) return safetyQuestion(screen, language, context)
    }
  }
  if (topic && source.stage === 'GUIDANCE' && old.primary && old.affectedParts.length) {
    return completedFollowup(topic, language, context, old, requestParts.references)
  }
  if (requestParts && !requestParts.facts) {
    message = ''
    clean = ''
    current = analyzeOrthopedicSymptoms('')
    conflicts = detailConflicts('')
  }
  if (includesAny(message, [...APPOINTMENT_PHRASES, ...NAVIGATION_PHRASES, 'impormasyon ng klinika'])
      || (!current.primary && includesAny(message, GREETING_PHRASES)
          && ['ASK_SYMPTOMS', undefined].includes(source?.stage))) {
    return legacyFallbackReply(message, context)
  }
  const location = locationReferenceTurn(message, source)
  if (location?.kind === 'hold') {
    const screen = context.safety_screen || context.safety_screened
    if (Object.hasOwn(SAFETY_SCREEN_COPY, screen)) {
      if (['urgent', 'uncertain'].includes(context.safety_outcome)) return safetyScreenResult(screen, language, context, context.safety_outcome === 'uncertain')
      return safetyQuestion(screen, language, context)
    }
  } else if (location) {
    const fresh = resetConversationState(language, context)
    const preview = fallbackOrthopedicReply(location.kind === 'clarify' ? location.candidate : location.pending.candidate, fresh)
    if (preview.isEmergency || preview.isUrgent || preview.newState.stage === 'ASK_SAFETY') return preview
    if (location.kind === 'clarify') return referenceQuestion(language, fresh, location.parts)
    if (location.kind === 'moved') return preview
    if (location.kind === 'both') {
      const reports = locationReferenceReports(location.pending, preview.newState)
      return reports ? { ...preview, newState: { ...preview.newState, area_reports: reports } }
        : { botReply: locationReferenceUnable(language), newState: fresh, showChips: [], source: 'fallback' }
    }
    if (location.kind === 'unable') return { botReply: locationReferenceUnable(language), newState: fresh, showChips: [], source: 'fallback' }
    const question = locationReferenceQuestion(location.pending, language)
    return { botReply: question.text, newState: { ...fresh, affected_body_parts: question.parts, location_reference: location.pending },
      showChips: question.chips, source: 'fallback' }
  }
  let reportTurn = areaReportTurn(message, source)
  if (reportTurn?.kind === 'hold') {
    if (Object.hasOwn(SAFETY_SCREEN_COPY, source.safety_screen)) return safetyQuestion(source.safety_screen, language, source)
    reportTurn = null
  }
  if (reportTurn) {
    const fresh = resetConversationState(language, source)
    if (reportTurn.reports) fresh.area_reports = reportTurn.reports
    return fallbackOrthopedicReply(reportTurn.text, fresh)
  }
  let area = multiAreaTurn(message, source, language)
  if (area?.kind === 'hold') {
    if (Object.hasOwn(SAFETY_SCREEN_COPY, source.safety_screen)) return safetyQuestion(source.safety_screen, language, source)
    area = null
  }
  if (area) {
    const fresh = resetConversationState(language, source)
    if (area.flow) fresh.area_flow = area.flow
    if (area.kind === 'assess') return fallbackOrthopedicReply(area.text, fresh)
    const parts = area.flow?.phase === 'choose' ? [...area.flow.parts].sort() : []
    return { botReply: area.text, newState: { ...fresh, affected_body_parts: parts }, showChips: area.chips, source: 'fallback' }
  }
  const specificParts = (analysis) => analysis.affectedParts.filter((part) => !['bone', 'muscle', 'joint'].includes(part.key))
  if (source.reference_required === true) {
    if (!preference && specificParts(current).length === 1 && laterality(message) && !hasSeparateDetails(message)) {
      return fallbackOrthopedicReply(message, resetConversationState(language, source))
    }
    return referenceQuestion(language, source,
      referenceHints(current.affectedParts.map(part => part.key), old.affectedParts.map(part => part.key)), !preference)
  }
  if (source.focus_required === true && (specificParts(old).length > 1 || source.scope_focus === true)) {
    if (preference) return focusQuestion(language, source, old)
    if (specificParts(current).length === 1 && !scoped && !hasSeparateDetails(message)) {
      source = resetConversationState(language, source)
      context = { ...source }
      original = ''
    } else if (source.focus_clarifications === 1) {
      return {
        botReply: pickFallback(language,
          'I cannot reliably combine these separate details. Please describe one body part and its symptoms, or contact the clinic for assessment.',
          'Hindi ko maaasahang pagsamahin ang magkahiwalay na detalye. Ilarawan ang isang bahagi ng katawan at mga sintomas nito, o makipag-ugnayan sa clinic para masuri.'),
        newState: resetConversationState(language, source), showChips: [], source: 'fallback',
      }
    } else return focusQuestion(language, { ...source, focus_clarifications: 1 }, old)
  }
  if (specificParts(current).length > 1 && hasSeparateDetails(message)) {
    return focusQuestion(language, { ...source, original_message: clean }, current)
  }
  let safetyCleared = false
  if (source?.stage === 'ASK_SAFETY' && Object.hasOwn(SAFETY_SCREEN_COPY, source.safety_screen)) {
    const screen = source.safety_screen
    if (preference) return safetyQuestion(screen, language, { ...source, language })
    const answer = safetyAnswer(clean)
    if (answer === 'yes') return safetyScreenResult(screen, language, source)
    if (answer === 'no') {
      context.safety_screened = screen
      context.safety_outcome = 'clear'
      delete context.safety_screen
      delete context.safety_clarifications
      safetyCleared = true
    } else if (answer === 'uncertain' || source.safety_clarifications === 1) {
      return safetyScreenResult(screen, language, source, true)
    } else if (!current.primary && !current.affectedParts.length
        && retractSymptoms(original, message) === original) {
      return safetyQuestion(
        screen,
        language,
        { ...source, safety_clarifications: 1 },
        pickFallback(
          language,
          'I could not tell whether that means yes or no. ',
          'Hindi ko matukoy kung oo o wala ang ibig sabihin. ',
        ),
      )
    }
  }
  if (!preference && concernTransition(message, source, current.affectedParts.map(part => part.key),
    old.affectedParts.map(part => part.key), Boolean(current.primary))) {
    const screen = context.safety_screen || context.safety_screened
    if (Object.hasOwn(SAFETY_SCREEN_COPY, screen)) {
      if (['urgent', 'uncertain'].includes(context.safety_outcome)) return safetyScreenResult(screen, language, context, context.safety_outcome === 'uncertain')
      if (context.safety_screen || context.safety_outcome !== 'clear') return safetyQuestion(screen, language, context)
    }
    // Reuse fresh intake so neither old answers nor retry budgets belong to the new location.
    return fallbackOrthopedicReply(message, resetConversationState(language, source))
  }
  const symptomRetracted = retractSymptoms(original, message) !== original
  const uncertaintyUpdate = safetyCleared || preference ? null : followupUncertainty(message, source, classifyDuration)
  const hasAssessmentUpdate = Boolean(
    current.primary
    || current.affectedParts.length
    || classifySeverity(clean)
    || classifyDuration(clean)
    || laterality(message)
    || symptomRetracted
    || conflicts.severity || conflicts.duration
    || deniedOnset(message)
    || statement
    || durationAnswer
    || uncertaintyUpdate
  )
  if (source?.stage === 'GUIDANCE' && !hasAssessmentUpdate && !preference) {
    if (Object.hasOwn(SAFETY_SCREEN_COPY, context.safety_screened) && ['urgent', 'uncertain'].includes(context.safety_outcome)) {
      return safetyScreenResult(context.safety_screened, language, context, context.safety_outcome === 'uncertain')
    }
    return {
      botReply: source.scope_redirected === true ? scopeInvitation(language) : pickFallback(
        language,
        'I still have your previous assessment. What would you like to do next? You can update a symptom, start a new assessment, book an appointment, or view clinic information.',
        'Nasa usapan pa ang naunang assessment. Ano ang gusto mong gawin? Maaari kang magdagdag o magwasto ng sintomas, magsimula ng bagong assessment, magpa-appointment, o tingnan ang impormasyon ng klinika.',
      ),
      newState: { ...source, schema_version: 1, stage: 'GUIDANCE', language, scope_redirected: true },
      showChips: language === 'filipino'
        ? ['Magpa-appointment', 'Bagong sintomas', 'Impormasyon ng klinika', 'Ulit']
        : ['Book appointment', 'Describe new symptoms', 'Clinic info', 'Start over'],
      source: 'fallback',
    }
  }
  if (statement && statement.score !== null) {
    clean = `${statement.score}/10`
    conflicts = detailConflicts(clean)
  }
  if (durationAnswer) {
    clean = affirmedText(durationAnswer.text)
    conflicts = detailConflicts(clean)
    conflicts.duration = durationAnswer.unclear
  }
  const initialOnset = original ? null : initialDuration(message, source.stage, classifyDuration)
  let initialOnsetApplied = false
  if (initialOnset) {
    const head = affirmedText(initialOnset.facts)
    const facts = analyzeOrthopedicSymptoms(head)
    if (facts.affectedParts.length === 1 && !['bone', 'muscle', 'joint'].includes(facts.affectedParts[0].key)
        && facts.primary && !classifyDuration(head) && !hasSeparateDetails(head)) {
      clean = initialOnset.answer.unclear ? head : `${head}. ${initialOnset.answer.text}`
      current = facts
      conflicts = detailConflicts(clean)
      conflicts.duration = initialOnset.answer.unclear
      initialOnsetApplied = true
    }
  }
  const initial = original || initialOnsetApplied ? null : initialScore(message, source.stage)
  if (initial) {
    const head = affirmedText(initial.facts)
    const facts = analyzeOrthopedicSymptoms(head)
    if (facts.affectedParts.length === 1 && !['bone', 'muscle', 'joint'].includes(facts.affectedParts[0].key)
        && facts.primary && !classifySeverity(head) && !hasSeparateDetails(head)) {
      clean = initial.score === null ? head : `${head}. ${initial.score}/10`
      current = facts
      conflicts = detailConflicts(clean)
      if (initial.score === null) conflicts.severity = true
    }
  }
  const combined = original || initialOnsetApplied ? null : initialUncertainty(message, source.stage, classifyDuration)
  if (combined) {
    const head = affirmedText(combined.facts)
    const facts = analyzeOrthopedicSymptoms(head)
    if (facts.affectedParts.length === 1 && !['bone', 'muscle', 'joint'].includes(facts.affectedParts[0].key)
        && facts.primary && !classifySeverity(head) && !classifyDuration(head) && !hasSeparateDetails(head)) {
      clean = head
      current = facts
      conflicts = { ...detailConflicts(head), severity: true, duration: true }
    }
  }
  let uncertaintyUpdateApplied = false
  if (uncertaintyUpdate) {
    const head = affirmedText(uncertaintyUpdate.facts)
    const facts = analyzeOrthopedicSymptoms(head)
    if (old.affectedParts.length === 1 && !['bone', 'muscle', 'joint'].includes(old.affectedParts[0].key)
        && facts.affectedParts.length === 1 && facts.affectedParts[0].key === old.affectedParts[0].key
        && facts.primary && !hasSeparateDetails(head)) {
      clean = head
      current = facts
      conflicts = { ...detailConflicts(head), ...Object.fromEntries(uncertaintyUpdate.fields.map(field => [field, true])) }
      uncertaintyUpdateApplied = true
      if (context.safety_outcome === 'clear') {
        delete context.safety_screened
        delete context.safety_outcome
      }
    }
  }
  const newConcern = current.primary && current.affectedParts.length && old.affectedParts.length
    && current.affectedParts.every((part) => !old.affectedParts.some((previous) => previous.key === part.key))
  if (!safetyCleared && old.affectedParts.length <= 1 && current.affectedParts.every((part) => old.affectedParts.some((previous) => previous.key === part.key))) {
    original = retractSymptoms(original, message)
  }
  const correction = /\b(actually|correction|i meant|pala|ibig kong sabihin)\b/.test(clean)
  const sideOnlyCorrection = correction && laterality(message) && !current.primary
    && current.affectedParts.length > 0 && current.affectedParts.length === old.affectedParts.length
    && current.affectedParts.every((part) => old.affectedParts.some((previous) => previous.key === part.key))
  // A language-only request preserves the complaint and clarification budget.
  if (safetyCleared || preference) {
    context.original_message = original
  } else if (uncertaintyUpdateApplied) {
    original = clean
    context.original_message = clean
  } else if (newConcern || (correction && current.affectedParts.length && !sideOnlyCorrection)) {
    original = clean
    if (newConcern && !correction) context = { schema_version: 1, language, stage: 'ASK_SYMPTOMS', ...(context.preferred_language ? { preferred_language: context.preferred_language } : {}) }
    context.original_message = original
  } else {
    if (!original || (!conflicts.severity && !conflicts.duration)) {
      original = `${original}. ${clean}`.replace(/^\. /, '').slice(-2000)
    }
    context.original_message = original
  }
  const side = laterality(message)
  if (side) context.side = side
  const shortScore = shortPainScore(message, context.stage)
  const scoreText = shortScore === null ? clean : `${shortScore}/10`
  const severity = classifySeverity(scoreText)
  const duration = classifyDuration(clean)
  if (!duration && deniedOnset(message)) {
    delete context.duration
    delete context.duration_uncertain
  }
  for (const field of ['severity', 'duration']) {
    if (conflicts[field]) {
      delete context[field]
      delete context[`${field}_uncertain`]
    }
  }
  if (severity && !conflicts.severity) {
    context.severity = severity
    delete context.severity_uncertain
    delete context.severity_clarifications
  }
  if (duration && !conflicts.duration) {
    context.duration = duration
    delete context.duration_uncertain
    delete context.duration_clarifications
  }
  if (includesAny(clean, UNCERTAIN_ANSWERS)) {
    if (context.stage === 'ASK_SEVERITY' && !conflicts.severity) {
      context.severity_uncertain = true
      delete context.severity_clarifications
    }
    if (context.stage === 'ASK_DURATION' && !conflicts.duration) {
      context.duration_uncertain = true
      delete context.duration_clarifications
    }
  }
  const analysis = analyzeOrthopedicSymptoms(original)
  context.affected_body_parts = analysis.affectedParts.map((part) => part.key)
  const anatomyClarification = anatomyQuestion(original, language)
  if (!analysis.affectedParts.length && (anatomyClarification || /\b(pain|swelling|numbness|stiffness|injury|sprain)\b/.test(analysis.normalized))) return {
    botReply: anatomyClarification || pickFallback(language, 'Which body part is affected? You can also tell me whether it is on the left, right, or both sides.', 'Aling bahagi ng katawan ang apektado? Maaari mong sabihin kung kaliwa, kanan, o magkabilang panig.'),
    newState: { ...context, stage: 'ASK_SYMPTOMS' },
    showChips: anatomyClarification ? anatomyOptions(original, language) : language === 'filipino' ? ['Tuhod', 'Balikat', 'Likod', 'Bukong-bukong'] : ['Knee', 'Shoulder', 'Back', 'Ankle'],
    source: 'fallback',
  }
  if (!analysis.affectedParts.length) return legacyFallbackReply(message, {
    ...context, scope_redirected: source.scope_redirected === true,
  })
  if (!analysis.primary) {
    if (analysis.affectedParts.length) return {
      botReply: pickFallback(language,
        `You mentioned your ${affectedPartText(analysis, language)}. What feels different: pain, swelling, stiffness, numbness, or something else?`,
        `Nabanggit mo ang ${affectedPartText(analysis, language)}. Ano ang nararamdaman: sakit, pamamaga, paninigas, pamamanhid, o iba pa?`),
      newState: { ...context, stage: 'ASK_SYMPTOMS' },
      showChips: language === 'filipino' ? ['Masakit', 'Namamaga', 'Naninigas', 'Namamanhid'] : ['Pain', 'Swelling', 'Stiffness', 'Numbness'], source: 'fallback',
    }
    return legacyFallbackReply(message, context)
  }
  context.care_category = { joint_pain: 'joint', muscle_strain: 'muscle', swelling_injury: 'injury', bone_concern: 'bone', back_neck: 'spine', nerve_concern: 'nerve' }[analysis.primary.key] || 'joint'
  context.symptoms = analysis.primary.matchedTerms
  context.display_label = analysis.primary.label
  if (Object.hasOwn(SAFETY_SCREEN_COPY, context.safety_screened) && ['urgent', 'uncertain'].includes(context.safety_outcome)) {
    return safetyScreenResult(context.safety_screened, language, context, context.safety_outcome === 'uncertain')
  }
  const sideLabel = language === 'filipino' ? { left: 'kaliwang', right: 'kanang', both: 'magkabilang' }[context.side] : context.side
  const body = [sideLabel, affectedPartText(analysis, language)].filter(Boolean).join(' ')
  const acknowledgment = body ? pickFallback(language, `<strong>Affected body part:</strong> ${body}. `, `<strong>Apektadong bahagi:</strong> ${body}. `) : ''
  let severityTransition = ''
  if (!context.severity && !context.severity_uncertain) {
    if (source?.stage === 'ASK_SEVERITY' && !preference) {
      if (!hasAssessmentUpdate) {
        original = originalBeforeMessage
        context.original_message = originalBeforeMessage
      }
      if (source.severity_clarifications === 1) {
        context.severity_uncertain = true
        delete context.severity_clarifications
        severityTransition = pickFallback(
          language,
          'I still could not determine the intensity, so I recorded it as uncertain. ',
          'Hindi ko pa rin matukoy ang tindi, kaya itinala ko muna itong hindi tiyak. ',
        )
      } else {
        context.severity_clarifications = 1
        return {
          botReply: acknowledgment + (ambiguousScore ? SCORE_AMBIGUITY_COPY[language] : pickFallback(
            language,
            "I could not determine the intensity from that answer. Choose Mild, Moderate, or Severe, or enter a pain score from 0 to 10. Choose I don't know if you are unsure.",
            'Hindi ko matukoy ang tindi mula sa sagot na iyon. Piliin ang Banayad, Katamtaman, o Malubha, o magbigay ng pain score na 0 hanggang 10. Piliin ang Hindi ko alam kung hindi ka sigurado.',
          )),
          newState: { ...context, stage: 'ASK_SEVERITY' },
          showChips: language === 'filipino' ? ['Banayad', 'Katamtaman', 'Malubha', 'Hindi ko alam'] : ['Mild', 'Moderate', 'Severe', "I don't know"],
          source: 'fallback',
        }
      }
    } else return {
      botReply: acknowledgment + pickFallback(language, 'How much does this affect movement or daily activities? You can give a pain score from 0 to 10.', 'Gaano naaapektuhan ang paggalaw o araw-araw na gawain? Maaari kang magbigay ng pain score mula 0 hanggang 10.'),
      newState: { ...context, stage: 'ASK_SEVERITY' }, showChips: language === 'filipino' ? ['Banayad', 'Katamtaman', 'Malubha', 'Hindi ko alam'] : ['Mild', 'Moderate', 'Severe', "I don't know"], source: 'fallback',
    }
  }
  if (!context.duration && !context.duration_uncertain) {
    if (source?.stage === 'ASK_DURATION' && !preference) {
      if (!hasAssessmentUpdate) {
        original = originalBeforeMessage
        context.original_message = originalBeforeMessage
      }
      if (source.duration_clarifications === 1) {
        context.duration_uncertain = true
        delete context.duration_clarifications
      } else {
        context.duration_clarifications = 1
        return {
          botReply: acknowledgment + pickFallback(
            language,
            "I could not determine when it started. Choose Today or recent, A few days, or A week or longer, or recurring. Choose I don't know if you are unsure.",
            'Hindi ko matukoy kung kailan ito nagsimula. Piliin ang Ngayon o kamakailan, Ilang araw, o Isang linggo o higit pa, o paulit-ulit. Piliin ang Hindi ko alam kung hindi ka sigurado.',
          ),
          newState: { ...context, stage: 'ASK_DURATION' },
          showChips: language === 'filipino' ? ['Ngayon lang', 'Ilang araw', 'Isang linggo o higit pa', 'Hindi ko alam'] : ['Today', 'A few days', 'A week or longer', "I don't know"],
          source: 'fallback',
        }
      }
    } else return {
      botReply: acknowledgment + severityTransition + pickFallback(language, 'When did this start?', 'Kailan ito nagsimula?'),
      newState: { ...context, stage: 'ASK_DURATION' }, showChips: language === 'filipino' ? ['Ngayon lang', 'Ilang araw', 'Isang linggo o higit pa', 'Hindi ko alam'] : ['Today', 'A few days', 'A week or longer', "I don't know"], source: 'fallback',
    }
  }
  const safetyScreen = safetyScreenFor(context, analysis)
  if (safetyScreen) return safetyQuestion(safetyScreen, language, context, acknowledgment)
  if (mixedTopic) return completedFollowup(mixedTopic, language, context, analysis, requestParts.references)
  if (context.severity_uncertain || context.duration_uncertain) return {
    botReply: acknowledgment + knownDetailSummary(context, language) + pickFallback(language,
      'Some details are uncertain, so I cannot reliably assess the urgency. Please contact a healthcare professional for assessment. Seek immediate help for severe or rapidly worsening symptoms, sudden weakness, or breathing difficulty. You can add or correct details here. This is not a diagnosis.',
      'May hindi tiyak na detalye kaya hindi ko matutukoy nang maaasahan ang urgency. Makipag-ugnayan sa healthcare professional para masuri. Humingi agad ng tulong kung matindi o mabilis lumalala ang sintomas, biglang nanghihina, o hirap huminga. Maaari kang magdagdag o magwasto ng detalye. Hindi ito diagnosis.'),
    newState: { ...context, stage: 'GUIDANCE' },
    showChips: language === 'filipino'
      ? ['Magpa-appointment', 'Bagong sintomas', 'Impormasyon ng klinika', 'Ulit']
      : ['Book appointment', 'Describe new symptoms', 'Clinic info', 'Start over'],
    source: 'fallback',
  }
  return { ...buildFallbackGuidance({ ...context, analysis, originalMessage: original }, clean), newState: { ...context, stage: 'GUIDANCE' }, source: 'fallback' }
}

function legacyFallbackReply(message, conversationState = null) {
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
      newState: resetConversationState(language, conversationState),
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
      newState: resetConversationState(language, conversationState),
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
      botReply: pickFallback(language,
        'Use the booking button below to request an orthopedic consultation. If a symptom summary is available, review it first.',
        'Piliin ang button sa ibaba para magpa-appointment para sa konsultasyong orthopedic. Kung may buod ng sintomas, suriin muna ito.'),
      newState: { ...conversationState, stage, language },
      showChips: [],
      navigateTo: '/appointments',
      error: false,
      source: 'fallback',
    }
  }

  if (includesAny(message, NAVIGATION_PHRASES)) {
    return {
      botReply: 'Select View clinic below for schedules, location, and directions.',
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
      newState: resetConversationState(language, conversationState),
      showChips: language === 'filipino'
        ? ['Masakit ang tuhod', 'Masakit ang likod', 'Napilay']
        : ['Knee pain', 'Back pain', 'Twisted ankle', 'Shoulder pain'],
      navigateTo: null,
      error: false,
      source: 'fallback',
    }
  }


  const redirected = conversationState?.scope_redirected === true
  return {
    botReply: redirected
      ? scopeInvitation(language)
      : pickFallback(language,
        'I can help with orthopedic symptoms, but not unrelated topics. Ask me about joint, muscle, bone, back, or neck concerns.',
        'Orthopedic concerns lang ang sakop ko. Tanungin mo ako tungkol sa orthopedia, gaya ng masakit na tuhod, kalamnan, o likod.'),
    newState: {
      schema_version: 1, stage: 'ASK_SYMPTOMS', language, scope_redirected: true,
      ...(['english', 'filipino'].includes(conversationState?.preferred_language)
        ? { preferred_language: conversationState.preferred_language } : {}),
    },
    showChips: language === 'filipino'
      ? ['Masakit ang tuhod', 'Masakit ang likod', 'Napilay']
      : ['Knee pain', 'Back pain', 'Twisted ankle'],
    navigateTo: null,
    error: false,
    source: 'fallback',
  }
}

function usableChatResponse(data) {
  const state = data?.state
  return data && typeof data.reply === 'string' && data.reply.trim().length > 0
    && state && typeof state === 'object' && !Array.isArray(state)
    && state.schema_version === 1
    && ['ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE'].includes(state.stage)
    && ['english', 'filipino'].includes(state.language)
    && typeof data.is_emergency === 'boolean'
    && (data.is_urgent === undefined || typeof data.is_urgent === 'boolean')
    && (data.chips === undefined || (Array.isArray(data.chips) && data.chips.every((chip) => typeof chip === 'string')))
    && (data.navigate_to == null || ['/appointments', '/map'].includes(data.navigate_to))
}

export async function sendMessageToAPI(message, conversationState = null, { signal } = {}) {
  if (signal?.aborted) throw new DOMException('Chat turn canceled', 'AbortError')
  const local = fallbackOrthopedicReply(message, conversationState)
  if (local.isEmergency || local.isUrgent) return local
  const browserIsOffline = typeof navigator !== 'undefined' && !navigator.onLine
  if (browserIsOffline || Date.now() < backendUnavailableUntil) {
    return local
  }

  const controller = new AbortController()
  const cancelRequest = () => controller.abort()
  signal?.addEventListener('abort', cancelRequest, { once: true })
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
    if (signal?.aborted) throw new DOMException('Chat turn canceled', 'AbortError')
    if (controller.signal.aborted || !usableChatResponse(data)) {
      throw new Error('Invalid or expired chat response')
    }

    return {
      botReply: data.reply,
      newState: data.state,
      showChips: data.chips || [],
      navigateTo: data.navigate_to || null,
      error: false,
      source: 'flask',
      isEmergency: Boolean(data.is_emergency),
      isUrgent: data.is_urgent === true,
    }
  } catch {
    // Leaving/resetting a conversation is not evidence that the API is unavailable.
    if (signal?.aborted) throw new DOMException('Chat turn canceled', 'AbortError')
    backendUnavailableUntil = Date.now() + BACKEND_RETRY_DELAY_MS
    console.info('Using local orthopedic guidance: the API response was unavailable or invalid.')
    return local
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', cancelRequest)
  }
}
