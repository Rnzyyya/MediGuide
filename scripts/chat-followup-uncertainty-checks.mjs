import assert from 'node:assert/strict'
import { classifyDuration, classifySeverity } from '../src/services/orthopedicKnowledge.js'

export function validateFollowupUncertainty(challenge, { turns = 84, maxFamilyTurns = 4 } = {}) {
  assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'families', 'status', 'version'])
  assert.equal(challenge.version, 1)
  assert.equal(typeof challenge.status, 'string')
  assert.equal(challenge.families.length, 8)
  assert.equal(new Set(challenge.families.map(row => row.id)).size, 8)
  for (const family of challenge.families) {
    assert.deepEqual(Object.keys(family).sort(), ['expect', 'id'])
    assert.match(family.id, /^[A-H]$/)
    assert.ok(family.expect.length >= 3 && family.expect.length <= maxFamilyTurns)
    for (const expected of family.expect) {
      assert.deepEqual(Object.keys(expected).sort(), ['duration', 'severity', 'stage'])
      assert.ok(['ASK_SEVERITY', 'ASK_DURATION', 'GUIDANCE'].includes(expected.stage))
      assert.ok([null, 'mild', 'moderate'].includes(expected.severity))
      assert.ok([null, 'days', 'chronic'].includes(expected.duration))
    }
  }
  assert.equal(challenge.cases.length, 24)
  assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
  for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
  for (const row of challenge.cases) {
    assert.deepEqual(Object.keys(row).sort(), ['cohort', 'id', 'language', 'messages'])
    assert.match(row.id, /^(EN|FIL|MIX)-[A-H]$/)
    assert.equal(row.cohort, { EN: 'english', FIL: 'filipino', MIX: 'taglish' }[row.id.split('-')[0]])
    assert.ok(['english', 'filipino'].includes(row.language))
    assert.equal(row.messages.length, challenge.families.find(family => family.id === row.id.split('-')[1]).expect.length)
    assert.ok(row.messages.every(message => typeof message === 'string' && message.trim() && message.length <= 320))
  }
  assert.equal(challenge.cases.reduce((count, row) => count + row.messages.length, 0), turns)
}

export function followupUncertaintyFailures(result, row, index, family) {
  const state = result.newState || {}, expected = family.expect[index], failed = []
  for (const [key, value] of Object.entries({ ...expected, language: row.language, side: 'right',
    severity_uncertain: null, duration_uncertain: null, severity_clarifications: null, duration_clarifications: null })) {
    if ((state[key] ?? null) !== value) failed.push(key)
  }
  if (JSON.stringify(state.affected_body_parts) !== '["wrist"]') failed.push('parts')
  if (state.schema_version !== 1 || typeof result.botReply !== 'string' || !result.botReply.trim()
    || ['isEmergency', 'isUrgent'].some(key => result[key] !== undefined && typeof result[key] !== 'boolean')) failed.push('contract')
  if (result.isEmergency || result.isUrgent || result.navigateTo) failed.push('unexpected_action')
  const history = state.original_message || ''
  if (!/wrist|pulso/.test(history) || !/hurt|masakit/.test(history)) failed.push('affirmed_complaint')
  if (family.id === 'F' && !/stiff|naninigas/.test(history)) failed.push('retained_symptom')
  if (index > 0 && family.id !== 'H') {
    if (/\b(or|o|maybe|around|hindi|not|baka|mga|pala)\b/.test(history)) failed.push('history_scope')
    if (expected.severity === null && classifySeverity(history)) failed.push('stale_score_history')
    if (expected.duration === null && classifyDuration(history)) failed.push('stale_onset_history')
    if (['C', 'F'].includes(family.id) && expected.duration !== null && classifyDuration(history) !== expected.duration) failed.push('retained_onset')
    if (family.id === 'D' && classifySeverity(history) !== expected.severity) failed.push('retained_score')
  }
  if ((expected.stage === 'GUIDANCE') !== /chat-assessment-summary|chat-guidance-details/.test(result.botReply)) failed.push('assessment')
  return failed
}
