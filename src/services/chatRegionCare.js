import policy from '../../backend/data/chat_region_care.json' with { type: 'json' }
import { ANATOMY_PARTS } from './chatAnatomy.js'

const known = new Set(ANATOMY_PARTS.map(part => part.key))
const jointSites = new Set(policy.joint_advice_sites)
const legSites = new Set(policy.leg_sites)

// This selects conservative fallback advice, never a diagnosis or urgency level.
export function regionCare(category, bodyParts, language) {
  if (!['joint', 'joint_pain'].includes(category)) return null
  const parts = bodyParts.filter(part => known.has(part))
  if (!parts.some(part => !jointSites.has(part))) return null
  const copy = policy[language] || policy.english
  return [...copy.guidance, parts.some(part => legSites.has(part)) ? copy.leg_safety : copy.general_safety]
}
