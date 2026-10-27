import assert from 'node:assert/strict'

export function validateInitialUncertainty(challenge) {
  assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
  assert.equal(challenge.version, 1)
  assert.equal(typeof challenge.status, 'string')
  assert.equal(challenge.cases.length, 24)
  assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
  for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
  for (const row of challenge.cases) {
    assert.deepEqual(Object.keys(row).sort(), ['cohort', 'facts', 'final_duration', 'final_severity', 'id', 'kind', 'language', 'messages'])
    assert.match(row.id, /^(EN|FIL|MIX)-[A-H]$/)
    assert.equal(row.cohort, { EN: 'english', FIL: 'filipino', MIX: 'taglish' }[row.id.split('-')[0]])
    assert.ok(['english', 'filipino'].includes(row.language))
    assert.equal(row.kind, row.id.endsWith('G') ? 'duration' : row.id.endsWith('H') ? 'score' : 'combined')
    assert.equal(row.messages.length, row.kind === 'combined' ? 3 : 2)
    assert.ok(row.messages.every(message => typeof message === 'string' && message.trim() && message.length <= 320))
    assert.ok(typeof row.facts === 'string' && row.facts.trim() && !/[0-9]/.test(row.facts))
    assert.equal(row.final_severity, row.id.endsWith('B') ? 'moderate' : 'mild')
    assert.equal(row.final_duration, row.id.endsWith('B') ? 'chronic' : row.id.endsWith('H') ? 'acute' : 'days')
  }
  assert.equal(challenge.cases.reduce((count, row) => count + row.messages.length, 0), 66)
}

export function initialUncertaintyExpectation(row, index) {
  const complete = index === row.messages.length - 1
  return { stage: complete ? 'GUIDANCE' : row.kind === 'duration' || index > 0 ? 'ASK_DURATION' : 'ASK_SEVERITY',
    severity: complete || row.kind === 'duration' || index > 0 ? row.final_severity : null,
    duration: complete || row.kind === 'score' ? row.final_duration : null }
}

export function initialUncertaintyFailures(result, row, index) {
  const state = result.newState || {}, expected = initialUncertaintyExpectation(row, index), failed = []
  for (const [key, value] of Object.entries({ ...expected, side: 'right', language: row.language,
    severity_uncertain: null, duration_uncertain: null, severity_clarifications: null, duration_clarifications: null })) {
    if ((state[key] ?? null) !== value) failed.push(key)
  }
  if (JSON.stringify(state.affected_body_parts) !== '["wrist"]') failed.push('parts')
  if (state.schema_version !== 1 || typeof result.botReply !== 'string' || !result.botReply.trim()
    || ['isEmergency', 'isUrgent'].some(key => result[key] !== undefined && typeof result[key] !== 'boolean')) failed.push('contract')
  if (result.isEmergency || result.isUrgent || result.navigateTo) failed.push('unexpected_action')
  const history = state.original_message || ''
  if (index === 0 && row.kind === 'combined' && history !== row.facts) failed.push('ambiguous_history')
  if (!history.includes(row.facts) || /\b(or|o|maybe|around|hindi|not|baka|mga|pala)\b/.test(history)) failed.push('history_scope')
  if (index > 0 && !history.includes(row.messages[index].toLowerCase())) failed.push('confirmed_history')
  if ((expected.stage === 'GUIDANCE') !== /chat-assessment-summary|chat-guidance-details/.test(result.botReply)) failed.push('assessment')
  return failed
}
