import rules from '../../backend/data/chat_rules.json' with { type: 'json' }

const negation = new RegExp(`\\b${rules.negation_prefix}\\s+${rules.negatable_terms}(?:\\s+(?:and|or|at|o)\\s+${rules.negatable_terms})*\\b`, 'gi')

export function affirmedText(value) {
  let text = String(value || '').toLowerCase().replaceAll('\u2019', "'")
  for (const [alias, replacement] of Object.entries(rules.aliases)) {
    text = text.replace(new RegExp(`\\b${alias}\\b`, 'g'), replacement)
  }
  return text.replace(negation, ' ')
}

export function generalEmergency(text) {
  return rules.emergency_patterns.some((pattern) => new RegExp(pattern).test(affirmedText(text)))
}

export function orthopedicWarning(text, normalized) {
  const raw = affirmedText(text)
  const safety = rules.orthopedic_safety
  if (safety.MENTAL_HEALTH_CRISIS_PHRASES.some((term) => raw.includes(term))) return 'MENTAL_HEALTH_CRISIS'
  if (generalEmergency(raw)) return 'EMERGENCY'
  const combined = `${raw} ${normalized}`
  if (safety.RED_FLAGS.some((term) => combined.includes(term))
      || safety.RED_FLAG_PATTERNS.some((pattern) => new RegExp(pattern).test(combined))) return 'EMERGENCY'
  if (safety.URGENT_PATTERNS.some((pattern) => new RegExp(pattern).test(combined))) return 'URGENT'
  return null
}

export function laterality(text) {
  const value = affirmedText(text).replace(/\b(?:not|hindi|di)\s+(?:the |my |ang )?(?:left|right|kaliwa|kanan)(?:ng)?\b/g, '')
  if (/\b(?:both|bilateral|pareho|magkabilang|dalawang)\b/.test(value)) return 'both'
  const matches = [...value.matchAll(/\b(left|right|kaliwa|kanan)(?:ng)?\b/g)]
  if (!matches.length) return null
  return /^(left|kaliwa)/.test(matches.at(-1)[1]) ? 'left' : 'right'
}
