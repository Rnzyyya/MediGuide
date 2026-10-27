import policy from '../../backend/data/chat_multi_area.json' with { type: 'json' }
import { ANATOMY_BY_KEY, ANATOMY_PATTERN, normalizeAnatomy } from './chatAnatomy.js'
import { requestedLanguage } from './chatText.js'

const supported = key => Object.hasOwn(ANATOMY_BY_KEY, key) && !['general', 'boundary'].includes(ANATOMY_BY_KEY[key].group)
const label = (key, language) => ANATOMY_BY_KEY[key][language === 'filipino' ? 'filipino' : 'label']
const render = (text, key, value) => text.replace(`{${key}}`, value)
const normalized = text => normalizeAnatomy(text.toLowerCase().trim().replace(/\s+/g, ' '))
const nextChip = (key, language) => render(policy.copy[language].next, 'area', label(key, language))

export function validAreaFlow(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).sort().join(',') !== 'active,attempts,parts,phase'
      || !Array.isArray(value.parts) || value.parts.length !== 2
      || !value.parts.every(supported) || new Set(value.parts).size !== 2
      || !['confirm', 'choose', 'active'].includes(value.phase)
      || !Number.isInteger(value.attempts) || value.attempts < 0 || value.attempts > 1
      || (value.phase === 'active' ? !value.parts.includes(value.active) : value.active !== null)) return null
  return { parts: [...value.parts], phase: value.phase, active: value.active, attempts: value.attempts }
}

export function sharedPainPair(message) {
  if (typeof message !== 'string' || message.length > policy.max_characters) return null
  const ambiguous = new RegExp(policy.ambiguous_toe, 'i').test(message)
  const text = normalized(message.replace(new RegExp(policy.ambiguous_toe, 'gi'), 'toes'))
  for (const pattern of policy.pair_patterns) {
    const match = new RegExp(pattern.replaceAll('{part}', ANATOMY_PATTERN)).exec(text)
    if (match && match[1] !== match[2] && [match[1], match[2]].every(supported)
        && ANATOMY_BY_KEY[match[1]].group !== ANATOMY_BY_KEY[match[2]].group) {
      return { parts: [match[1], match[2]], phase: ambiguous ? 'confirm' : 'choose', active: null, attempts: 0 }
    }
  }
  return null
}

function question(flow, language) {
  const copy = policy.copy[language]
  const confirm = flow.phase === 'confirm'
  const areas = flow.parts.map(key => language === 'english' && key === 'toe' ? 'toes' : label(key, language).toLowerCase())
    .join(language === 'filipino' ? ' at ' : ' and ')
  return { kind: 'question', text: confirm ? render(copy.confirm, 'areas', areas) : copy.choose,
    chips: confirm ? [copy.yes, copy.no] : flow.parts.map(key => label(key, language)), flow }
}

export function multiAreaTurn(message, source, language) {
  const flow = validAreaFlow(source.area_flow)
  const text = String(message).trim().toLowerCase().replace(/\s+/g, ' ')
  const selected = flow?.parts.find(key => normalized(text) === key)
  if (source.safety_screen || ['urgent', 'uncertain'].includes(source.safety_outcome)) {
    return source.stage === 'ASK_SAFETY' && flow?.phase === 'active' && selected && selected !== flow.active
      ? { kind: 'hold' } : null
  }
  if (!flow) {
    const fresh = !source.original_message && !source.originalMessage
      && !(Array.isArray(source.symptoms) && source.symptoms.length)
      && [undefined, 'ASK_SYMPTOMS'].includes(source.stage)
      && !source.focus_required && !source.reference_required
    const pair = fresh ? sharedPainPair(message) : null
    return pair ? question(pair, language) : null
  }
  if (flow.phase === 'active') {
    const remaining = flow.parts.find(key => key !== flow.active)
    if (selected === remaining || (source.stage === 'GUIDANCE' && text === nextChip(remaining, language).toLowerCase())) {
      // The second area starts from scratch, never from the first area's history.
      return { kind: 'assess', text: `${remaining} pain`, flow: null }
    }
    return null
  }
  if (requestedLanguage(message)) return question(flow, language)
  if (flow.phase === 'confirm') {
    if (new RegExp(policy.yes).test(text)) return question({ ...flow, phase: 'choose', attempts: 0 }, language)
    if (new RegExp(policy.no).test(text)) return { kind: 'question', text: policy.copy[language].unable, chips: [], flow: null }
  } else if (selected) {
    return { kind: 'assess', text: `${selected} pain`, flow: { ...flow, phase: 'active', active: selected, attempts: 0 } }
  }
  // Do not consume a new complaint, detail-rich correction, or unrelated intent.
  if (!/^(?:yes|yes please|yes po|no|nope|oo|opo|tama|tama po|hindi|hindi po|both|pareho|not sure|hindi ko alam|what|ano)[.!?]?$/.test(text)) return null
  return flow.attempts === 1
    ? { kind: 'question', text: policy.copy[language].unable, chips: [], flow: null }
    : question({ ...flow, attempts: 1 }, language)
}

export function keepAreaFlow(result, source) {
  const stored = validAreaFlow(result.newState?.area_flow)
  const flow = stored || validAreaFlow(source?.area_flow)
  if (result.newState && Object.hasOwn(result.newState, 'area_flow')) {
    const { area_flow: _flow, ...state } = result.newState
    result = { ...result, newState: state }
  }
  if (result.isEmergency || result.isUrgent || result.navigateTo
      || ['urgent', 'uncertain'].includes(result.newState?.safety_outcome)) return result
  if (stored && ['confirm', 'choose'].includes(stored.phase)) return { ...result, newState: { ...result.newState, area_flow: stored } }
  if (flow?.phase !== 'active'
      || result.newState?.focus_required || result.newState?.reference_required
      || result.newState?.affected_body_parts?.length !== 1
      || result.newState.affected_body_parts[0] !== flow.active) return result
  const language = result.newState.language
  const remaining = flow.parts.find(key => key !== flow.active)
  const complete = result.newState.stage === 'GUIDANCE'
  return { ...result, newState: { ...result.newState, area_flow: flow },
    botReply: complete && !result.showChips?.includes(nextChip(remaining, language))
      ? `${result.botReply}<br><br>${render(policy.copy[language].offer, 'area', label(remaining, language).toLowerCase())}` : result.botReply,
    showChips: complete ? [...new Set([nextChip(remaining, language), ...(result.showChips || [])])] : result.showChips }
}
