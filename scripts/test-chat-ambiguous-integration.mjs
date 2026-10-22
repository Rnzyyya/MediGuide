import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_ambiguous_reference_integration.json' with { type: 'json' }
import { validateIntegrationChallenge, integrationFailures } from './chat-integration-checks.mjs'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { verifyChatIntegration } from './verify-chat-integration.mjs'

validateIntegrationChallenge(challenge)
assert.equal(challenge.cases.reduce((n, row) => n + row.turns.length, 0), 60)
for (const cohort of ['english', 'filipino', 'taglish']) {
  const turns = challenge.cases.filter(row => row.cohort === cohort).flatMap(row => row.turns)
  assert.equal(turns.length, 20)
  assert.deepEqual(Object.fromEntries(['api', 'unavailable', 'malformed', 'cooldown', 'recovery', 'warning']
    .map(transport => [transport, turns.filter(turn => turn.transport === transport).length])),
  { api: 9, unavailable: 2, malformed: 1, cooldown: 2, recovery: 3, warning: 3 })
  for (const turn of turns) for (const field of ['assessment', 'feedback', 'navigation']) assert.equal(typeof turn.expect[field], 'boolean')
}

for (const row of challenge.cases) test(`${row.id} vague-reference full conversation`, () => {
  let state = { preferred_language: row.language }
  for (const [index, turn] of row.turns.entries()) {
    const saved = structuredClone(state)
    const result = reply(turn.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, turn.expect, saved), [], `turn ${index + 1}`)
    state = result.newState
  }
})

test('new expectation fields reject typos, empty/duplicate preservation and nonbooleans', () => {
  for (const edit of [
    expected => { expected.preserves = ['duration_clarifcations'] },
    expected => { expected.preserves = [] },
    expected => { expected.preserves = ['original_message', 'original_message'] },
    expected => { expected.preserves = 'original_message' },
    expected => { expected.assessment = 'false' },
    expected => { expected.feedback = 0 },
    expected => { expected.navigation = null },
    expected => { expected.reference_clarifications = true },
    expected => { expected.reference_clarifications = 2 },
    expected => { expected.assesment = false },
  ]) {
    const invalid = structuredClone(challenge)
    edit(invalid.cases[0].turns[0].expect)
    assert.throws(() => validateIntegrationChallenge(invalid))
  }
})

test('preservation fails without prior state and catches changed or dropped fields', () => {
  const state = reply('My knee hurts 4/10').newState
  const result = reply('Is this safe?', state)
  const expect = { preserves: ['original_message', 'duration_clarifications', 'severity'] }
  assert.deepEqual(integrationFailures(result, expect), ['preserves'])
  assert.deepEqual(integrationFailures(result, expect, state), [])
  for (const change of [{ original_message: 'another symptom' }, { duration_clarifications: 1 }, { severity: null }]) {
    assert.deepEqual(integrationFailures({ ...result, newState: { ...result.newState, ...change } }, expect, state), ['preserves'])
  }
  assert.deepEqual(integrationFailures(result, { preserves: ['original_message'] }, { ...state, original_message: null }), ['preserves'])
  const empty = reply('Is this safe?')
  assert.deepEqual(integrationFailures(empty, { preserves: ['original_message'] }, { original_message: '' }), [])
  assert.deepEqual(integrationFailures({ ...empty, newState: { ...empty.newState, original_message: '' } }, { preserves: ['original_message'] }, {}), [])
  assert.deepEqual(integrationFailures(empty, { preserves: ['original_message'] }, { original_message: null }), ['preserves'])
  assert.deepEqual(integrationFailures({ ...empty, newState: { ...empty.newState, original_message: 'new symptom' } }, { preserves: ['original_message'] }, {}), ['preserves'])
})

test('action checks detect assessment, feedback and navigation rather than only stage', () => {
  const assessment = reply('My right knee hurts 4/10 for three days')
  assert.deepEqual(integrationFailures(assessment, { assessment: true, feedback: true, navigation: false }), [])
  assert.deepEqual(integrationFailures(assessment, { assessment: false, feedback: false }), ['assessment', 'feedback'])
  const pure = reply('Is this safe?', assessment.newState)
  assert.deepEqual(integrationFailures(pure, { assessment: false, feedback: false, navigation: false }), [])
  assert.deepEqual(integrationFailures({ ...pure, navigateTo: '/appointments' }, { navigation: false }), ['navigation'])
  assert.deepEqual(integrationFailures({ ...pure, botReply: ' ' }, { assessment: false, feedback: false }), ['response_contract'])
})

test('new suite cannot route an arbitrary or inherited suite name to HTTP', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected HTTP') })
  for (const suite of ['../../live', 'constructor', '__proto__']) {
    await assert.rejects(verifyChatIntegration('http://127.0.0.1:5202', 'english', suite), /declared synthetic suite/)
  }
})

test('ambiguity runner verifies requests, cooldown bypass and restores temporary globals', async t => {
  t.mock.method(console, 'info', () => {})
  const status = { mode: 'healthy', chat_requests: 0, backend_responses: 0, injected_failures: 0 }
  const mock = t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const path = new URL(url).pathname
    if (path === '/_fixture/status') return Response.json(status)
    if (path === '/_fixture') {
      status.mode = new URLSearchParams(init.body).get('mode')
      return new Response(null, { status: 303 })
    }
    assert.equal(path, '/api/chat')
    assert.equal(init.credentials, 'omit')
    status.chat_requests++
    if (status.mode !== 'healthy') {
      status.injected_failures++
      return status.mode === 'unavailable' ? Response.json({}, { status: 503 }) : Response.json({ state: null })
    }
    status.backend_responses++
    const data = JSON.parse(init.body)
    const result = reply(data.message, data.state)
    return Response.json({ reply: result.botReply, state: result.newState, chips: result.showChips,
      is_emergency: Boolean(result.isEmergency), is_urgent: Boolean(result.isUrgent) })
  })
  const clock = Date.now
  const navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const result = await verifyChatIntegration('http://127.0.0.1:5202', 'english', 'ambiguity')
  assert.deepEqual(result.failures, [])
  assert.equal(result.passedConversations, 3)
  assert.equal(result.passedTurns, 20)
  assert.equal(result.requests, 15)
  assert.equal(result.backendResponses, 12)
  assert.equal(result.injectedFailures, 3)
  assert.equal(result.clinicalValidation, false)
  assert.equal(status.mode, 'healthy')
  assert.equal(globalThis.fetch, mock)
  assert.equal(Date.now, clock)
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
})
