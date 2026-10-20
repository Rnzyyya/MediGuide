import rules from '../../backend/data/chat_education_rules.json' with { type: 'json' }

const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))

export function educationalRequest(message) {
  const raw = String(message || '')
  if (raw.length > 2000) return null
  // Keep decimal scores intact; every remaining clause remains a possible report.
  const clauses = raw.replaceAll('\u2019', "'").split(/[!?;]+|\.(?=\s|$)/)
    .flatMap(clause => clause.split(new RegExp(rules.connector, 'i'))).map(clause => clause.trim()).filter(Boolean)
  if (clauses.length > 8) return null
  const topics = []
  const facts = []
  for (const clause of clauses) {
    const normalized = clause.toLowerCase().replace(/\s+/g, ' ')
    const match = normalized.match(new RegExp(rules.question))
    if (!match || new RegExp(rules.personal).test(match[1])) { facts.push(clause); continue }
    const key = Object.entries(rules.topics).find(([, topic]) => topic.aliases.includes(match[1]))?.[0]
      || (rules.unsupported_terms.includes(match[1]) ? 'unknown' : null)
    if (!key) { facts.push(clause); continue }
    topics.push(key)
  }
  if (!topics.length || topics.length > 2) return null
  return { topics: [...new Set(topics)], facts: facts.join('. ') }
}

export function educationalReply(topics, language) {
  const content = [...new Set(topics)].slice(0, 2).map(key => {
    const topic = rules.topics[key]
    if (!topic) return `<p>${escape(rules.unknown[language])}</p>`
    return `<p><strong>${escape(topic.title)}:</strong> ${escape(topic[language])}</p><p><a href="${escape(topic.source)}" target="_blank" rel="noopener noreferrer">${escape(rules.source_label[language])}</a></p>`
  }).join('')
  return `<p><strong>${escape(rules.heading[language])}</strong></p>${content}<p><em>${escape(rules.disclaimer[language])}</em></p>`
}
