import catalog from '../../backend/data/chat_anatomy.json' with { type: 'json' }

export const ANATOMY_PARTS = catalog.parts
export const ANATOMY_BY_KEY = Object.fromEntries(ANATOMY_PARTS.map(part => [part.key, part]))
export const ANATOMY_FILIPINO_LABELS = Object.fromEntries(ANATOMY_PARTS.map(part => [part.key, part.filipino.toLowerCase()]))
export const ANATOMY_PATTERN = ANATOMY_PARTS.map(part => part.key).sort((a, b) => b.length - a.length).map(escape).join('|')
const aliasKey = value => value.replace(/[\s-]+/g, ' ')
const aliases = new Map(ANATOMY_PARTS.flatMap(part => [part.key, ...part.aliases, ...part.tl].map(alias => [aliasKey(alias), part.key])))
const aliasPattern = new RegExp(`\\b(?:${[...aliases.keys()].sort((a, b) => b.length - a.length).map(alias => alias.split(' ').map(escape).join('[\\s-]+')).join('|')})\\b`, 'g')

function escape(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }

export function normalizeAnatomy(text) {
  return String(text).toLowerCase()
    .replace(/\b(ng|of(?:[\s-]+my|[\s-]+the)?)[\s-]+(?:(?:left|right|kaliwang|kanang|aking)[\s-]+)+/g, '$1 ')
    .replace(aliasPattern, alias => aliases.get(aliasKey(alias)))
}

export function anatomyParents(parts) {
  return parts.map(key => ANATOMY_BY_KEY[key]?.parent || key)
}

export function anatomyWarningText(text) {
  return normalizeAnatomy(text).replace(new RegExp(`\\b(?:${ANATOMY_PATTERN})\\b`, 'g'), key => ANATOMY_BY_KEY[key].parent)
    .replace(/\b(?:not|no|without|hindi|di|walang)\s+(?:cold|pale|blue|malamig|maputla|nangingitim)\b/g, ' ')
}

export function removeDeniedAnatomy(text) {
  return text.replace(new RegExp(`\\b(?:no|without|denies|walang)\\s+(?:${ANATOMY_PATTERN})\\s+(?:pain|swelling|stiffness|numbness|tingling|weakness)\\b`, 'g'), ' ')
}

export function anatomyQuestion(text, language) {
  const value = String(text).toLowerCase().trim()
  if (!new RegExp(catalog.clarification_symptoms).test(value)
      && !catalog.ambiguous_terms.includes(value)) return null
  const term = catalog.ambiguous_terms.find(term => new RegExp(`\\b${escape(term)}\\b`).test(value))
  return term ? catalog.clarifications[term][language] : null
}

export function anatomyOptions(text, language) {
  const term = catalog.ambiguous_terms.find(term => new RegExp(`\\b${escape(term)}\\b`).test(String(text).toLowerCase()))
  return term ? [...catalog.clarification_choices[term][language]] : []
}
