import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_partial_reports_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { partialReportFailures, validatePartialReports } from './chat-partial-report-checks.mjs'
import { captureAreaReports } from '../src/services/chatAreaReports.js'

validatePartialReports(challenge)
for (const row of challenge.cases) test(`${row.id} collect only missing per-area details`, () => {
  let state = { preferred_language: row.language }
  const family = challenge.families.find(item => item.id === row.family)
  for (const [index, message] of row.turns.entries()) {
    const saved = structuredClone(state)
    const result = reply(message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(partialReportFailures(result, family.expect[index], row, family, index), [], `${row.id} turn ${index + 1}`)
    state = result.newState
  }
})

test('partial expectations cannot pass with missing, misspelled or malformed checks', () => {
  for (const mutate of [
    value => { delete value.families[0].expect[1].severity },
    value => { value.families[0].expect[1].severty = null },
    value => { value.families[0].expect[1].duration = true },
    value => { value.cases[0].family = 'B' },
    value => { value.cases[0].turns.pop() },
    value => { value.families[0].transports[0] = 'live' },
  ]) {
    const invalid = structuredClone(challenge)
    mutate(invalid)
    assert.throws(() => validatePartialReports(invalid))
  }
})

test('unknown intensity and duration do not leak to the second area', () => {
  for (const [id, location, next, expectedStage, severity, duration] of [
    ['EN-A', 'Hand', 'Discuss Toe', 'ASK_DURATION', 'moderate', undefined],
    ['EN-B', 'Wrist', 'Discuss Knee', 'ASK_SEVERITY', undefined, 'chronic'],
  ]) {
    const row = challenge.cases.find(item => item.id === id)
    let state = reply(row.turns[0], { preferred_language: 'english' }).newState
    state = reply(location, state).newState
    state = reply("I don't know", state).newState
    assert.equal(state.stage, 'GUIDANCE')
    const nextState = reply(next, state).newState
    assert.equal(nextState.stage, expectedStage)
    assert.equal(nextState.severity, severity)
    assert.equal(nextState.duration, duration)
    for (const field of ['severity_uncertain', 'duration_uncertain', 'severity_clarifications', 'duration_clarifications']) assert.equal(nextState[field], undefined)
  }
})

test('later side/intensity answers stay with the current area and early switching starts fresh', () => {
  let state = reply(challenge.cases.find(row => row.id === 'EN-C').turns[0]).newState
  state = reply('Elbow', state).newState
  state = reply('My right elbow hurts 3/10', state).newState
  assert.equal(state.side, 'right')
  const next = reply('Ankle', state).newState
  assert.equal(next.stage, 'ASK_SEVERITY')
  assert.deepEqual(next.affected_body_parts, ['ankle'])
  for (const field of ['side', 'severity', 'duration', 'area_reports']) assert.equal(next[field], undefined)
  assert.match(next.original_message, /stiff/)
  assert.doesNotMatch(next.original_message, /elbow|3\/10|right/)
})

test('warning and unresolved safety still precede incomplete second-area collection', () => {
  const initial = challenge.cases[0].turns[0]
  const choice = reply(initial, { preferred_language: 'english' }).newState
  const active = reply('Hand', choice).newState
  for (const state of [{}, choice, active]) {
    const warning = reply('I cannot breathe', state)
    assert.equal(warning.isEmergency, true)
    assert.equal(warning.newState.area_reports, undefined)
  }
  const pending = reply('Actually my right hand hurts 9/10 today', active).newState
  assert.equal(pending.stage, 'ASK_SAFETY')
  for (const message of ['Toe', 'Discuss Toe', 'Sunod: Daliri ng paa']) {
    const held = reply(message, pending)
    assert.equal(held.newState.stage, 'ASK_SAFETY')
    assert.deepEqual(held.newState.affected_body_parts, ['hand'])
  }
  const urgent = reply('not sure', pending)
  assert.equal(urgent.isUrgent, true)
  assert.equal(urgent.newState.area_reports, undefined)
})

test('language changes and corrections preserve only independently supplied details', () => {
  let state = reply(challenge.cases[0].turns[0], { preferred_language: 'english' }).newState
  state = reply('Hand', state).newState
  state = reply('Filipino please', state).newState
  assert.equal(state.stage, 'ASK_SEVERITY')
  assert.equal(state.duration, 'days')
  state = reply('3/10', state).newState
  state = reply('Actually my right hand hurts 4/10', state).newState
  assert.equal(state.severity, 'moderate')
  const other = reply('Discuss Toe', state).newState
  assert.equal(other.language, 'filipino')
  assert.equal(other.stage, 'ASK_DURATION')
  assert.equal(other.severity, 'moderate')
  assert.equal(other.duration, undefined)
  assert.equal(other.side, 'left')
  assert.doesNotMatch(other.original_message, /4\/10|hand|two days/)
})

test('unsupported partial descriptions still require clarification rather than inferred facts', () => {
  for (const text of [
    'My hand hurts and my toes are stiff 9/10',
    'My hand hurts and my toes are swollen',
    'My hand hurts and my toes are not stiff',
    'My hand hurts and my toes are stiff for two days or two weeks',
    'My hand hurts and my wrist is stiff',
    'My hand hurts and my toes are stiff and my knee hurts',
    'What if my hand hurts and my toes are stiff?',
    'My hand hurts 3/10 or 5/10 and my toes are stiff',
    'My hand hurts for two days 3/10 and my toes are stiff',
    'My back hurts and my toes are stiff',
  ]) assert.equal(captureAreaReports(text), null, text)
})

test('the result checker catches reused detail values, mixed history and malformed flags', () => {
  const row = challenge.cases[0], family = challenge.families[0]
  const choice = reply(row.turns[0], { preferred_language: row.language }).newState
  const result = reply(row.turns[1], choice)
  assert.deepEqual(partialReportFailures(result, family.expect[1], row, family, 1), [])
  for (const [patch, expected] of [[{ severity: 'moderate' }, 'severity'], [{ duration: 'chronic' }, 'duration'],
    [{ original_message: result.newState.original_message + ' toe stiffness' }, 'history_scope']]) {
    assert.ok(partialReportFailures({ ...result, newState: { ...result.newState, ...patch } }, family.expect[1], row, family, 1).includes(expected))
  }
  assert.ok(partialReportFailures({ ...result, isUrgent: 'false' }, family.expect[1], row, family, 1).includes('contract'))
})
