import copy from '../../backend/data/chat_display_copy.json' with { type: 'json' }
import { ANATOMY_FILIPINO_LABELS } from './chatAnatomy.js'

export const FILIPINO_CONCERN_HEADING = copy.filipino.concern_heading

export function localizedConcernLabel(value, language) {
  if (language !== 'filipino' || typeof value !== 'string') return value
  const normalized = value.toLowerCase()
  const labels = copy.filipino.concerns
  if (Object.hasOwn(labels, normalized)) return labels[normalized]
  // The NLP renderer appends this suffix only to known body concern labels.
  if (normalized.endsWith(' injury concern')) {
    const base = `${normalized.slice(0, -' injury concern'.length)} concern`
    if (Object.hasOwn(labels, base) && labels[base].startsWith('Concern sa ')) {
      return `Concern sa injury sa ${labels[base].slice('Concern sa '.length)}`
    }
  }
  return value
}

export function localizedSymptomLabel(value, language) {
  if (language !== 'filipino' || typeof value !== 'string') return value
  const normalized = value.toLowerCase()
  const { symptoms } = copy.filipino
  const bodies = { ...ANATOMY_FILIPINO_LABELS, ...copy.filipino.body_parts }
  if (Object.hasOwn(symptoms, normalized)) return symptoms[normalized]
  for (const [symptom, label] of Object.entries(symptoms)) {
    if (!normalized.endsWith(` ${symptom}`)) continue
    const body = normalized.slice(0, -(symptom.length + 1))
    if (Object.hasOwn(bodies, body)) return `${label} sa ${bodies[body]}`
  }
  return value
}
