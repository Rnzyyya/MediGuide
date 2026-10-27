import assert from 'node:assert/strict'
import { classifyDuration, classifySeverity } from '../src/services/orthopedicKnowledge.js'

export function validateConcernTransitions(challenge) {
  assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'families', 'status', 'version'])
  assert.equal(challenge.version, 1)
  assert.equal(typeof challenge.status, 'string')
  assert.equal(challenge.families.length, 8)
  assert.equal(new Set(challenge.families.map(row => row.id)).size, 8)
  for (const family of challenge.families) {
    assert.deepEqual(Object.keys(family).sort(), ['expect', 'id', 'switch_turn', 'target_part'])
    assert.match(family.id, /^[A-H]$/)
    assert.ok(['knee', 'wrist', 'shoulder', 'ankle'].includes(family.target_part))
    assert.ok([1, 2].includes(family.switch_turn))
    assert.ok(family.expect.length >= 3 && family.expect.length <= 4)
    for (const expected of family.expect) {
      assert.deepEqual(Object.keys(expected).sort(), ['duration', 'duration_clarifications', 'severity', 'severity_clarifications', 'stage'])
      assert.ok(['ASK_SEVERITY', 'ASK_DURATION', 'GUIDANCE'].includes(expected.stage))
      assert.ok([null, 'mild', 'moderate'].includes(expected.severity))
      assert.ok([null, 'days', 'chronic'].includes(expected.duration))
      for (const field of ['severity_clarifications', 'duration_clarifications']) assert.ok([null, 1].includes(expected[field]))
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
  assert.equal(challenge.cases.reduce((count, row) => count + row.messages.length, 0), 81)
}

export function concernTransitionFailures(result, row, index, family) {
  const state = result.newState || {}, expected = family.expect[index], switched = index >= family.switch_turn, failed = []
  for (const [key, value] of Object.entries({ ...expected, language: row.language, preferred_language: row.language,
    side: switched ? 'left' : 'right', severity_uncertain: null, duration_uncertain: null })) {
    if ((state[key] ?? null) !== value) failed.push(key)
  }
  const part = switched ? family.target_part : 'wrist'
  if (JSON.stringify(state.affected_body_parts) !== JSON.stringify([part])) failed.push('parts')
  if (state.schema_version !== 1 || typeof result.botReply !== 'string' || !result.botReply.trim()
    || ['isEmergency', 'isUrgent'].some(key => result[key] !== undefined && typeof result[key] !== 'boolean')) failed.push('contract')
  if (result.isEmergency || result.isUrgent || result.navigateTo) failed.push('unexpected_action')
  const history = state.original_message || ''
  if (!/hurt|masakit/.test(history)) failed.push('affirmed_symptom')
  if (switched) {
    if (/\b(right|kanan|kanang|around|maybe|or|o|baka|mga)\b/.test(history)
      || (part !== 'wrist' && /\b(wrist|pulso)\b/.test(history))) failed.push('old_or_uncertain_history')
    if ((classifySeverity(history) ?? null) !== expected.severity) failed.push('score_history')
    if ((classifyDuration(history) ?? null) !== expected.duration) failed.push('onset_history')
  }
  if ((expected.stage === 'GUIDANCE') !== /chat-assessment-summary|chat-guidance-details/.test(result.botReply)) failed.push('assessment')
  return failed
}
