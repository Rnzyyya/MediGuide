import copy from '../../backend/data/chat_followup_copy.json' with { type: 'json' }

const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]))

export function followupIntent(message) {
  const value = String(message || '').toLowerCase().trim().replace(/\s+/g, ' ')
  return Object.entries(copy.patterns).find(([, pattern]) => new RegExp(pattern).test(value))?.[0] || null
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
