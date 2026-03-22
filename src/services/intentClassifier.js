// Intent classifier using weighted keyword matching with synonym expansion
// Input: natural text
// Output: { intent, confidence, extractedSymptoms, severity, duration }

import { SYNONYM_MAP, BODY_SYMPTOM_MAP } from './synonymMap'

// Primary keywords get 1.5x multiplier, secondary get 1.0x
const INTENT_SEEDS = {
  respiratory: {
    primary: ['cough', 'shortness of breath', 'difficulty breathing', 'wheezing', 'phlegm'],
    secondary: ['chest tightness', 'runny nose', 'congestion', 'sore throat'],
  },
  gastrointestinal: {
    primary: ['stomach ache', 'nausea', 'vomiting', 'diarrhea', 'abdominal pain'],
    secondary: ['constipation', 'bloating', 'indigestion', 'heartburn'],
  },
  neurological: {
    primary: ['headache', 'migraine', 'dizziness', 'vertigo', 'seizure'],
    secondary: ['numbness', 'tingling', 'confusion', 'fainting', 'blurred vision'],
  },
  musculoskeletal: {
    primary: ['back pain', 'joint pain', 'muscle ache', 'sprain', 'neck pain'],
    secondary: ['swelling', 'stiffness', 'cramp', 'weakness'],
  },
  dermatological: {
    primary: ['rash', 'itching', 'hives', 'blisters'],
    secondary: ['redness', 'swelling', 'dry skin', 'lesion', 'bruise'],
  },
  mental_health: {
    primary: ['anxiety', 'depression', 'panic attack', 'insomnia'],
    secondary: ['stress', 'fatigue', 'mood swings', 'hopeless', 'overwhelmed'],
  },
  fever_infection: {
    primary: ['fever', 'chills', 'high temperature'],
    secondary: ['sweating', 'body ache', 'malaise', 'loss of appetite'],
  },
  emergency: {
    primary: ['chest pain', 'heart attack', "can't breathe", 'stroke', 'unconscious', 'suicidal'],
    secondary: ['unresponsive', 'severe bleeding', 'poisoning', 'overdose'],
  },
}

const PRIMARY_WEIGHT = 1.5
const SECONDARY_WEIGHT = 1.0
const CONFIDENCE_THRESHOLD = 0.15
const MIN_MATCH_CONFIDENCE = 0.2
// Scoring denominator — 2 primary hits (3.0) yields ~0.86 confidence
const SCORE_SCALE = 3.5

// Conjunction tokens for splitting multi-symptom input
const CONJUNCTIONS = /\b(and|also|plus|as well as)\b/i

const NEGATORS = ['no', 'not', "don't", 'dont', "doesn't", 'doesnt', 'never', 'without']

const normalize = (text) => {
  return text
    .toLowerCase()
    .replace(/[.,!?;:()"\[\]\/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const tokenize = (text) => normalize(text).split(' ').filter(Boolean)

/**
 * Expand text by appending synonym targets so keyword matching can find them.
 */
const synonymExpand = (text) => {
  let expanded = text
  const sortedKeys = Object.keys(SYNONYM_MAP).sort((a, b) => b.length - a.length)
  sortedKeys.forEach((key) => {
    if (expanded.includes(key)) {
      expanded += ' ' + SYNONYM_MAP[key].join(' ')
    }
  })
  return expanded
}

/**
 * Map body-part mentions + pain verbs to canonical symptoms.
 * e.g. "head hurts" → appends "headache migraine"
 */
const expandBodyPartSymptoms = (text) => {
  let extra = ''
  const hasSymptomVerb = /\b(hurt|hurts|hurting|ache|aches|aching|pain|pounding|throbbing|sore)\b/.test(text)
  Object.entries(BODY_SYMPTOM_MAP).forEach(([part, symptoms]) => {
    if (new RegExp(`\\b${part}\\b`).test(text) && hasSymptomVerb) {
      extra += ' ' + symptoms.join(' ')
    }
  })
  return text + extra
}

/**
 * Remove negated tokens from the text before expansion.
 * Marks tokens within 3 positions after a negator as negated,
 * then returns clean text with negated and negator tokens removed.
 */
const removeNegated = (text) => {
  const tokens = tokenize(text)
  const negatedIndices = new Set()

  tokens.forEach((token, i) => {
    if (NEGATORS.includes(token)) {
      for (let j = i + 1; j < Math.min(tokens.length, i + 4); j++) {
        negatedIndices.add(j)
      }
    }
  })

  const cleanTokens = tokens.filter((t, i) => !negatedIndices.has(i) && !NEGATORS.includes(t))
  return cleanTokens.join(' ')
}

/**
 * Check if a seed phrase matches anywhere in the expanded text (substring match).
 */
const phraseMatchesText = (phrase, expandedText) => {
  if (expandedText.includes(phrase)) return true
  const phraseTokens = tokenize(phrase)
  const textTokens = new Set(tokenize(expandedText))
  return phraseTokens.every((t) => textTokens.has(t))
}

/**
 * Score a single clause against all intents.
 * Negated tokens are removed before synonym/body-part expansion.
 */
const scoreClause = (clauseText) => {
  const cleaned = removeNegated(clauseText)
  const expanded = synonymExpand(expandBodyPartSymptoms(cleaned))
  const intentScores = {}
  const extracted = new Set()

  Object.entries(INTENT_SEEDS).forEach(([intent, { primary, secondary }]) => {
    let score = 0

    primary.forEach((phrase) => {
      if (phraseMatchesText(phrase, expanded)) {
        score += PRIMARY_WEIGHT
        extracted.add(phrase)
      }
    })

    secondary.forEach((phrase) => {
      if (phraseMatchesText(phrase, expanded)) {
        score += SECONDARY_WEIGHT
        extracted.add(phrase)
      }
    })

    intentScores[intent] = Math.min(1, score / SCORE_SCALE)
  })

  return { intentScores, extracted }
}

const scoreIntent = (text) => {
  const normalizedFull = normalize(text)
  if (!normalizedFull || tokenize(normalizedFull).length === 0) {
    return { intent: 'unknown', confidence: 0, extractedSymptoms: [], severity: null, duration: null }
  }

  // Split on conjunctions for multi-symptom handling
  const clauses = normalizedFull.split(CONJUNCTIONS).filter((c) => c.trim() && !CONJUNCTIONS.test(c.trim()))
  if (clauses.length === 0) clauses.push(normalizedFull)

  // Aggregate scores across all clauses — take the max per intent
  const aggregatedScores = {}
  const allExtracted = new Set()

  clauses.forEach((clause) => {
    const trimmed = clause.trim()
    if (!trimmed) return
    const { intentScores, extracted } = scoreClause(trimmed)
    extracted.forEach((s) => allExtracted.add(s))

    Object.entries(intentScores).forEach(([intent, score]) => {
      aggregatedScores[intent] = Math.max(aggregatedScores[intent] || 0, score)
    })
  })

  // Also score the full text as one unit (catches phrases split across conjunctions)
  const { intentScores: fullScores, extracted: fullExtracted } = scoreClause(normalizedFull)
  fullExtracted.forEach((s) => allExtracted.add(s))
  Object.entries(fullScores).forEach(([intent, score]) => {
    aggregatedScores[intent] = Math.max(aggregatedScores[intent] || 0, score)
  })

  // Find best intent
  let bestIntent = 'unknown'
  let bestScore = 0
  Object.entries(aggregatedScores).forEach(([intent, score]) => {
    if (score > bestScore) {
      bestScore = score
      bestIntent = intent
    }
  })

  // Apply minimum confidence floor if ANY keyword matched
  let confidence = bestScore
  if (allExtracted.size > 0 && confidence < MIN_MATCH_CONFIDENCE) {
    confidence = MIN_MATCH_CONFIDENCE
  }
  confidence = Math.min(1, confidence)

  // If below threshold and no matches, return unknown
  if (confidence < CONFIDENCE_THRESHOLD || allExtracted.size === 0) {
    bestIntent = 'unknown'
    confidence = 0
  }

  // Extract severity and duration
  const severityKeywords = [
    'mild', 'slight', 'a little', 'moderate', 'quite', 'very', 'severe', 'extreme', 'unbearable', 'sharp', 'dull', 'constant', 'intermittent', 'comes and goes'
  ]
  const durationRegex = /(for\s+\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?)|since\s+(yesterday|today|this morning|last night|this evening|this afternoon)|(for\s+a\s+day|for\s+a\s+week|for\s+a\s+month))/i

  const severity = severityKeywords.find((word) => new RegExp(`\\b${word.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text)) || null
  const durationMatch = text.match(durationRegex)
  const duration = durationMatch ? durationMatch[0] : null

  return {
    intent: bestIntent,
    confidence: Number(confidence.toFixed(2)),
    extractedSymptoms: Array.from(allExtracted),
    severity,
    duration,
  }
}

export default {
  scoreIntent,
}
