import assert from 'node:assert/strict'

const choices = {
  stage: ['ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE'],
  language: ['english', 'filipino'], side: [null, 'left', 'right', 'both'],
  severity: [null, 'mild', 'moderate', 'severe'], duration: [null, 'acute', 'days', 'chronic'],
  safety_screen: [null, 'nerve', 'spine', 'injury', 'joint_infection', 'leg_swelling', 'breathing'],
  safety_outcome: [null, 'clear', 'urgent', 'uncertain'],
}
const booleans = ['urgent', 'emergency', 'reference_required', 'focus_required']
const fields = [...Object.keys(choices), ...booleans, 'parts', 'contains', 'excludes', 'summary_contains', 'summary_excludes']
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
        }
      }
    }
  }
}

export function integrationFailures(result, expected) {
  const state = result.newState || {}
  const actual = { ...state, parts: state.affected_body_parts || [], urgent: result.isUrgent === true, emergency: result.isEmergency === true,
    reference_required: state.reference_required === true, focus_required: state.focus_required === true }
  const text = String(result.botReply || '').toLowerCase()
  const summary = text.match(/<dt>(?:your symptoms|mga sintomas)<\/dt><dd>([^<]*)<\/dd>/)?.[1]
  const failures = Object.entries(expected).filter(([field, value]) => {
    if (field === 'summary_contains') return summary === undefined || !value.every(item => summary.includes(item.toLowerCase()))
    if (field === 'summary_excludes') return summary === undefined || value.some(item => summary.includes(item.toLowerCase()))
    if (field === 'contains') return !value.every(item => text.includes(item.toLowerCase()))
    if (field === 'excludes') return value.some(item => text.includes(item.toLowerCase()))
    if (field === 'parts') return JSON.stringify([...actual.parts].sort()) !== JSON.stringify([...value].sort())
    return (actual[field] ?? null) !== value
  }).map(([field]) => field)
  if (typeof result.botReply !== 'string' || !result.botReply.trim() || state.schema_version !== 1
      || !choices.stage.includes(state.stage) || !choices.language.includes(state.language)
      || ['isEmergency', 'isUrgent'].some(field => result[field] !== undefined && typeof result[field] !== 'boolean')) {
    failures.push('response_contract')
  }
  return failures
}
