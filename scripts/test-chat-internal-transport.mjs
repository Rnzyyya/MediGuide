import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { verifyChatIntegration } from './verify-chat-integration.mjs'

function fixture(t, change = value => value) {
  t.mock.method(console, 'info', () => {})
  const status = { mode: 'healthy', chat_requests: 0, backend_responses: 0, injected_failures: 0 }
  const mock = t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const target = new URL(url)
    assert.equal(target.origin, 'http://127.0.0.1:5202')
    assert.equal(init.credentials, 'omit')
    if (target.pathname === '/_fixture/status') return Response.json(status)
    if (target.pathname === '/_fixture') {
      status.mode = new URLSearchParams(init.body).get('mode')
      return new Response(null, { status: 303 })
    }
    assert.equal(target.pathname, '/api/chat')
    assert.equal(init.redirect, 'error')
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

for (const suite of ['internal-durations', 'unpunctuated-durations', 'initial-uncertainty', 'followup-uncertainty', 'mixed-updates', 'concern-transitions', 'location-references', 'bare-locations']) {
  test(`${suite} transport rejects nonlocal origins and undeclared cohorts before HTTP`, async t => {
    t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected HTTP') })
    for (const origin of ['https://orthoguide.tech', 'http://localhost:5202', 'http://127.0.0.1:5202/?key=x',
      'http://user:pass@127.0.0.1:5202', 'http://127.0.0.1:5202/api/chat']) {
      await assert.rejects(verifyChatIntegration(origin, 'english', suite))
    }
    await assert.rejects(verifyChatIntegration('http://127.0.0.1:5202', 'unknown', suite))
  })

  for (const cohort of ['english', 'filipino', 'taglish']) test(`${cohort} ${suite} API/outage/recovery checks restore globals (mock HTTP)`, async t => {
    const { mock, status } = fixture(t)
    const clock = Date.now, navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    const result = await verifyChatIntegration('http://127.0.0.1:5202', cohort, suite)
    assert.deepEqual(result.failures, [])
    assert.equal(result.conversations, 8)
    assert.equal(result.passedConversations, 8)
    const counts = suite === 'bare-locations' ? [39, 29, 23, 6, 10, 6] : suite === 'location-references' ? [34, 28, 22, 6, 6, 6] : suite === 'concern-transitions' ? [27, 25, 20, 5, 2, 3]
      : suite === 'mixed-updates' ? [29, 27, 22, 5, 2, 3] : suite === 'followup-uncertainty' ? [28, 25, 20, 5, 3, 5]
      : suite === 'initial-uncertainty' ? [22, 19, 14, 5, 3, 4] : [12, 11, 7, 4, 1, 1]
    assert.equal(result.passedTurns, counts[0])
    assert.equal(result.requests, counts[1])
    assert.equal(result.backendResponses, counts[2])
    assert.equal(result.injectedFailures, counts[3])
    assert.equal(result.cooldownBypasses, counts[4])
    assert.equal(result.recoveries, counts[5])
    assert.equal(result.warningChecks, 1)
    assert.equal(result.diagnostics.length, counts[0])
    assert.equal(result.clinicalValidation, false)
    assert.equal(status.mode, 'healthy')
    assert.equal(globalThis.fetch, mock)
    assert.equal(Date.now, clock)
    assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
  })

  test(`API guesses cannot pass the ${suite} replay`, async t => {
    fixture(t, value => ({ ...value, state: { ...value.state, duration: 'chronic' } }))
    const result = await verifyChatIntegration('http://127.0.0.1:5202', 'english', suite)
    assert.ok(result.failures.some(row => row.checks.includes('duration')))
    assert.ok(result.passedTurns < result.turns)
  })

  test(`API-polluted rejected onset cannot pass the ${suite} replay`, async t => {
    fixture(t, value => ({ ...value, state: { ...value.state, original_message: `${value.state.original_message} two weeks` } }))
    const result = await verifyChatIntegration('http://127.0.0.1:5202', 'english', suite)
    const historyCheck = { 'initial-uncertainty': 'ambiguous_history', 'followup-uncertainty': 'stale_onset_history',
      'mixed-updates': 'stale_onset_history', 'concern-transitions': 'onset_history', 'location-references': 'onset_history',
      'bare-locations': 'onset_history' }[suite] || 'rejected_history'
    assert.ok(result.failures.some(row => row.checks.includes(historyCheck)))
    assert.ok(result.passedConversations < result.conversations)
  })
}

test('API intensity guesses cannot pass combined-uncertainty intake checks', async t => {
  fixture(t, value => ({ ...value, state: { ...value.state, severity: 'mild' } }))
  const result = await verifyChatIntegration('http://127.0.0.1:5202', 'english', 'initial-uncertainty')
  assert.ok(result.failures.some(row => row.checks.includes('severity')))
  assert.ok(result.passedConversations < result.conversations)
})

for (const suite of ['followup-uncertainty', 'mixed-updates', 'concern-transitions', 'location-references', 'bare-locations']) test(`API score guesses cannot pass ${suite} corrections`, async t => {
  fixture(t, value => ({ ...value, state: { ...value.state, severity: 'mild' } }))
  const result = await verifyChatIntegration('http://127.0.0.1:5202', 'english', suite)
  assert.ok(result.failures.some(row => row.checks.includes('severity')))
  assert.ok(result.passedConversations < result.conversations)
})
