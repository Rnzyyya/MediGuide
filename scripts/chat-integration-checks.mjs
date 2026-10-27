import assert from 'node:assert/strict'
import { createChatFeedbackContext } from '../src/services/chatFeedback.js'

const choices = {
  stage: ['ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE'],
  language: ['english', 'filipino'], side: [null, 'left', 'right', 'both'],
  severity: [null, 'mild', 'moderate', 'severe'], duration: [null, 'acute', 'days', 'chronic'],
  safety_screen: [null, 'nerve', 'spine', 'injury', 'joint_infection', 'leg_swelling', 'breathing'],
  safety_outcome: [null, 'clear', 'urgent', 'uncertain'],
  reference_clarifications: [null, 1],
  focus_clarifications: [null, 1],
  severity_clarifications: [null, 0, 1],
  duration_clarifications: [null, 0, 1],
}
const booleans = ['urgent', 'emergency', 'reference_required', 'focus_required', 'scope_focus', 'severity_uncertain', 'duration_uncertain', 'assessment', 'feedback', 'navigation']
const preservedFields = ['original_message', 'stage', 'preferred_language', 'side', 'severity', 'duration', 'affected_body_parts',
  'reference_required', 'focus_required', 'scope_focus', 'reference_clarifications', 'focus_clarifications',
  'severity_clarifications', 'duration_clarifications', 'severity_uncertain', 'duration_uncertain',
  'safety_screen', 'safety_screened', 'safety_outcome', 'safety_clarifications']
const fields = [...Object.keys(choices), ...booleans, 'parts', 'contains', 'excludes', 'summary_contains', 'summary_excludes', 'original_contains', 'original_excludes', 'preserves']
export const TRANSPORTS = ['api', 'unavailable', 'malformed', 'cooldown', 'recovery', 'warning']

export function validateIntegrationChallenge(challenge) {
  assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
  assert.equal(challenge.version, 1)
  assert.equal(typeof challenge.status, 'string')
  assert.equal(challenge.cases.length, 9)
  assert.equal(new Set(challenge.cases.map(row => row.id)).size, 9)
  for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 3)
  for (const row of challenge.cases) {
    assert.deepEqual(Object.keys(row).sort(), ['cohort', 'id', 'language', 'turns'])
    assert.match(row.id, /^(EN|FIL|MIX)-[ABC]$/)
    assert.equal(row.cohort, { EN: 'english', FIL: 'filipino', MIX: 'taglish' }[row.id.split('-')[0]], 'Case ID/cohort agreement')
    assert.ok(choices.language.includes(row.language))
    assert.ok(Array.isArray(row.turns) && row.turns.length > 0 && row.turns.length <= 12)
    for (const turn of row.turns) {
      assert.deepEqual(Object.keys(turn).sort(), ['expect', 'message', 'transport'])
      assert.ok(typeof turn.message === 'string' && turn.message.trim() && turn.message.length <= 2000)
      assert.ok(TRANSPORTS.includes(turn.transport))
      assert.ok(turn.expect && typeof turn.expect === 'object' && !Array.isArray(turn.expect))
      for (const field of ['stage', 'parts', 'language', 'urgent', 'emergency']) assert.ok(Object.hasOwn(turn.expect, field), field)
      for (const [field, value] of Object.entries(turn.expect)) {
        assert.ok(fields.includes(field), `Unsupported expectation: ${field}`)
        if (Object.hasOwn(choices, field)) assert.ok(choices[field].includes(value), field)
        else if (booleans.includes(field)) assert.equal(typeof value, 'boolean', field)
        else {
          assert.ok(Array.isArray(value) && (field === 'parts' || value.length > 0), field)
          assert.ok(value.length <= 10 && value.every(item => typeof item === 'string' && item.trim()), field)
          assert.equal(new Set(value).size, value.length, field)
          if (field === 'preserves') assert.ok(value.every(key => preservedFields.includes(key)), field)
        }
      }
    }
  }
}

export function integrationFailures(result, expected, previous = null) {
  const state = result.newState || {}
  const actual = { ...state, parts: state.affected_body_parts || [], urgent: result.isUrgent === true, emergency: result.isEmergency === true,
    reference_required: state.reference_required === true, focus_required: state.focus_required === true,
    scope_focus: state.scope_focus === true, severity_uncertain: state.severity_uncertain === true,
    duration_uncertain: state.duration_uncertain === true }
  const text = String(result.botReply || '').toLowerCase()
  const original = String(state.original_message || '').toLowerCase()
  actual.assessment = /chat-assessment-summary|chat-guidance-details/.test(text)
  actual.feedback = createChatFeedbackContext(state, result.source, result.botReply) !== null
  actual.navigation = Boolean(result.navigateTo)
  const summary = text.match(/<dt>(?:your symptoms|mga sintomas)<\/dt><dd>([^<]*)<\/dd>/)?.[1]
  const failures = Object.entries(expected).filter(([field, value]) => {
    if (field === 'summary_contains') return summary === undefined || !value.every(item => summary.includes(item.toLowerCase()))
    if (field === 'summary_excludes') return summary === undefined || value.some(item => summary.includes(item.toLowerCase()))
    if (field === 'original_contains') return !value.every(item => original.includes(item.toLowerCase()))
    if (field === 'original_excludes') return value.some(item => original.includes(item.toLowerCase()))
    if (field === 'contains') return !value.every(item => text.includes(item.toLowerCase()))
    if (field === 'excludes') return value.some(item => text.includes(item.toLowerCase()))
    if (field === 'parts') return JSON.stringify([...actual.parts].sort()) !== JSON.stringify([...value].sort())
    if (field === 'preserves') return !previous || value.some(key => {
      // Both engines already represent an empty optional symptom string differently.
      if (key === 'original_message' && ['', undefined].includes(state[key]) && ['', undefined].includes(previous[key])) return false
      // Anatomy is a set of locations; engine traversal order is not conversational context.
      if (key === 'affected_body_parts' && Array.isArray(state[key]) && Array.isArray(previous[key])) {
        return JSON.stringify([...state[key]].sort()) !== JSON.stringify([...previous[key]].sort())
      }
      return JSON.stringify(state[key]) !== JSON.stringify(previous[key])
    })
    return (actual[field] ?? null) !== value
  }).map(([field]) => field)
  if (typeof result.botReply !== 'string' || !result.botReply.trim() || state.schema_version !== 1
      || !choices.stage.includes(state.stage) || !choices.language.includes(state.language)
      || (state.duration_uncertain !== undefined && typeof state.duration_uncertain !== 'boolean')
      || ['isEmergency', 'isUrgent'].some(field => result[field] !== undefined && typeof result[field] !== 'boolean')) {
    failures.push('response_contract')
  }
  return failures
}
