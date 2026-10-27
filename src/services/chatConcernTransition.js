import policy from '../../backend/data/chat_concern_transition.json' with { type: 'json' }
import rules from '../../backend/data/chat_rules.json' with { type: 'json' }
import { laterality } from './chatText.js'

const detail = new RegExp(`\\b(?:${rules.assessment_details.severity_value}|${rules.assessment_details.duration_value})\\b`, 'i')

export function concernTransition(message, source, currentParts, oldParts, hasSignal) {
  if (typeof message !== 'string' || message.length > policy.max_message_characters
    || !source || typeof source !== 'object' || !policy.stages.includes(source.stage)
    || source.focus_required || source.reference_required || hasSignal !== true || !detail.test(message)
    || !Array.isArray(currentParts) || !Array.isArray(oldParts) || currentParts.length !== 1 || oldParts.length !== 1
    || [...currentParts, ...oldParts].some(part => typeof part !== 'string' || ['bone', 'muscle', 'joint'].includes(part))) return false
  const history = source.original_message || source.originalMessage
  if (typeof history !== 'string' || !history.trim() || history.length > policy.max_history_characters) return false
  if (currentParts[0] !== oldParts[0]) return true
  const before = ['left', 'right'].includes(source.side) ? source.side : laterality(history)
  const after = laterality(message)
  return ['left', 'right'].includes(before) && ['left', 'right'].includes(after) && before !== after
}
