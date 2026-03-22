// Conversation state machine with context tracking

export const STATES = {
  GREETING: 'GREETING',
  ASK_SYMPTOMS: 'ASK_SYMPTOMS',
  CLARIFY_SEVERITY: 'CLARIFY_SEVERITY',
  CLARIFY_DURATION: 'CLARIFY_DURATION',
  GIVE_GUIDANCE: 'GIVE_GUIDANCE',
  SUGGEST_FACILITY: 'SUGGEST_FACILITY',
  DONE: 'DONE'
}

const RESTART_PHRASES = [
  'start over', 'restart', 'new symptom', 'different symptom',
  'another symptom', 'reset', 'begin again', 'start again',
]

const SEVERITY_VALUES = {
  mild: ['mild', 'slight', 'a little', 'not that bad', 'minor', 'light', 'konti lang', 'kaunti lang', 'onti lang'],
  moderate: ['moderate', 'medium', 'somewhat', 'average', 'manageable', 'katamtaman'],
  severe: ['severe', 'very', 'extreme', 'bad', 'really bad', 'unbearable', 'sharp', 'intense', 'terrible', 'horrible', 'super', 'matindi', 'grabe', 'sobra'],
}

const DURATION_REGEX = /\b(less\s+than\s+a\s+day|a\s+week\s+or\s+more|for\s+\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?|years?)|since\s+(yesterday|today|this morning|last night|this evening|this afternoon|last week|last month)|for\s+a\s+(day|week|month|few\s+days|couple\s+of\s+days|long\s+time)|\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?|years?)\s*(ago|now|already)?|a\s+(day|week|month|few\s+days)|just\s+(started|now|today)|on\s+and\s+off|comes\s+and\s+goes)\b/i

/**
 * Match raw user input against severity words.
 * Returns the canonical severity ("mild", "moderate", "severe") or null.
 */
export function matchSeverity(text) {
  const normalized = text.toLowerCase().trim()
  for (const [level, words] of Object.entries(SEVERITY_VALUES)) {
    if (words.some((w) => normalized.includes(w))) return level
  }
  return null
}

/**
 * Match raw user input against duration expressions.
 * Returns the matched duration string or null.
 */
export function matchDuration(text) {
  const match = text.match(DURATION_REGEX)
  return match ? match[0] : null
}

export function initializeConversation() {
  return {
    state: STATES.GREETING,
    symptoms: [],
    severity: null,
    duration: null,
    bodyParts: [],
    lowConfidenceCount: 0,
    lastIntent: null,
    collected: {}
  }
}

export function freshSymptomState() {
  return {
    state: STATES.ASK_SYMPTOMS,
    symptoms: [],
    severity: null,
    duration: null,
    bodyParts: [],
    lowConfidenceCount: 0,
    lastIntent: null,
    collected: {}
  }
}

export function isRestartRequest(text) {
  const normalized = text.toLowerCase().trim()
  return RESTART_PHRASES.some((phrase) => normalized.includes(phrase))
}

export function updateConversation(context, { intent, confidence, symptoms, severity, duration, bodyParts }) {
  const next = { ...context }

  if (confidence < 0.15) {
    next.lowConfidenceCount = (next.lowConfidenceCount || 0) + 1
    return next
  }

  next.lowConfidenceCount = 0

  // If state is GIVE_GUIDANCE, SUGGEST_FACILITY, or DONE and new symptoms arrive,
  // reset to a fresh conversation so the flow restarts properly
  if (
    (next.state === STATES.GIVE_GUIDANCE ||
      next.state === STATES.SUGGEST_FACILITY ||
      next.state === STATES.DONE) &&
    symptoms && symptoms.length > 0
  ) {
    const fresh = freshSymptomState()
    fresh.symptoms = [...symptoms]
    fresh.lastIntent = intent
    fresh.state = STATES.CLARIFY_SEVERITY
    if (severity) fresh.severity = severity
    if (duration) fresh.duration = duration
    if (bodyParts) fresh.bodyParts = [...bodyParts]
    return fresh
  }

  // Merge symptoms without duplicates
  const mergedSymptoms = new Set([...next.symptoms, ...(symptoms || [])])
  next.symptoms = Array.from(mergedSymptoms).filter(Boolean)

  if (severity) next.severity = severity
  if (duration) next.duration = duration
  if (bodyParts) {
    next.bodyParts = Array.from(new Set([...next.bodyParts, ...bodyParts]))
  }

  next.lastIntent = intent

  switch (next.state) {
    case STATES.GREETING:
      next.state = STATES.ASK_SYMPTOMS
      break
    case STATES.ASK_SYMPTOMS:
      if (next.symptoms.length) next.state = STATES.CLARIFY_SEVERITY
      break
    case STATES.CLARIFY_SEVERITY:
      if (next.severity) next.state = STATES.CLARIFY_DURATION
      break
    case STATES.CLARIFY_DURATION:
      if (next.duration) next.state = STATES.GIVE_GUIDANCE
      break
    case STATES.GIVE_GUIDANCE:
      next.state = STATES.SUGGEST_FACILITY
      break
    case STATES.SUGGEST_FACILITY:
      next.state = STATES.DONE
      break
    case STATES.DONE:
      break
    default:
      next.state = STATES.ASK_SYMPTOMS
  }

  return next
}
