import assert from 'node:assert/strict'
import test from 'node:test'
import { observeChatRequest, turnDiagnostic, safeError } from './chat-transport-diagnostics.mjs'
import { verifyChatIntegration } from './verify-chat-integration.mjs'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'

const envelope = { reply: 'synthetic-private-marker', state: { schema_version: 1, stage: 'ASK_DURATION', language: 'english',
  original_message: 'synthetic-private-marker' }, is_emergency: false }
const diagnostic = (requests, source = 'fallback') => turnDiagnostic({ caseId: 'EN-A', index: 0,
  turn: { transport: 'api', expect: { stage: 'ASK_DURATION' } },
  result: { source, newState: { stage: 'ASK_DURATION' } }, requests, started: performance.now() })

test('successful HTTP/body timing contains only structural data, no message, reply, URL or credential values', async () => {
  const observed = observeChatRequest(async () => Response.json(envelope, { headers: { 'X-Synthetic-Chat-Request': '2' } }),
    'http://127.0.0.1:5202/api/chat?synthetic-private-marker', { body: 'synthetic-private-marker' }, 1)
  const response = await observed.promise
  assert.equal(response.ok, true)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), envelope)
  observed.finish()
  assert.equal(observed.trace.payload, 'envelope')
  assert.equal(observed.trace.serverRequest, 2)
  assert.ok(observed.trace.headersMs >= 0)
  assert.ok(observed.trace.bodyMs >= observed.trace.headersMs)
  assert.ok(observed.trace.elapsedMs >= observed.trace.bodyMs)
  assert.ok(!JSON.stringify(diagnostic([observed.trace], 'flask')).includes('synthetic-private-marker'))
})

test('request rejection records only a whitelisted error type and network code', async () => {
  const error = new TypeError('synthetic-private-marker', { cause: { code: 'ECONNREFUSED' } })
  const observed = observeChatRequest(async () => { throw error }, 'http://127.0.0.1:5202/api/chat', {}, 1)
  await assert.rejects(observed.promise, TypeError)
  observed.finish()
  assert.deepEqual(observed.trace.error, { name: 'TypeError', code: 'ECONNREFUSED' })
  assert.equal(diagnostic([observed.trace]).reason, 'request_error')
  assert.ok(!JSON.stringify(observed.trace).includes('synthetic-private-marker'))
  assert.deepEqual(safeError({ name: 'private name', message: 'private message', cause: { code: 'private code' } }), { name: 'OtherError', code: null })
})

test('a request aborted before headers is distinguishable from HTTP rejection', async () => {
  const controller = new AbortController()
  const observed = observeChatRequest((_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new DOMException('Synthetic deadline', 'AbortError')), { once: true })
  }), 'http://127.0.0.1:5202/api/chat', { signal: controller.signal }, 1)
  controller.abort()
  await assert.rejects(observed.promise, { name: 'AbortError' })
  observed.finish()
  assert.equal(observed.trace.aborted, true)
  assert.equal(observed.trace.status, null)
  assert.ok(observed.trace.abortMs >= 0)
  assert.equal(diagnostic([observed.trace]).reason, 'aborted_request')
})

test('late body abort and malformed JSON remain distinguishable', async () => {
  const controller = new AbortController()
  const body = observeChatRequest(async () => ({ status: 200, ok: true,
    json: async () => { controller.abort(); throw new DOMException('Synthetic body abort', 'AbortError') } }),
  'http://127.0.0.1:5202/api/chat', { signal: controller.signal }, 1)
  await assert.rejects((await body.promise).json(), { name: 'AbortError' })
  body.finish()
  assert.equal(body.trace.phase, 'body_error')
  assert.equal(body.trace.status, 200)
  assert.equal(diagnostic([body.trace]).reason, 'aborted_request')
  const json = observeChatRequest(async () => new Response('not-json'), 'http://127.0.0.1:5202/api/chat', {}, 2)
  await assert.rejects((await json.promise).json(), SyntaxError)
  json.finish()
  assert.equal(diagnostic([json.trace]).reason, 'invalid_json')
})

test('HTTP rejection, invalid envelopes and cooldown skips have explicit reasons', async () => {
  const bad = observeChatRequest(async () => new Response(null, { status: 503 }), 'http://127.0.0.1:5202/api/chat', {}, 1)
  await bad.promise
  bad.finish()
  assert.equal(diagnostic([bad.trace]).reason, 'http_error')
  for (const patch of [{ state: null }, { is_urgent: 'false' }, { chips: [1] }, { navigate_to: '/private' }]) {
    const observed = observeChatRequest(async () => Response.json({ ...envelope, ...patch }), 'http://127.0.0.1:5202/api/chat', {}, 1)
    await (await observed.promise).json()
    observed.finish()
    assert.equal(diagnostic([observed.trace]).reason, 'invalid_envelope')
  }
  assert.equal(diagnostic([]).reason, 'no_request')
})

test('diagnostic observer detaches its abort listener when the turn is finished', async () => {
  const controller = new AbortController()
  const observed = observeChatRequest(async () => Response.json(envelope), 'http://127.0.0.1:5202/api/chat', { signal: controller.signal }, 1)
  await (await observed.promise).json()
  observed.finish()
  controller.abort()
  assert.equal(observed.trace.aborted, false)
})

test('a semantic failure keeps its case, turn, checks and request timings while globals are restored', async t => {
  t.mock.method(console, 'info', () => {})
  const status = { mode: 'healthy', chat_requests: 0, backend_responses: 0, injected_failures: 0 }
  let altered = false
  const mock = t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const path = new URL(url).pathname
    if (path === '/_fixture/status') return Response.json(status)
    if (path === '/_fixture') {
      status.mode = new URLSearchParams(init.body).get('mode')
      return new Response(null, { status: 303 })
    }
    assert.equal(path, '/api/chat')
    status.chat_requests++
    if (status.mode !== 'healthy') {
      status.injected_failures++
      return status.mode === 'unavailable' ? Response.json({}, { status: 503 }) : Response.json({ state: null })
    }
    status.backend_responses++
    const data = JSON.parse(init.body), result = reply(data.message, data.state)
    const state = !altered ? { ...result.newState, severity: 'severe' } : result.newState
    altered = true
    return Response.json({ reply: result.botReply, state, chips: result.showChips,
      is_emergency: Boolean(result.isEmergency), is_urgent: Boolean(result.isUrgent) })
  })
  const clock = Date.now, navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const result = await verifyChatIntegration('http://127.0.0.1:5202', 'english', 'initial-durations')
  const failure = result.failures.find(item => item.case === 'EN-A' && item.turn === 1)
  assert.ok(failure.checks.includes('severity'))
  assert.equal(failure.diagnostic.actualSource, 'flask')
  assert.equal(failure.diagnostic.requests.length, 1)
  assert.equal(failure.diagnostic.requests[0].status, 200)
  assert.equal(failure.diagnostic.requests[0].payload, 'envelope')
  assert.equal(result.diagnostics.length, 36)
  assert.equal(Date.now, clock)
  assert.equal(globalThis.fetch, mock)
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
  assert.ok(!JSON.stringify(result.diagnostics).includes('My right wrist'))
})

test('cleanup failure cannot replace an earlier runner failure or prevent global restoration', async t => {
  let controls = 0
  const mock = t.mock.method(globalThis, 'fetch', async url => {
    if (new URL(url).pathname === '/_fixture/status') return Response.json({ mode: 'healthy', chat_requests: 0, backend_responses: 0, injected_failures: 0 })
    controls++
    throw new Error(controls === 1 ? 'Synthetic primary control failure' : 'synthetic-private-marker')
  })
  const clock = Date.now, navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  await assert.rejects(verifyChatIntegration('http://127.0.0.1:5202', 'english', 'initial-durations'), error => {
    assert.equal(error.message, 'Synthetic primary control failure')
    assert.equal(error.integrationDiagnostic.position.case, 'EN-A')
    assert.equal(error.integrationDiagnostic.position.turn, 1)
    assert.deepEqual(error.integrationDiagnostic.cleanupError, { name: 'Error', code: null })
    assert.ok(!JSON.stringify(error.integrationDiagnostic).includes('synthetic-private-marker'))
    return true
  })
  assert.equal(controls, 2)
  assert.equal(Date.now, clock)
  assert.equal(globalThis.fetch, mock)
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
})
