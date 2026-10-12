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
  const value = String(message || '').trim()
  if (value.length > 2000) return null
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
  const clauses = value.split(/[!?;]+|\.(?=\s|$)/).map((part) => part.trim()).filter(Boolean)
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

export function followupReply(topic, language, body, selfCare, priority, uncertain = false) {
  const text = copy[language]
  const heading = escape(text.heading.replace('{body}', body))
  let content
  if (uncertain) content = `<p>${escape(text.uncertain)}</p>`
  else {
    const topics = Array.isArray(topic) ? topic : [topic]
    const choices = { self_care: selfCare.slice(0, 3), avoid: [selfCare[0], text.activity_limit], seek_care: [priority, selfCare.at(-1)] }
    const items = [...new Set(topics.flatMap((name) => choices[name]))].slice(0, 6)
    content = `<ul>${items.map((item) => `<li>${escape(item)}</li>`).join('')}</ul>`
  }
  return `<p><strong>${heading}</strong></p>${content}<p><em>${escape(text.disclaimer)}</em></p>`
}
