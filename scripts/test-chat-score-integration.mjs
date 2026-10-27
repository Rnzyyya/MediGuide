import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_score_integration.json' with { type: 'json' }
import { validateIntegrationChallenge, integrationFailures } from './chat-integration-checks.mjs'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { verifyChatIntegration, fixtureOrigin } from './verify-chat-integration.mjs'

validateIntegrationChallenge(challenge)
assert.equal(challenge.cases.reduce((total, row) => total + row.turns.length, 0), 96)
for (const cohort of ['english', 'filipino', 'taglish']) {
  const turns = challenge.cases.filter(row => row.cohort === cohort).flatMap(row => row.turns)
  assert.equal(turns.length, 32)
  assert.deepEqual(Object.fromEntries(['api', 'unavailable', 'malformed', 'cooldown', 'recovery', 'warning']
    .map(mode => [mode, turns.filter(turn => turn.transport === mode).length])),
  { api: 5, unavailable: 4, malformed: 3, cooldown: 7, recovery: 9, warning: 4 })
  for (const turn of turns) {
    for (const field of ['side', 'severity', 'duration', 'severity_clarifications']) assert.ok(Object.hasOwn(turn.expect, field))
    for (const field of ['severity_uncertain', 'assessment', 'feedback', 'navigation']) assert.equal(typeof turn.expect[field], 'boolean')
  }
}

for (const row of challenge.cases) test(`${row.id} fixed score transport dialogue (fallback)`, () => {
  let state = { preferred_language: row.language }
  for (const [index, turn] of row.turns.entries()) {
    const saved = structuredClone(state)
    const result = reply(turn.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, turn.expect, saved), [], `turn ${index + 1}`)
    state = result.newState
  }
})

test('score contract rejects misspelled fields, bool counters and malformed history checks', () => {
  for (const [field, value] of [['severity_clarifications', true], ['severity_clarifications', false],
    ['severity_clarifications', '1'], ['severity_clarifications', 2], ['severity_clarifcations', 1],
    ['severity_uncertain', 1], ['severity_uncertain', 'true'], ['severity_uncertain', null],
    ['original_excludes', []], ['original_contains', 'wrist'], ['original_excludes', ['']],
    ['original_contains', ['wrist', 'wrist']]]) {
    const invalid = structuredClone(challenge)
    invalid.cases[0].turns[0].expect[field] = value
    assert.throws(() => validateIntegrationChallenge(invalid))
  }
})

test('history expectations fail if denied scores return or clear scores disappear', () => {
  const result = reply(challenge.cases[0].turns[0].message)
  assert.deepEqual(integrationFailures(result, { original_contains: ['wrist'], original_excludes: ['5/10'] }), [])
  assert.deepEqual(integrationFailures({ ...result, newState: { ...result.newState, original_message: `${result.newState.original_message} 5/10` } },
    { original_excludes: ['5/10'] }), ['original_excludes'])
  assert.deepEqual(integrationFailures(result, { original_contains: ['3/10'] }), ['original_contains'])
})

test('counter and uncertainty expectations detect dropped or reused attempt budgets', () => {
  const state = reply(challenge.cases[0].turns[0].message).newState
  const result = reply('not around 5/10', state)
  const expected = { severity_clarifications: 1, severity_uncertain: false }
  assert.deepEqual(integrationFailures(result, expected), [])
  for (const change of [{ severity_clarifications: undefined }, { severity_clarifications: 0 },
    { severity_clarifications: true }, { severity_clarifications: '1' }, { severity_clarifications: 1.5 }, { severity_uncertain: true }]) {
    assert.ok(integrationFailures({ ...result, newState: { ...result.newState, ...change } }, expected).length)
  }
})

test('score transport matrix covers bounded uncertainty, language switching, zero and screening', () => {
  for (const prefix of ['EN', 'FIL', 'MIX']) {
    const rows = challenge.cases.filter(row => row.id.startsWith(`${prefix}-`))
    assert.equal(rows[0].turns[2].expect.severity_clarifications, 1)
    assert.equal(rows[1].turns[3].expect.severity_uncertain, true)
    assert.equal(rows[1].turns[4].expect.severity_uncertain, false)
    assert.deepEqual(rows[2].turns[6].expect.original_contains, ['0/10'])
    assert.equal(rows[2].turns[9].expect.safety_outcome, 'uncertain')
    assert.equal(rows[2].turns[9].expect.urgent, true)
  }
})

test('score suite refuses nonlocal origins and inherited suite names before HTTP', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected HTTP') })
  for (const origin of ['https://orthoguide.tech', 'http://localhost:5202', 'http://127.0.0.1:5202/?key=x', 'http://user:pass@127.0.0.1:5202']) assert.throws(() => fixtureOrigin(origin))
  for (const suite of ['constructor', '__proto__', '../../scores']) await assert.rejects(verifyChatIntegration('http://127.0.0.1:5202', 'english', suite))
})

for (const cohort of ['english', 'filipino', 'taglish']) test(`${cohort} score runner verifies transport and restores globals (mock HTTP)`, async t => {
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
  const result = await verifyChatIntegration('http://127.0.0.1:5202', cohort, 'scores')
  assert.deepEqual(result.failures, [])
  assert.equal(result.passedConversations, 3)
  assert.equal(result.turns, 32)
  assert.equal(result.passedTurns, 32)
  assert.equal(result.requests, 21)
  assert.equal(result.backendResponses, 14)
  assert.equal(result.injectedFailures, 7)
  assert.equal(result.clinicalValidation, false)
  assert.equal(status.mode, 'healthy')
  assert.equal(globalThis.fetch, mock)
  assert.equal(Date.now, clock)
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
})
