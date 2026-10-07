import assert from 'node:assert/strict'
import test from 'node:test'
import { once } from 'node:events'
import { request as httpRequest } from 'node:http'
import { createReplyLossRelay, LIVE_API, TEST_APPOINTMENT, TEST_REPLY } from './reply-loss-relay.mjs'
import { createClinicRequester } from '../src/services/clinicRequest.js'
import { createClinicReplyRecovery } from '../src/services/clinicReplyRecovery.js'
import { createStaffWriteRecovery } from '../src/services/staffWriteRecovery.js'

const actor = '10000000-0000-4000-8000-000000000001'
const messageId = '30000000-0000-4000-8000-000000000003'
const key = `v1.${Math.floor(Date.now() / 1000)}.40000000-0000-4000-8000-000000000004`
const payload = { appointment_id: TEST_APPOINTMENT, sender: 'clinic', message: TEST_REPLY }
const reply = { message: { id: messageId, ...payload }, retry_protected: true, replayed: false }
const receipt = { reply_receipt: { status: 'saved', appointment_id: TEST_APPOINTMENT, message_id: messageId } }
const json = (data, status = 200) => new Response(JSON.stringify(data), { status })
const conversation = `/api/clinic-messages?appointment_id=${TEST_APPOINTMENT}`

async function setup(t, options = {}) {
  const calls = []
  let saved = false
  const request = async (url, init) => {
    calls.push({ url, ...init })
    if (options.upstream) return options.upstream(url, init)
    if (url.endsWith('/login')) return json({ access_token: 'synthetic-token', refresh_token: 'never-returned' })
    if (url.endsWith('/session')) return json({ authenticated: true, user: { id: actor, role: 'super_admin' } })
    if (url.endsWith('/health')) return json({ clinic_reply_retry_enabled: true, clinic_reply_atomic: true })
    if (url.endsWith('/receipt')) return json(saved ? receipt : { reply_receipt: { status: 'not_confirmed' } })
    if (url.endsWith(conversation)) return json({ messages: saved ? [{ id: messageId, ...payload }] : [] })
    if (init.method === 'POST') { saved = true; return json(reply, 201) }
    throw new Error('Unexpected fixture request')
  }
  const server = createReplyLossRelay({ armed: true, ...options, request })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)) })
  const origin = `http://127.0.0.1:${server.address().port}`
  const call = (path, { method = 'GET', body, headers = {} } = {}) => fetch(`${origin}${path}`, {
    method, headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
    ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
  })
  const login = () => call('/api/admin/login', { method: 'POST', body: { email: 'test@example.invalid', password: 'synthetic-only' } })
  const auth = { Authorization: 'Bearer synthetic-token' }
  const post = (changes = {}, headers = {}) => call('/api/clinic-messages', {
    method: 'POST', body: { ...payload, ...changes }, headers: { ...auth, 'Idempotency-Key': key, ...headers },
  })
  return { calls, origin, call, login, post, auth }
}

test('default is disabled and never forwards login or health', async (t) => {
  const s = await setup(t, { armed: false })
  assert.equal((await s.login()).status, 403)
  assert.equal((await s.call('/api/health')).status, 403)
  assert.equal(s.calls.length, 0)
})

test('serves only fixed assets, with no-store and a self-only CSP', async (t) => {
  const s = await setup(t, { armed: false })
  for (const path of ['/', '/tool.js', '/tool.css', '/services/clinicRequest.js', '/services/clinicReplyRecovery.js', '/services/staffWriteRecovery.js']) {
    const response = await s.call(path)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.match(response.headers.get('content-security-policy'), /connect-src 'self'/)
  }
  assert.equal((await s.call('/.env')).status, 403)
  assert.equal(s.calls.length, 0)
})

test('rejects foreign origins, fetch sites and DNS-rebinding hosts before forwarding', async (t) => {
  const s = await setup(t)
  for (const headers of [{ Origin: 'https://evil.example.invalid' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.equal((await s.call('/api/health', { headers })).status, 403)
  }
  const status = await new Promise((resolve, reject) => {
    const request = httpRequest(`${s.origin}/api/health`, { headers: { Host: 'evil.example.invalid' } }, (response) => {
      response.resume(); resolve(response.statusCode)
    })
    request.on('error', reject)
    request.end()
  })
  assert.equal(status, 403)
  assert.equal(s.calls.length, 0)
})

test('rejects unknown methods, paths, query forwarding and all other writes', async (t) => {
  const s = await setup(t)
  for (const [method, path] of [['DELETE', '/api/clinic-messages'], ['PATCH', '/api/appointments/id'],
    ['POST', '/api/appointments'], ['GET', '/api/appointments'], ['GET', '/api/clinic-messages'],
    ['GET', '/api/health?url=https://evil.example.invalid'], ['GET', `${conversation}&archived=true`]]) {
    assert.equal((await s.call(path, { method })).status, 403)
  }
  assert.equal(s.calls.length, 0)
})

test('login requires same-origin JSON and verifies current super-admin role', async (t) => {
  const s = await setup(t)
  assert.equal((await s.call('/api/admin/login', { method: 'POST', body: {}, headers: { 'Content-Type': 'text/plain' } })).status, 403)
  const response = await s.login()
  const data = await response.json()
  assert.equal(response.status, 200)
  assert.deepEqual(Object.keys(data).sort(), ['access_token', 'actor_id'])
  assert.equal((await s.login()).status, 409)
  assert.equal(s.calls.length, 2)
  for (const call of s.calls) {
    assert.ok(call.url.startsWith(`${LIVE_API}/api/`))
    assert.equal(call.redirect, 'error')
    assert.equal(call.credentials, 'omit')
    assert.ok(call.signal instanceof AbortSignal)
    assert.equal(call.headers.Cookie, undefined)
    assert.equal(call.headers['X-Forwarded-For'], undefined)
  }
})

for (const role of ['doctor', 'secretary', 'clinic_admin', undefined]) {
  test(`non-super-admin ${role} cannot arm a write`, async (t) => {
    const s = await setup(t, { upstream: async (url) => url.endsWith('/login')
      ? json({ access_token: 'synthetic-token' }) : json({ authenticated: true, user: { id: actor, role } }) })
    assert.equal((await s.login()).status, 403)
    assert.equal((await s.post()).status, 401)
    assert.equal(s.calls.length, 2)
  })
}

test('limits failed login attempts and never leaks provider errors', async (t) => {
  const s = await setup(t, { upstream: async () => json({ error: 'secret-provider-body' }, 401) })
  for (let i = 0; i < 3; i++) {
    const response = await s.login()
    assert.equal(response.status, 401)
    assert.doesNotMatch(await response.text(), /secret-provider/)
  }
  assert.equal((await s.login()).status, 409)
  assert.equal(s.calls.length, 3)
})

test('blocks concurrent login and malformed or oversized bodies', async (t) => {
  let release
  const wait = new Promise((resolve) => { release = resolve })
  let entered
  const start = new Promise((resolve) => { entered = resolve })
  const s = await setup(t, { upstream: async () => { entered(); await wait; return json({}, 401) } })
  const first = s.login()
  await start
  assert.equal((await s.login()).status, 409)
  assert.equal((await s.login()).status, 409)
  release()
  await first
  assert.equal((await s.call('/api/admin/login', { method: 'POST', body: '{' })).status, 503)
  assert.equal((await s.call('/api/admin/login', { method: 'POST', body: 'x'.repeat(4097) })).status, 503)
  assert.equal(s.calls.length, 1)
})

test('rejects mismatched token, key, payload, sender and appointment without dispatch', async (t) => {
  const s = await setup(t)
  await s.login()
  for (const [body, headers] of [[{}, { Authorization: 'Bearer wrong-token' }], [{ message: 'wrong' }, {}],
    [{ sender: 'user' }, {}], [{ appointment_id: actor }, {}], [{ extra: true }, {}],
    [{}, { 'Idempotency-Key': '' }], [{}, { 'Idempotency-Key': 'bad-key' }]]) {
    assert.ok([401, 403].includes((await s.post(body, headers)).status))
  }
  assert.equal(s.calls.length, 2)
})

test('one keyed write loses confirmation, matching explicit receipt confirms, no replay allowed', async (t) => {
  const s = await setup(t)
  await s.login()
  assert.equal((await s.post()).status, 503)
  assert.equal((await s.post()).status, 403)
  assert.equal((await s.login()).status, 409)
  assert.equal((await s.call('/api/clinic-messages/receipt', { headers: { ...s.auth, 'Idempotency-Key': `${key}a` } })).status, 403)
  const response = await s.call('/api/clinic-messages/receipt', { headers: { ...s.auth, 'Idempotency-Key': key } })
  assert.deepEqual(await response.json(), receipt)
  assert.deepEqual(await (await s.call('/verification', { headers: s.auth })).json(), {
    replyDispatches: 1, savedConfirmationWithheld: true, receiptReads: 1,
  })
  assert.equal(s.calls.filter((item) => item.url.endsWith('/api/clinic-messages') && item.method === 'POST').length, 1)
})

test('mismatched receipt never exposes data or authorizes resending', async (t) => {
  const s = await setup(t, { upstream: async (url, init) => {
    if (url.endsWith('/login')) return json({ access_token: 'synthetic-token' })
    if (url.endsWith('/session')) return json({ authenticated: true, user: { id: actor, role: 'super_admin' } })
    if (url.endsWith('/receipt')) return json({ reply_receipt: { ...receipt.reply_receipt, appointment_id: actor, private: 'not-returned' } })
    if (init.method === 'POST') return json(reply, 201)
    return json({ messages: [] })
  } })
  await s.login()
  await s.post()
  const response = await s.call('/api/clinic-messages/receipt', { headers: { ...s.auth, 'Idempotency-Key': key } })
  assert.deepEqual(await response.json(), { reply_receipt: { status: 'not_confirmed' } })
  assert.equal((await s.post()).status, 403)
})

test('timeout consumes the write budget and exposes only sanitized failure', async (t) => {
  const failing = await setup(t, { upstream: async (url) => {
    if (url.endsWith('/login')) return json({ access_token: 'synthetic-token' })
    if (url.endsWith('/session')) return json({ authenticated: true, user: { id: actor, role: 'super_admin' } })
    if (url.endsWith(conversation)) return json({ messages: [] })
    throw new Error('secret-token-and-key')
  } })
  await failing.login()
  const response = await failing.post()
  assert.equal(response.status, 503)
  assert.doesNotMatch(await response.text(), /secret-token/)
  assert.equal((await failing.post()).status, 403)
  assert.equal(failing.calls.filter((call) => call.method === 'POST' && call.url.endsWith('/api/clinic-messages')).length, 1)
})

test('existing exact test reply prevents another write even in a fresh relay', async (t) => {
  const s = await setup(t, { upstream: async (url) => {
    if (url.endsWith('/login')) return json({ access_token: 'synthetic-token' })
    if (url.endsWith('/session')) return json({ authenticated: true, user: { id: actor, role: 'super_admin' } })
    return json({ messages: [{ id: messageId, ...payload }] })
  } })
  await s.login()
  assert.equal((await s.post()).status, 409)
  assert.equal((await s.post()).status, 403)
  assert.equal(s.calls.filter((call) => call.url.endsWith('/api/clinic-messages')).length, 0)
  assert.equal((await (await s.call('/verification', { headers: s.auth })).json()).replyDispatches, 0)
})

test('concurrent writes consume one dispatch budget', async (t) => {
  const s = await setup(t)
  await s.login()
  const results = await Promise.all([s.post(), s.post()])
  assert.deepEqual(results.map((result) => result.status).sort(), [403, 503])
  assert.equal(s.calls.filter((call) => call.method === 'POST' && call.url.endsWith('/api/clinic-messages')).length, 1)
})

test('limits health and receipt reads', async (t) => {
  const s = await setup(t)
  await s.login()
  await s.post()
  for (let i = 0; i < 5; i++) {
    assert.equal((await s.call('/api/health')).status, 200)
    assert.equal((await s.call('/api/clinic-messages/receipt', { headers: { ...s.auth, 'Idempotency-Key': key } })).status, 200)
  }
  assert.equal((await s.call('/api/health')).status, 429)
  assert.equal((await s.call('/api/clinic-messages/receipt', { headers: { ...s.auth, 'Idempotency-Key': key } })).status, 429)
})

test('expiry clears authorization and fails closed without forwarding', async (t) => {
  let clock = 1000
  const s = await setup(t, { now: () => clock })
  await s.login()
  clock += 15 * 60_000
  assert.equal((await s.post()).status, 410)
  assert.equal((await s.call('/api/health')).status, 410)
  assert.equal(s.calls.length, 2)
})

test('shared application requester and recovery resolve a real loopback lost response with one write', async (t) => {
  const s = await setup(t)
  const login = await (await s.login()).json()
  const recovery = createStaffWriteRecovery(null)
  const request = createClinicRequester({ apiUrl: s.origin, recovery, getActorId: () => login.actor_id,
    getAdminAccessToken: async () => login.access_token, clearAdminSession: () => {},
  })
  // Browser supplies Origin automatically; Node fixture supplies it explicitly.
  const browserRequest = (path, options = {}) => request(path, { ...options, headers: { Origin: s.origin, ...options.headers } })
  const replies = createClinicReplyRecovery({ request: browserRequest, recovery, getActorId: () => login.actor_id, makeKey: () => key })
  await assert.rejects(replies.send(payload), (error) => error.staffWriteUncertain === true)
  assert.equal(recovery.getSnapshot().status, 'uncertain')
  await assert.rejects(replies.send(payload))
  assert.equal(await replies.check(), true)
  assert.equal(recovery.getSnapshot().status, 'ready')
  assert.equal(recovery.getReplyContext(login.actor_id), null)
  assert.equal(s.calls.filter((call) => call.method === 'POST' && call.url.endsWith('/api/clinic-messages')).length, 1)
  const receiptCall = s.calls.find((call) => call.url.endsWith('/receipt'))
  assert.equal(receiptCall.method, 'GET')
  assert.equal(receiptCall.body, undefined)
})
