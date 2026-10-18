import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_integration_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply } from '../src/services/chatEngine.js'
import { validateIntegrationChallenge, integrationFailures } from './chat-integration-checks.mjs'
import { fixtureOrigin, verifyChatIntegration } from './verify-chat-integration.mjs'

validateIntegrationChallenge(challenge)
for (const row of challenge.cases) test(`${row.id} ${row.cohort} full conversation`, () => {
  let state = { preferred_language: row.language }
  const failures = []
  for (const [index, turn] of row.turns.entries()) {
    const saved = structuredClone(state)
    const result = fallbackOrthopedicReply(turn.message, state)
    assert.deepEqual(state, saved)
    failures.push(...integrationFailures(result, turn.expect).map(field => `turn ${index + 1}: ${field}`))
    state = result.newState
  }
  assert.deepEqual(failures, [])
})

test('integration expectations fail closed for missing fields, typos, duplicates and invalid values', () => {
  for (const edit of [
    data => { data.cases[0].turns[0].expect = {} },
    data => { data.cases[0].turns[0].expect.severtiy = null },
    data => { data.cases[0].turns[0].expect.urgent = 'false' },
    data => { data.cases[0].turns[0].expect.stage = 'DONE' },
    data => { data.cases[0].turns[0].transport = 'live' },
    data => { data.cases[1].id = data.cases[0].id },
  ]) {
    const invalid = structuredClone(challenge)
    edit(invalid)
    assert.throws(() => validateIntegrationChallenge(invalid))
  }
})

test('summary absence checks require a real summary row, not generic advice or an empty reply', () => {
  const newState = { schema_version: 1, stage: 'GUIDANCE', language: 'english' }
  assert.deepEqual(integrationFailures({ botReply: 'Warmth for stiffness', newState }, { summary_excludes: ['stiffness'] }), ['summary_excludes'])
  assert.deepEqual(integrationFailures({ botReply: '<dt>Your symptoms</dt><dd>pain</dd>Warmth for stiffness', newState }, { summary_excludes: ['stiffness'] }), [])
})

test('empty replies and malformed warning metadata cannot pass on state expectations alone', () => {
  const result = { botReply: 'A reply', newState: { schema_version: 1, stage: 'GUIDANCE', language: 'english' } }
  assert.deepEqual(integrationFailures({ ...result, botReply: ' ' }, { language: 'english' }), ['response_contract'])
  assert.deepEqual(integrationFailures({ ...result, isUrgent: 'false' }, { language: 'english' }), ['response_contract'])
})

test('network integration runner accepts only an explicit local fixture origin', () => {
  for (const url of ['https://orthoguide.tech', 'https://127.0.0.1:5202', 'http://localhost:5202',
    'http://127.0.0.1:5202/api', 'http://a:b@127.0.0.1:5202', 'http://127.0.0.1:5202/?key=test', 'http://127.0.0.1:5202/#test']) {
    assert.throws(() => fixtureOrigin(url), url)
  }
  assert.equal(fixtureOrigin('http://127.0.0.1:5202'), 'http://127.0.0.1:5202')
})

test('runner requires API traffic and restores the test browser, fetch and clock after success', async (t) => {
  t.mock.method(console, 'info', () => {})
  const status = { mode: 'healthy', chat_requests: 0, backend_responses: 0, injected_failures: 0 }
  let posts = 0
  const mock = t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const path = new URL(url).pathname
    if (path === '/_fixture/status') return Response.json(status)
    if (path === '/_fixture') {
      status.mode = new URLSearchParams(init.body).get('mode')
      return new Response(null, { status: 303 })
    }
    assert.equal(path, '/api/chat')
    assert.equal(init.credentials, 'omit')
    posts++
    status.chat_requests++
    if (status.mode !== 'healthy') {
      status.injected_failures++
      return status.mode === 'unavailable' ? Response.json({}, { status: 503 }) : Response.json({ state: null })
    }
    status.backend_responses++
    const data = JSON.parse(init.body)
    const result = fallbackOrthopedicReply(data.message, data.state)
    return Response.json({ reply: result.botReply, state: result.newState, chips: result.showChips,
      is_emergency: Boolean(result.isEmergency), is_urgent: Boolean(result.isUrgent) })
  })
  const clock = Date.now
  const navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const result = await verifyChatIntegration('http://127.0.0.1:5202', 'english')
  assert.equal(result.passedConversations, 3)
  assert.equal(result.passedTurns, 29)
  assert.equal(posts, 17)
  assert.equal(status.mode, 'healthy')
  assert.equal(globalThis.fetch, mock)
  assert.equal(Date.now, clock)
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
})

test('runner restores temporary globals if a fixture control fails', async (t) => {
  let controls = 0
  const mock = t.mock.method(globalThis, 'fetch', async (url) => {
    if (new URL(url).pathname === '/_fixture/status') return Response.json({ mode: 'healthy', chat_requests: 0, backend_responses: 0, injected_failures: 0 })
    if (++controls === 1) throw new Error('Synthetic mode control failure')
    return new Response(null, { status: 303 })
  })
  const clock = Date.now
  const navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  await assert.rejects(verifyChatIntegration('http://127.0.0.1:5202', 'english'), /Synthetic mode control failure/)
  assert.equal(globalThis.fetch, mock)
  assert.equal(Date.now, clock)
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
  assert.equal(controls, 2)
})
