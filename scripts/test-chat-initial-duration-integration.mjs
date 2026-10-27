import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_initial_duration_integration.json' with { type: 'json' }
import { validateIntegrationChallenge, integrationFailures } from './chat-integration-checks.mjs'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { verifyChatIntegration, fixtureOrigin } from './verify-chat-integration.mjs'

validateIntegrationChallenge(challenge)
assert.equal(challenge.cases.reduce((n, row) => n + row.turns.length, 0), 108)
for (const cohort of ['english', 'filipino', 'taglish']) {
  const turns = challenge.cases.filter(row => row.cohort === cohort).flatMap(row => row.turns)
  assert.equal(turns.length, 36)
  assert.deepEqual(Object.fromEntries(['api', 'unavailable', 'malformed', 'cooldown', 'recovery', 'warning']
    .map(mode => [mode, turns.filter(turn => turn.transport === mode).length])),
  { api: 4, unavailable: 5, malformed: 3, cooldown: 6, recovery: 13, warning: 5 })
  for (const turn of turns) {
    for (const field of ['side', 'severity', 'duration', 'duration_clarifications', 'severity_clarifications']) assert.ok(Object.hasOwn(turn.expect, field))
    for (const field of ['duration_uncertain', 'severity_uncertain', 'assessment', 'feedback', 'navigation']) assert.equal(typeof turn.expect[field], 'boolean')
  }
}

for (const row of challenge.cases) test(`${row.id} fixed initial-duration transport dialogue (fallback)`, () => {
  let state = { preferred_language: row.language }
  for (const [index, turn] of row.turns.entries()) {
    const saved = structuredClone(state)
    const result = reply(turn.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, turn.expect, saved), [], `turn ${index + 1}`)
    state = result.newState
  }
})

test('duration expectations reject misspellings, bool counters and invalid history lists', () => {
  for (const [field, value] of [['duration_clarifications', true], ['duration_clarifications', false],
    ['duration_clarifications', '1'], ['duration_clarifications', 1.5], ['duration_clarifications', 2],
    ['duration_clarifcations', 1], ['duration_uncertain', 1], ['duration_uncertain', 'true'],
    ['duration_uncertain', null], ['original_excludes', []], ['original_contains', 'wrist'],
    ['original_excludes', ['']], ['original_contains', ['wrist', 'wrist']]]) {
    const invalid = structuredClone(challenge)
    invalid.cases[0].turns[0].expect[field] = value
    assert.throws(() => validateIntegrationChallenge(invalid))
  }
  for (const count of [null, 0, 1]) {
    const valid = structuredClone(challenge)
    valid.cases[0].turns[0].expect.duration_clarifications = count
    validateIntegrationChallenge(valid)
  }
})

test('history checks reject denied durations and detect missing affirmed onset', () => {
  const initial = reply(challenge.cases[0].turns[0].message).newState
  const result = reply('two days, not about a week', initial)
  const expected = { original_contains: ['two days'], original_excludes: ['a week'] }
  assert.deepEqual(integrationFailures(result, expected), [])
  const rejected = { ...result, newState: { ...result.newState, original_message: `${result.newState.original_message} a week` } }
  assert.deepEqual(integrationFailures(rejected, expected), ['original_excludes'])
  assert.deepEqual(integrationFailures(result, { original_contains: ['three days'] }), ['original_contains'])
})

test('duration counters and uncertainty checks fail on dropped, reused or malformed state', () => {
  const initial = reply(challenge.cases[0].turns[0].message).newState
  const result = reply('two days or maybe two weeks', initial)
  const expected = { duration_clarifications: 1, duration_uncertain: false }
  assert.deepEqual(integrationFailures(result, expected), [])
  for (const change of [{ duration_clarifications: undefined }, { duration_clarifications: 0 },
    { duration_clarifications: true }, { duration_clarifications: '1' }, { duration_clarifications: 1.5 },
    { duration_uncertain: true }, { duration_uncertain: 1 }, { duration_uncertain: 'false' }]) {
    assert.ok(integrationFailures({ ...result, newState: { ...result.newState, ...change } }, expected).length)
  }
})

test('initial-duration matrix covers fresh intake, same-category history, bounded attempts and safety', () => {
  for (const prefix of ['EN', 'FIL', 'MIX']) {
    const rows = challenge.cases.filter(row => row.id.startsWith(`${prefix}-`))
    assert.equal(rows[0].turns[0].expect.duration_clarifications, null)
    assert.equal(rows[0].turns[2].expect.duration_clarifications, 1)
    assert.ok(rows[0].turns[8].expect.original_contains.some(text => rows[0].turns[8].message.endsWith(text)))
    assert.equal(rows[1].turns[2].expect.duration_uncertain, true)
    assert.equal(rows[1].turns[3].expect.duration_uncertain, false)
    assert.equal(rows[1].turns[6].expect.stage, 'ASK_SEVERITY')
    assert.equal(rows[1].turns[7].expect.severity, 'mild')
    assert.equal(rows[2].turns[4].expect.stage, 'ASK_SAFETY')
    assert.equal(rows[2].turns[6].expect.safety_outcome, 'uncertain')
    assert.equal(rows[2].turns[7].expect.urgent, true)
  }
})

test('initial-duration suite refuses nonlocal origins and inherited suite names before HTTP', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected HTTP') })
  for (const origin of ['https://orthoguide.tech', 'http://localhost:5202', 'http://127.0.0.1:5202/?key=x', 'http://user:pass@127.0.0.1:5202']) assert.throws(() => fixtureOrigin(origin))
  for (const suite of ['constructor', '__proto__', '../../durations']) await assert.rejects(verifyChatIntegration('http://127.0.0.1:5202', 'english', suite))
})

for (const cohort of ['english', 'filipino', 'taglish']) test(`${cohort} initial-duration runner verifies requests and restores globals (mock HTTP)`, async t => {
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
  const result = await verifyChatIntegration('http://127.0.0.1:5202', cohort, 'initial-durations')
  assert.deepEqual(result.failures, [])
  assert.equal(result.passedConversations, 3)
  assert.equal(result.turns, 36)
  assert.equal(result.passedTurns, 36)
  assert.equal(result.requests, 25)
  assert.equal(result.backendResponses, 17)
  assert.equal(result.injectedFailures, 8)
  assert.equal(result.clinicalValidation, false)
  assert.equal(status.mode, 'healthy')
  assert.equal(globalThis.fetch, mock)
  assert.equal(Date.now, clock)
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
})
