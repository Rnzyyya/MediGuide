import assert from 'node:assert/strict'
import { classifySeverity, classifyDuration } from '../src/services/orthopedicKnowledge.js'

export function validateLocationReferences(challenge, { states = 16, turns = 102, maxMessages = 5 } = {}) {
  assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'families', 'states', 'status', 'version'])
  assert.equal(challenge.version, 1)
  assert.equal(typeof challenge.status, 'string')
  assert.equal(Object.keys(challenge.states).length, states)
  for (const value of Object.values(challenge.states)) {
    assert.deepEqual(Object.keys(value).sort(), ['duration', 'parts', 'pending', 'queued', 'severity', 'side', 'stage'])
    assert.ok(['GUIDANCE', 'ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_DURATION'].includes(value.stage))
    assert.ok([null, 'mild', 'moderate'].includes(value.severity))
    assert.ok([null, 'days', 'chronic'].includes(value.duration))
    assert.ok([null, 'left', 'right'].includes(value.side))
    assert.ok([null, 0, 1].includes(value.pending))
    assert.equal(typeof value.queued, 'boolean')
    assert.ok(Array.isArray(value.parts) && value.parts.every(part => ['wrist', 'knee'].includes(part)))
  }
  assert.equal(challenge.families.length, 8)
  assert.equal(new Set(challenge.families.map(row => row.id)).size, 8)
  for (const family of challenge.families) {
    assert.deepEqual(Object.keys(family).sort(), ['expect', 'id'])
    assert.match(family.id, /^[A-H]$/)
    assert.ok(family.expect.length >= 3 && family.expect.length <= maxMessages)
    assert.ok(family.expect.every(name => Object.hasOwn(challenge.states, name)))
  }
  assert.equal(challenge.cases.length, 24)
  assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
  for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
  for (const row of challenge.cases) {
    assert.deepEqual(Object.keys(row).sort(), ['cohort', 'id', 'language', 'messages'])
    assert.match(row.id, /^(EN|FIL|MIX)-[A-H]$/)
    assert.equal(row.cohort, { EN: 'english', FIL: 'filipino', MIX: 'taglish' }[row.id.split('-')[0]])
    assert.ok(['english', 'filipino'].includes(row.language))
    assert.equal(row.messages.length, challenge.families.find(f => f.id === row.id.split('-')[1]).expect.length)
    assert.ok(row.messages.every(message => typeof message === 'string' && message.trim() && message.length <= 240))
  }
  assert.equal(challenge.cases.reduce((count, row) => count + row.messages.length, 0), turns)
}

export function locationReferenceFailures(result, row, index, challenge) {
  const family = challenge.families.find(f => f.id === row.id.split('-')[1])
  const expected = challenge.states[family.expect[index]], state = result.newState || {}, failed = []
  for (const [key, value] of Object.entries({ stage: expected.stage, severity: expected.severity, duration: expected.duration,
    side: expected.side, language: row.language, preferred_language: row.language,
    severity_uncertain: null, duration_uncertain: null, severity_clarifications: null, duration_clarifications: null })) {
    if ((state[key] ?? null) !== value) failed.push(key)
  }
  if (JSON.stringify(state.affected_body_parts || []) !== JSON.stringify(expected.parts)) failed.push('parts')
  const pending = state.location_reference
  if ((pending?.attempts ?? null) !== expected.pending) failed.push('pending')
  if (state.schema_version !== 1 || typeof result.botReply !== 'string' || !result.botReply.trim()) failed.push('contract')
  if (result.isEmergency || result.isUrgent || result.navigateTo) failed.push('unexpected_action')
  if (expected.pending !== null) {
    if (!pending || Object.keys(pending).sort().join(',') !== 'attempts,before,candidate'
      || !/wrist|pulso/.test(pending.before || '') || /knee|tuhod/.test(pending.before || '')
      || !/knee|tuhod/.test(pending.candidate || '') || /wrist|pulso/.test(pending.candidate || '')) failed.push('pending_scope')
    if (state.original_message || state.symptoms || state.care_category || state.area_reports) failed.push('unconfirmed_facts')
    if ((result.showChips || []).length !== 2 || !/moved|Lumipat/.test(result.botReply)) failed.push('relationship_question')
  } else {
    if (pending) failed.push('pending_leak')
    const history = state.original_message || ''
    if (expected.parts.length === 1) {
      const knee = expected.parts[0] === 'knee'
      if (!(knee ? /knee|tuhod/ : /wrist|pulso/).test(history)
        || (knee ? /wrist|pulso/ : /knee|tuhod/).test(history)) failed.push('history_location')
      if (/\b(around|maybe|or|o|baka|mga)\b/.test(history)) failed.push('uncertain_history')
      if ((classifySeverity(history) ?? null) !== expected.severity) failed.push('score_history')
      if ((classifyDuration(history) ?? null) !== expected.duration) failed.push('onset_history')
    } else if (history) failed.push('cancelled_history')
  }
  if (Boolean(state.area_reports) !== expected.queued) failed.push('queue')
  if (expected.queued) {
    const reports = state.area_reports || {}
    if (reports.active !== 'knee' || reports.reports?.length !== 2
      || !/wrist|pulso/.test(reports.reports[0]) || !/3\/10/.test(reports.reports[0])
      || !/knee|tuhod/.test(reports.reports[1]) || /\b(around|maybe|or|o|baka|mga)\b/.test(reports.reports[1])) failed.push('queue_scope')
  }
  if ((expected.stage === 'GUIDANCE') !== /chat-assessment-summary|chat-guidance-details/.test(result.botReply)) failed.push('assessment')
  return failed
}
