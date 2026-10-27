import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { verifyChatIntegration } from './verify-chat-integration.mjs'

function fixture(t, change = value => value) {
  t.mock.method(console, 'info', () => {})
  const status = { mode: 'healthy', chat_requests: 0, backend_responses: 0, injected_failures: 0 }
  const mock = t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const address = new URL(url)
    assert.equal(address.origin, 'http://127.0.0.1:5202')
    assert.equal(init.credentials, 'omit')
    if (address.pathname === '/_fixture/status') return Response.json(status)
    if (address.pathname === '/_fixture') {
      status.mode = new URLSearchParams(init.body).get('mode')
      return new Response(null, { status: 303 })
    }
    assert.equal(address.pathname, '/api/chat')
    assert.equal(init.redirect, 'error')
    assert.deepEqual(Object.keys(init.headers), ['Content-Type'])
    status.chat_requests++
    if (status.mode !== 'healthy') {
      status.injected_failures++
      return status.mode === 'unavailable' ? Response.json({}, { status: 503 }) : Response.json({ state: null })
    }
    status.backend_responses++
    const data = JSON.parse(init.body), result = reply(data.message, data.state)
    return Response.json(change({ reply: result.botReply, state: result.newState, chips: result.showChips,
      is_emergency: Boolean(result.isEmergency), is_urgent: Boolean(result.isUrgent) }))
  })
  return { mock, status }
}

test('partial-report transport rejects nonlocal origins and undeclared cohorts before HTTP', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected HTTP') })
  for (const origin of ['https://orthoguide.tech', 'http://localhost:5202', 'http://127.0.0.1:5202/?key=x',
    'http://user:pass@127.0.0.1:5202', 'http://127.0.0.1:5202/api/chat']) {
    await assert.rejects(verifyChatIntegration(origin, 'english', 'partial-reports'))
  }
  await assert.rejects(verifyChatIntegration('http://127.0.0.1:5202', 'unknown', 'partial-reports'))
})

for (const cohort of ['english', 'filipino', 'taglish']) test(`${cohort} partial-report transport verifies every turn and restores globals (mock HTTP)`, async t => {
  const { mock, status } = fixture(t)
  const clock = Date.now, navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const result = await verifyChatIntegration('http://127.0.0.1:5202', cohort, 'partial-reports')
  assert.deepEqual(result.failures, [])
  assert.equal(result.conversations, 6)
  assert.equal(result.passedConversations, 6)
  assert.equal(result.turns, 30)
  assert.equal(result.passedTurns, 30)
  assert.equal(result.requests, 24)
  assert.equal(result.backendResponses, 20)
  assert.equal(result.injectedFailures, 4)
  assert.equal(result.cooldownBypasses, 6)
  assert.equal(result.recoveries, 3)
  assert.equal(result.warningChecks, 1)
  assert.equal(result.clinicalValidation, false)
  assert.equal(result.diagnostics.length, 30)
  assert.equal(status.mode, 'healthy')
  assert.equal(globalThis.fetch, mock)
  assert.equal(Date.now, clock)
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
})

test('partial-report recovery cannot pass with an API-supplied wrong onset', async t => {
  fixture(t, value => ({ ...value, state: { ...value.state, duration: 'acute' } }))
  const result = await verifyChatIntegration('http://127.0.0.1:5202', 'english', 'partial-reports')
  assert.ok(result.failures.length)
  assert.ok(result.failures.some(row => row.checks.includes('duration')))
  assert.ok(result.passedConversations < result.conversations)
  assert.ok(result.passedTurns < result.turns)
  assert.ok(result.failures.every(row => Number.isInteger(row.turn) && row.case.startsWith('EN-')))
})

test('partial-report recovery cannot pass with mixed body-part history', async t => {
  fixture(t, value => ({ ...value, state: { ...value.state, original_message: `${value.state.original_message} hand toe wrist knee elbow ankle shoulder` } }))
  const result = await verifyChatIntegration('http://127.0.0.1:5202', 'english', 'partial-reports')
  assert.ok(result.failures.some(row => row.checks.includes('history_scope')))
  assert.ok(result.passedTurns < result.turns)
})
