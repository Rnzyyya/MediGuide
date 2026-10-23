import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_scope_paraphrase_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { scopedConcern as scope } from '../src/services/chatScope.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const [prefix, cohort] of [['EN', 'english'], ['FIL', 'filipino'], ['MIX', 'taglish']]) {
  assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
  for (const row of challenge.cases.filter(row => row.cohort === cohort)) assert.ok(row.id.startsWith(`${prefix}-`))
}

test('sentence separators preserve decimals and accept terminal punctuation', () => {
  assert.equal(scope('My knee hurts 4.5/10 for three days.'), null)
  for (const separator of [', ', '. ', '! ', '\n', ' while ', ' whereas ', ' habang ', ' samantalang ']) {
    assert.deepEqual(scope(`My right knee hurts 4.5/10 today${separator}My left knee hurts 4.5/10 today.`), ['knee'])
  }
})

test('commas in one concern and shared predicates do not invent separate details', () => {
  for (const message of ['My knee hurts, 4/10, for three days', 'My knee and elbow hurt 4/10 for three days.']) {
    assert.equal(scope(message), null)
    const result = reply(message)
    assert.equal(result.newState.stage, 'GUIDANCE')
    assert.equal(result.newState.focus_required, undefined)
    assert.equal(result.newState.severity, 'moderate')
    assert.equal(result.newState.duration, 'days')
  }
})

test('question, hypothetical and denied second symptoms stay outside finite scope grammar', () => {
  for (const message of ['What if my knee hurts, my elbow is stiff?', 'My knee hurts. My elbow is stiff?',
    'My knee hurts, my elbow is not stiff', 'Masakit tuhod ko, hindi naninigas siko ko',
    `${' '.repeat(2001)}My knee hurts, my elbow is stiff`]) assert.equal(scope(message), null, message)
})

test('an explicit correction after punctuation focus collects only the selected concern', () => {
  let state = reply('My right knee hurts 7/10 for two weeks, my elbow is stiff 2/10 today').newState
  assert.equal(state.focus_required, true)
  state = reply('Actually my left wrist hurts', state).newState
  assert.equal(state.stage, 'ASK_SEVERITY')
  assert.equal(state.side, 'left')
  for (const field of ['severity', 'duration', 'focus_required']) assert.equal(state[field], undefined)
  state = reply('2', state).newState
  assert.equal(state.stage, 'ASK_DURATION')
  state = reply('today', state).newState
  assert.equal(state.stage, 'GUIDANCE')
  assert.equal(state.severity, 'mild')
  assert.equal(state.duration, 'acute')
  assert.deepEqual(state.affected_body_parts, ['wrist'])
  assert.doesNotMatch(state.original_message, /knee|elbow|7\/10|two weeks|right/)
})

test('repeated conflicting sides stay bounded and language-only changes consume no attempt', () => {
  const message = 'My right knee hurts 4/10 today and my left knee hurts 7/10 for two weeks'
  let state = reply(message).newState
  state = reply(message, state).newState
  assert.equal(state.focus_clarifications, 1)
  const switched = reply('Filipino please', state).newState
  assert.equal(switched.focus_required, true)
  assert.equal(switched.focus_clarifications, 1)
  const final = reply(message, switched)
  assert.equal(final.newState.focus_required, undefined)
  assert.equal(final.newState.original_message, undefined)
  assert.match(final.botReply, /Hindi ko maaasahang/)
  assert.doesNotMatch(final.botReply, /chat-assessment-summary/)
})

test('current warnings and pending safety questions precede punctuation focus', () => {
  assert.equal(reply('My knee hurts, my calf is swollen').isUrgent, true)
  assert.equal(reply('My knee hurts. I cannot breathe').isEmergency, true)
  const pending = reply('My knee is swollen 4/10 for three days').newState
  const followup = reply('My knee hurts, my elbow is stiff', pending)
  assert.equal(followup.newState.stage, 'ASK_SAFETY')
  assert.equal(followup.newState.safety_screen, 'joint_infection')
  assert.equal(followup.newState.focus_required, undefined)
})

test('known typo variants keep locations but no detail payload in a focus question', () => {
  const result = reply('My kenee huurts 7/10 for two weeks, my elbwo is stiff 2/10 today')
  assert.equal(result.newState.focus_required, true)
  assert.deepEqual([...result.newState.affected_body_parts].sort(), ['elbow', 'knee'])
  assert.match(result.newState.original_message, /^(?:knee elbow|elbow knee)$/)
  for (const field of ['side', 'severity', 'duration', 'care_category', 'symptoms']) assert.equal(result.newState[field], undefined)
})

test('finite scope keeps the existing four-clause and input-length bounds', () => {
  assert.equal(scope('My knee hurts, my elbow is stiff, my wrist aches, my ankle hurts').length, 4)
  assert.equal(scope('My knee hurts, my elbow is stiff, my wrist aches, my ankle hurts, my shoulder aches'), null)
})

test('outage focus and a corrected concern never borrow the earlier score or onset', async t => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(console, 'info', () => {})
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; return new Response('{}', { status: 503 }) })
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?scope-paraphrase-transport')
  let state = (await sendMessageToAPI('My knee hurts 7/10 for two weeks, my elbow is stiff 2/10 today')).newState
  assert.equal(state.focus_required, true)
  state = (await sendMessageToAPI('Actually my left wrist hurts', state)).newState
  assert.equal(state.stage, 'ASK_SEVERITY')
  assert.equal(state.severity, undefined)
  assert.equal(state.duration, undefined)
  assert.equal(state.side, 'left')
  assert.equal(calls, 1)
  assert.equal((await sendMessageToAPI('My knee hurts. I cannot breathe', state)).isEmergency, true)
  assert.equal(calls, 1)
})
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cohort', 'expect', 'id', 'language', 'message', 'setup'])
  assert.match(row.id, /^(EN|FIL|MIX)-[1-8]$/)
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(Array.isArray(row.setup) && row.setup.length <= 1)
  for (const message of [...row.setup, row.message]) assert.ok(typeof message === 'string' && message.trim() && message.length <= 2000)
  const e = row.expect
  assert.deepEqual(Object.keys(e).sort(), ['assessment', 'duration', 'emergency', 'focus_required', 'language', 'parts', 'severity', 'side', 'stage', 'urgent'])
  assert.equal(e.language, row.language)
  assert.ok(['ASK_SYMPTOMS', 'ASK_SEVERITY', 'GUIDANCE'].includes(e.stage))
  assert.ok([null, 'moderate'].includes(e.severity) && [null, 'days'].includes(e.duration) && [null, 'left'].includes(e.side))
  assert.ok(Array.isArray(e.parts) && e.parts.length > 0 && e.parts.every(part => ['knee', 'elbow', 'wrist'].includes(part)))
  for (const field of ['urgent', 'emergency', 'focus_required', 'assessment']) assert.equal(typeof e[field], 'boolean')
  test(`${row.id} multi-concern paraphrase`, () => {
    let state = { preferred_language: row.language }
    for (const message of row.setup) state = reply(message, state).newState
    const saved = structuredClone(state)
    const result = reply(row.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, row.expect), [])
  })
}
