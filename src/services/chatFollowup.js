import copy from '../../backend/data/chat_followup_copy.json' with { type: 'json' }

const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]))

export function followupIntent(message) {
  if (String(message || '').length > 2000) return null
  const value = String(message || '').toLowerCase().trim().replace(/\s+/g, ' ')
  return Object.entries(copy.patterns).find(([, pattern]) => new RegExp(pattern).test(value))?.[0] || null
}

export function followupRequest(message) {
  const raw = String(message || '')
  if (raw.length > 2000) return null
  const value = raw.trim()
  const questionDetails = (clause) => {
    const topic = followupIntent(clause)
    if (topic) return { topic }
    const match = clause.toLowerCase().trim().replace(/\s+/g, ' ').match(new RegExp(copy.body_reference))
    const qualifiedTopic = match && followupIntent(match[1])
    return qualifiedTopic ? { topic: qualifiedTopic, reference: match[2] } : null
  }
  const direct = questionDetails(value)
  if (direct) return { topic: direct.topic, question: value, facts: '', ...(direct.reference ? { references: [direct.reference] } : {}) }
  // Periods inside decimal scores are not sentence boundaries.
  const rawClauses = value.split(/[!?;]+|\.(?=\s|$)/).map((part) => part.trim()).filter(Boolean)
  if (rawClauses.length > 8) return null
  const clauses = []
  const trimConnector = (text) => text.trim().replace(new RegExp(copy.question_connector, 'i'), '').trim()
  for (const clause of rawClauses) {
    if (questionDetails(clause)) { clauses.push(clause); continue }
    const starts = [...clause.matchAll(new RegExp(copy.informal_question_start, 'gi'))].map((match) => match.index)
    if (!starts.length || starts.length > 3) { clauses.push(clause); continue }
    // Every candidate must match a complete known question; never take a partial prefix.
    const candidates = starts.map((start, index) => trimConnector(clause.slice(start, starts[index + 1] ?? clause.length)))
    if (!candidates.every(questionDetails)) { clauses.push(clause); continue }
    const prefix = trimConnector(clause.slice(0, starts[0]))
    if (prefix) clauses.push(prefix)
    clauses.push(...candidates)
  }
  if (clauses.length < 2 || clauses.length > 8) return null
  const questions = clauses.map((question, index) => ({ index, details: questionDetails(question) })).filter((item) => item.details)
  if (!questions.length || questions.length > 3) return null
  const indices = new Set(questions.map((item) => item.index))
  const topics = [...new Set(questions.map((item) => item.details.topic))]
  const references = [...new Set(questions.map((item) => item.details.reference).filter(Boolean))]
  return { topic: topics.length === 1 ? topics[0] : topics,
    question: questions.map((item) => clauses[item.index]).join('? '),
    facts: clauses.filter((_, index) => !indices.has(index)).join('. '),
    ...(references.length ? { references } : {}) }
}

export function referenceMismatchReply(language) {
  return `<p>${escape(copy[language].reference_mismatch)}</p>`
}

export function withGuidanceQuestion(chips, state, language, answeredTopics = []) {
  const choices = Array.isArray(chips) ? [...chips] : []
  if (!choices.length || state?.stage !== 'GUIDANCE'
      || !['mild', 'moderate', 'severe'].includes(state.severity)
      || !['acute', 'days', 'chronic'].includes(state.duration)
      || state.severity_uncertain || state.duration_uncertain || state.safety_screen
      || ['urgent', 'uncertain'].includes(state.safety_outcome)
      || state.focus_required || state.reference_required
      || !Array.isArray(state.affected_body_parts) || state.affected_body_parts.length !== 1) return choices
  const topic = state.severity === 'severe' || state.duration === 'chronic' ? 'seek_care' : 'self_care'
  if ((Array.isArray(answeredTopics) ? answeredTopics : [answeredTopics]).includes(topic)) return choices
  const question = (copy[language] || copy.english).questions[topic]
  return choices.includes(question) ? choices : [choices[0], question, ...choices.slice(1)]
}

export function followupReply(topic, language, body, selfCare, priority, uncertain = false, safetyAdvice = null) {
  const text = copy[language]
  const heading = escape(text.heading.replace('{body}', body))
  let content
  if (uncertain) content = `<p>${escape(text.uncertain)}</p>`
  else {
    const topics = Array.isArray(topic) ? topic : [topic]
    const choices = { self_care: [priority, ...selfCare.slice(0, 3)], avoid: [priority, selfCare[0], text.activity_limit], seek_care: [priority, selfCare.at(-1)] }
    let items = [...new Set(topics.flatMap((name) => choices[name]))].slice(0, 6)
    if (safetyAdvice) items = [...items.filter(item => item !== safetyAdvice).slice(0, 5), safetyAdvice]
    content = `<ul>${items.map((item) => `<li>${escape(item)}</li>`).join('')}</ul>`
  }
  return `<p><strong>${heading}</strong></p>${content}<p><em>${escape(text.disclaimer)}</em></p>`
}
