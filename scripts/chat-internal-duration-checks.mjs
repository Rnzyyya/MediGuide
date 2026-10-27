import assert from 'node:assert/strict'

export function validateInternalDuration(challenge) {
  assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
  assert.equal(challenge.version, 1)
  assert.equal(typeof challenge.status, 'string')
  assert.equal(challenge.cases.length, 24)
  assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
  for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
  for (const row of challenge.cases) {
    assert.deepEqual(Object.keys(row).sort(), ['affirmed', 'cohort', 'facts', 'id', 'kind', 'language', 'message'])
    assert.match(row.id, /^(EN|FIL|MIX)-[A-H]$/)
    assert.equal(row.cohort, { EN: 'english', FIL: 'filipino', MIX: 'taglish' }[row.id.split('-')[0]])
    assert.ok(['english', 'filipino'].includes(row.language))
    assert.equal(row.kind, row.id.endsWith('H') ? 'estimate' : /-[A-D]$/.test(row.id) ? 'clarify' : 'correction')
    assert.ok(typeof row.message === 'string' && row.message.trim() && row.message.length <= 320)
    assert.ok(typeof row.facts === 'string' && row.facts.includes('3/10') && row.facts.length < row.message.length)
    if (row.kind === 'clarify') assert.equal(row.affirmed, null)
    else assert.ok(typeof row.affirmed === 'string' && row.affirmed.trim())
  }
}

export function internalDurationFailures(result, row, recovered = false) {
  const state = result.newState || {}, clarify = row.kind === 'clarify' && !recovered
  const expected = { stage: clarify ? 'ASK_DURATION' : 'GUIDANCE', side: 'right', severity: 'mild',
    duration: clarify ? null : recovered ? 'acute' : 'days', language: row.language,
    duration_clarifications: null, duration_uncertain: null }
  const failed = Object.entries(expected).filter(([key, value]) => (state[key] ?? null) !== value).map(([key]) => key)
  if (JSON.stringify(state.affected_body_parts) !== '["wrist"]') failed.push('parts')
  if (state.schema_version !== 1 || typeof result.botReply !== 'string' || !result.botReply.trim()
    || ['isEmergency', 'isUrgent'].some(key => result[key] !== undefined && typeof result[key] !== 'boolean')) failed.push('contract')
  if (result.isEmergency || result.isUrgent || result.navigateTo) failed.push('unexpected_action')
  const history = state.original_message || ''
  if (clarify && history !== row.facts) failed.push('uncertain_history')
  if (!clarify && !recovered && row.affirmed && !history.includes(row.affirmed)) failed.push('affirmed_history')
  if ((row.kind !== 'estimate' || recovered) && /weeks?|linggo|not|hindi|maybe|baka/.test(history)) failed.push('rejected_history')
  if (/chat-assessment-summary|chat-guidance-details/.test(result.botReply) === clarify) failed.push('assessment')
  return failed
}
