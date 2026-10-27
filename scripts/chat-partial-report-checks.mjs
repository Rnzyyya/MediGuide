import assert from 'node:assert/strict'
import { ANATOMY_BY_KEY } from '../src/services/chatAnatomy.js'

export function validatePartialReports(challenge) {
  assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'families', 'status', 'version'])
  assert.equal(challenge.version, 1)
  assert.equal(typeof challenge.status, 'string')
  assert.equal(challenge.families.length, 6)
  assert.equal(new Set(challenge.families.map(row => row.id)).size, 6)
  for (const family of challenge.families) {
    assert.deepEqual(Object.keys(family).sort(), ['concerns', 'expect', 'id', 'transports'])
    assert.match(family.id, /^[A-F]$/)
    assert.equal(family.concerns.length, 2)
    assert.notEqual(family.concerns[0].part, family.concerns[1].part)
    for (const concern of family.concerns) {
      assert.deepEqual(Object.keys(concern).sort(), ['kind', 'part'])
      assert.ok(Object.hasOwn(ANATOMY_BY_KEY, concern.part))
      assert.ok(['pain', 'stiffness'].includes(concern.kind))
    }
    assert.equal(family.expect.length, family.transports.length)
    assert.ok(family.expect.length >= 4 && family.expect.length <= 7)
    for (const transport of family.transports) assert.ok(['api', 'unavailable', 'malformed', 'cooldown', 'recovery'].includes(transport))
    for (const [index, expected] of family.expect.entries()) {
      assert.deepEqual(Object.keys(expected).sort(), ['duration', 'parts', 'severity', 'side', 'stage'])
      assert.ok(['ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_DURATION', 'GUIDANCE'].includes(expected.stage))
      assert.ok([null, 'left', 'right', 'both'].includes(expected.side))
      assert.ok([null, 'mild', 'moderate', 'severe'].includes(expected.severity))
      assert.ok([null, 'acute', 'days', 'chronic'].includes(expected.duration))
      assert.ok(Array.isArray(expected.parts) && expected.parts.length === (index === 0 ? 2 : 1))
      assert.equal(new Set(expected.parts).size, expected.parts.length)
      assert.ok(expected.parts.every(part => family.concerns.some(concern => concern.part === part)))
    }
  }
  assert.equal(challenge.cases.length, 18)
  assert.equal(new Set(challenge.cases.map(row => row.id)).size, 18)
  for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 6)
  for (const row of challenge.cases) {
    assert.deepEqual(Object.keys(row).sort(), ['cohort', 'family', 'id', 'language', 'turns'])
    assert.match(row.id, /^(EN|FIL|MIX)-[A-F]$/)
    assert.equal(row.cohort, { EN: 'english', FIL: 'filipino', MIX: 'taglish' }[row.id.split('-')[0]])
    assert.equal(row.family, row.id.split('-')[1])
    assert.ok(['english', 'filipino'].includes(row.language))
    const family = challenge.families.find(item => item.id === row.family)
    assert.equal(row.turns.length, family.expect.length)
    assert.ok(row.turns.every(message => typeof message === 'string' && message.trim() && message.length <= 480))
  }
  assert.equal(challenge.cases.reduce((count, row) => count + row.turns.length, 0), 90)
}

export function partialReportFailures(result, expected, row, family, index) {
  const state = result.newState || {}
  const failures = []
  for (const field of ['stage', 'side', 'severity', 'duration']) if ((state[field] ?? null) !== expected[field]) failures.push(field)
  if (state.language !== row.language) failures.push('language')
  if (JSON.stringify([...(state.affected_body_parts || [])].sort()) !== JSON.stringify([...expected.parts].sort())) failures.push('parts')
  if (result.isEmergency === true || result.isUrgent === true || result.navigateTo) failures.push('unexpected_action')
  if (state.schema_version !== 1 || typeof result.botReply !== 'string' || !result.botReply.trim()
    || ['isEmergency', 'isUrgent'].some(field => result[field] !== undefined && typeof result[field] !== 'boolean')) failures.push('contract')
  if (index === 0) {
    if (state.focus_required !== true || state.area_reports?.active !== null || !Array.isArray(state.area_reports?.reports)
      || state.area_reports.reports.length !== 2) failures.push('pending_reports')
  } else {
    const own = family.concerns.find(item => item.part === expected.parts[0])
    const other = family.concerns.find(item => item.part !== own.part)
    const text = state.original_message || ''
    if (!text.includes(own.part) || text.includes(other.part)) failures.push('history_scope')
    const symptom = own.kind === 'stiffness' ? /stiff|naninigas/ : /hurt|ache|masakit/
    if (!symptom.test(text)) failures.push('symptom')
    if (own.part !== family.expect[1].parts[0] || index === row.turns.length - 1) {
      if (state.area_reports !== undefined) failures.push('completed_queue')
    } else if (state.area_reports?.active !== own.part) failures.push('active_report')
  }
  if (expected.stage === 'GUIDANCE' && !/chat-assessment-summary|chat-guidance-details/.test(result.botReply)) failures.push('assessment')
  return failures
}
