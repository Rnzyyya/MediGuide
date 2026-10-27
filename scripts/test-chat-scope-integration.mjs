import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_scope_paraphrase_integration.json' with { type: 'json' }
import { validateIntegrationChallenge, integrationFailures } from './chat-integration-checks.mjs'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { verifyChatIntegration, fixtureOrigin } from './verify-chat-integration.mjs'

validateIntegrationChallenge(challenge)
assert.equal(challenge.cases.reduce((total, row) => total + row.turns.length, 0), 72)
for (const cohort of ['english', 'filipino', 'taglish']) {
  const turns = challenge.cases.filter(row => row.cohort === cohort).flatMap(row => row.turns)
  assert.equal(turns.length, 24)
  assert.deepEqual(Object.fromEntries(['api', 'unavailable', 'malformed', 'cooldown', 'recovery', 'warning']
    .map(transport => [transport, turns.filter(turn => turn.transport === transport).length])),
  { api: 5, unavailable: 2, malformed: 3, cooldown: 5, recovery: 5, warning: 4 })
  for (const turn of turns) {
    for (const field of ['focus_required', 'scope_focus', 'assessment', 'feedback', 'navigation']) assert.equal(typeof turn.expect[field], 'boolean')
    for (const field of ['side', 'severity', 'duration', 'focus_clarifications']) assert.ok(Object.hasOwn(turn.expect, field))
  }
}

for (const row of challenge.cases) test(`${row.id} fixed multi-concern transport dialogue (fallback)`, () => {
  let state = { preferred_language: row.language }
  for (const [index, turn] of row.turns.entries()) {
    const saved = structuredClone(state)
    const result = reply(turn.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, turn.expect, saved), [], `turn ${index + 1}`)
    state = result.newState
  }
})

test('scope counters and flags reject mistyped fields, booleans, strings and out-of-bound values', () => {
  for (const [field, value] of [['focus_clarifications', true], ['focus_clarifications', false],
    ['focus_clarifications', '1'], ['focus_clarifications', 2], ['focus_clarifcations', 1],
    ['scope_focus', 1], ['scope_focus', 'true'], ['scope_focus', null]]) {
    const invalid = structuredClone(challenge)
    invalid.cases[0].turns[0].expect[field] = value
    assert.throws(() => validateIntegrationChallenge(invalid))
  }
})

test('case cohort labels must agree with their ID prefix', () => {
  const invalid = structuredClone(challenge)
  ;[invalid.cases[0].cohort, invalid.cases[3].cohort] = [invalid.cases[3].cohort, invalid.cases[0].cohort]
  assert.throws(() => validateIntegrationChallenge(invalid), /cohort agreement/)
})

test('scope expectations detect a dropped scope marker or a reused clarification budget', () => {
  const initial = reply(challenge.cases[0].turns[0].message).newState
  const result = reply(challenge.cases[0].turns[0].message, initial)
  const expected = { scope_focus: true, focus_required: true, focus_clarifications: 1 }
  assert.deepEqual(integrationFailures(result, expected), [])
  for (const change of [{ scope_focus: false }, { focus_required: false }, { focus_clarifications: 0 }, { focus_clarifications: undefined }]) {
    assert.ok(integrationFailures({ ...result, newState: { ...result.newState, ...change } }, expected).length)
  }
})

test('preserving locations ignores order but catches lost, replaced and duplicated parts', () => {
  const initial = reply(challenge.cases[0].turns[0].message).newState
  const result = reply(challenge.cases[0].turns[0].message, initial)
  const expected = { preserves: ['affected_body_parts'] }
  assert.deepEqual(integrationFailures({ ...result, newState: { ...result.newState, affected_body_parts: ['elbow', 'knee'] } }, expected, initial), [])
  for (const parts of [['knee'], ['knee', 'wrist'], ['knee', 'elbow', 'elbow'], undefined, null]) {
    assert.deepEqual(integrationFailures({ ...result, newState: { ...result.newState, affected_body_parts: parts } }, expected, initial), ['preserves'])
  }
})

test('the suite refuses nonlocal origins and inherited suite selectors before HTTP', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected HTTP') })
  for (const origin of ['https://orthoguide.tech', 'http://localhost:5202', 'http://127.0.0.1:5202/?key=x', 'http://user:pass@127.0.0.1:5202']) {
    assert.throws(() => fixtureOrigin(origin))
  }
  for (const suite of ['constructor', '__proto__', '../../scope']) {
    await assert.rejects(verifyChatIntegration('http://127.0.0.1:5202', 'english', suite))
  }
})

for (const cohort of ['english', 'filipino', 'taglish']) test(`${cohort} scope runner verifies transport counts and restores globals (mock HTTP)`, async t => {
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
  const result = await verifyChatIntegration('http://127.0.0.1:5202', cohort, 'scope')
  assert.deepEqual(result.failures, [])
  assert.equal(result.conversations, 3)
  assert.equal(result.passedConversations, 3)
  assert.equal(result.turns, 24)
  assert.equal(result.passedTurns, 24)
  assert.equal(result.requests, 15)
  assert.equal(result.backendResponses, 10)
  assert.equal(result.injectedFailures, 5)
  assert.equal(result.clinicalValidation, false)
  assert.equal(status.mode, 'healthy')
  assert.equal(globalThis.fetch, mock)
  assert.equal(Date.now, clock)
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
})
