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
  const topic = followupIntent(value)
  if (topic) return { topic, question: value, facts: '' }
  // Periods inside decimal scores are not sentence boundaries.
  const clauses = value.split(/[!?;]+|\.(?=\s|$)/).map((part) => part.trim()).filter(Boolean)
  if (clauses.length < 2 || clauses.length > 8) return null
  const questions = clauses.map((question, index) => ({ index, topic: followupIntent(question) })).filter((item) => item.topic)
  if (questions.length !== 1) return null
  const question = questions[0]
  return { topic: question.topic, question: clauses[question.index], facts: clauses.filter((_, index) => index !== question.index).join('. ') }
}

export function followupReply(topic, language, body, selfCare, priority, uncertain = false) {
  const text = copy[language]
  const heading = escape(text.heading.replace('{body}', body))
  let content
  if (uncertain) content = `<p>${escape(text.uncertain)}</p>`
  else {
    const items = topic === 'self_care' ? selfCare.slice(0, 3)
      : topic === 'avoid' ? [selfCare[0], text.activity_limit] : [priority, selfCare.at(-1)]
    content = `<ul>${items.map((item) => `<li>${escape(item)}</li>`).join('')}</ul>`
  }
  return `<p><strong>${heading}</strong></p>${content}<p><em>${escape(text.disclaimer)}</em></p>`
}
