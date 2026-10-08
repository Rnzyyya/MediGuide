import assert from 'node:assert/strict'
import test from 'node:test'
import { once } from 'node:events'
import { request as httpRequest } from 'node:http'
import { createDoctorReceiptRelay, DOCTOR_REPLY, DOCTOR_EMAILS } from './doctor-receipt-relay.mjs'
import { LIVE_API, TEST_APPOINTMENT } from './reply-loss-relay.mjs'

const ids = { sender: '10000000-0000-4000-8000-000000000001', other: '20000000-0000-4000-8000-000000000002' }
const messageId = '30000000-0000-4000-8000-000000000003'
const payload = { appointment_id: TEST_APPOINTMENT, sender: 'clinic', message: DOCTOR_REPLY }
const json = (data, status = 200, noStore = true) => new Response(JSON.stringify(data), {
  status, headers: noStore ? { 'Cache-Control': 'no-store' } : {},
})

test('doctor email bindings are validated; defaults are synthetic addresses', () => {
  for (const emails of [null, {}, { sender: 'bad', other: 'other@example.invalid' },
    { sender: 'same@example.invalid', other: 'same@example.invalid' },
    { ...DOCTOR_EMAILS, extra: 'unexpected@example.invalid' }]) {
    assert.throws(() => createDoctorReceiptRelay({ emails }), /Two distinct doctor emails required/)
  }
  assert.throws(() => createDoctorReceiptRelay({ armed: 'yes' }), /Arming must be explicit/)
  assert.ok(Object.values(DOCTOR_EMAILS).every((email) => email.endsWith('@example.invalid')))
})

async function setup(t, options = {}) {
  const calls = []
  let saved = false
  const fixture = async (url, init) => {
    const slot = init.headers.Authorization === 'Bearer synthetic-other' ? 'other' : 'sender'
    if (url.endsWith('/login')) {
      const body = JSON.parse(init.body)
      const name = body.email === DOCTOR_EMAILS.other ? 'other' : 'sender'
      return json({ access_token: `synthetic-${name}`, refresh_token: 'never-exported' })
    }
    if (url.endsWith('/session')) return json({ authenticated: true,
      user: { id: ids[slot], email: DOCTOR_EMAILS[slot], role: 'doctor' } })
    if (url.endsWith('/health')) return json({ clinic_reply_retry_enabled: true, clinic_reply_atomic: true })
    if (url.endsWith('/receipt')) return json(slot === 'sender' && saved
      ? { reply_receipt: { status: 'saved', appointment_id: TEST_APPOINTMENT, message_id: messageId } }
      : { reply_receipt: { status: 'not_confirmed' } })
    if (url.includes('/clinic-messages?')) return slot === 'other'
      ? json({ error: 'Appointment not found' }, 404)
      : json({ messages: saved ? [{ id: messageId, ...payload }] : [] })
    if (url.endsWith('/clinic-messages') && init.method === 'POST') {
      saved = true
      return json({ message: { id: messageId, ...payload }, retry_protected: true, replayed: false }, 201)
    }
    throw new Error('Unexpected synthetic request')
  }
  const request = async (url, init) => {
    calls.push({ url, ...init })
    return options.upstream ? options.upstream(url, init, fixture) : fixture(url, init)
  }
  const server = createDoctorReceiptRelay({ armed: true, ...options, request })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)) })
  const origin = `http://127.0.0.1:${server.address().port}`
  const call = (path, body = {}, headers = {}, method = 'POST') => fetch(`${origin}${path}`, {
    method, headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
    ...(method === 'POST' ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
  })
  const login = (slot) => call('/login', { slot, password: 'synthetic-only' })
  const ready = async () => {
    assert.equal((await login('sender')).status, 200)
    assert.equal((await login('other')).status, 200)
  }
  return { calls, call, login, ready, origin }
}

test('disabled by default; only fixed assets are served without forwarding', async (t) => {
  const s = await setup(t, { armed: false })
  for (const path of ['/', '/tool.js', '/tool.css']) {
    const response = await s.call(path, {}, {}, 'GET')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.match(response.headers.get('content-security-policy'), /connect-src 'self'/)
  }
  assert.equal((await s.login('sender')).status, 403)
  assert.equal(s.calls.length, 0)
})

test('rejects foreign origins, content types, fetch sites, hosts and arbitrary routes', async (t) => {
  const s = await setup(t)
  for (const headers of [{ Origin: 'https://evil.example.invalid' },
    { 'Sec-Fetch-Site': 'cross-site' }, { 'Content-Type': 'text/plain' }]) {
    assert.equal((await s.call('/send', {}, headers)).status, 403)
  }
  for (const [method, path] of [['GET', '/send'], ['POST', '/send?url=evil'], ['POST', '/api/appointments'],
    ['DELETE', '/api/clinic-messages'], ['GET', '/.env']]) {
    assert.equal((await s.call(path, {}, {}, method)).status, 403)
  }
  const status = await new Promise((resolve, reject) => {
    const req = httpRequest(`${s.origin}/`, { headers: { Host: 'evil.example.invalid' } }, (res) => {
      res.resume(); resolve(res.statusCode)
    })
    req.on('error', reject); req.end()
  })
  assert.equal(status, 403)
  assert.equal(s.calls.length, 0)
})

test('only pinned logins are forwarded; no tokens/keys/provider bodies reach the browser', async (t) => {
  const s = await setup(t)
  const response = await s.login('sender')
  assert.deepEqual(await response.json(), { signed_in: 'sender', ready: false })
  assert.equal((await s.login('sender')).status, 409)
  assert.equal((await s.call('/login', { slot: 'other', password: 'synthetic', email: 'evil' })).status, 400)
  assert.equal((await s.login('arbitrary')).status, 400)
  for (const call of s.calls) {
    assert.ok(call.url.startsWith(`${LIVE_API}/api/`))
    assert.equal(call.credentials, 'omit')
    assert.equal(call.redirect, 'error')
    assert.equal(call.headers.Cookie, undefined)
    assert.ok(call.signal instanceof AbortSignal)
  }
})

for (const mode of ['role', 'email', 'duplicate', 'cache']) {
  test(`rejects invalid authoritative doctor identity: ${mode}`, async (t) => {
    const s = await setup(t, { upstream: async (url, init, fixture) => {
      const response = await fixture(url, init)
      if (!url.endsWith('/session')) return response
      const data = await response.json()
      if (mode === 'role') data.user.role = 'super_admin'
      if (mode === 'email') data.user.email = 'other@example.invalid'
      if (mode === 'duplicate') data.user.id = ids.sender
      return json(data, 200, mode !== 'cache')
    } })
    if (mode === 'duplicate') assert.equal((await s.login('sender')).status, 200)
    assert.equal((await s.login('other')).status, 403)
    assert.equal((await s.call('/send')).status, 401)
  })
}

test('failed login, malformed JSON and large body are bounded and sanitized', async (t) => {
  const s = await setup(t, { upstream: async () => json({ error: 'secret-provider' }, 401) })
  for (let i = 0; i < 3; i++) {
    const response = await s.login('sender')
    assert.equal(response.status, 401)
    assert.doesNotMatch(await response.text(), /secret-provider/)
  }
  assert.equal((await s.login('sender')).status, 409)
  assert.equal((await s.call('/login', '{')).status, 503)
  assert.equal((await s.call('/login', 'x'.repeat(4097))).status, 503)
  assert.equal(s.calls.length, 3)
})

test('one exact write and two actor-bound read-only receipts produce PASS', async (t) => {
  const s = await setup(t)
  await s.ready()
  assert.equal((await s.call('/send', { message: 'custom' })).status, 400)
  assert.equal((await s.call('/send')).status, 200)
  assert.equal((await s.call('/send')).status, 409)
  assert.equal((await s.login('other')).status, 409)
  const response = await s.call('/verify')
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), { passed: true, sender_receipt_saved: true,
    other_doctor_receipt_hidden: true, exactly_one_additional_reply: true, reply_dispatches: 1, no_store: true })
  const writes = s.calls.filter((item) => item.url.endsWith('/clinic-messages') && item.method === 'POST')
  assert.equal(writes.length, 1)
  assert.deepEqual(JSON.parse(writes[0].body), payload)
  const lookups = s.calls.filter((item) => item.url.endsWith('/receipt'))
  assert.equal(lookups.length, 2)
  assert.equal(lookups[0].headers['Idempotency-Key'], writes[0].headers['Idempotency-Key'])
  assert.equal(lookups[1].headers['Idempotency-Key'], writes[0].headers['Idempotency-Key'])
  assert.notEqual(lookups[0].headers.Authorization, lookups[1].headers.Authorization)
  assert.equal((await s.call('/verify')).status, 200)
  assert.equal((await s.call('/verify')).status, 409)
})

for (const mode of ['already-exists', 'unassigned', 'other-access', 'health', 'role-change']) {
  test(`preflight ${mode} consumes write budget without sending`, async (t) => {
    let sessions = 0
    const s = await setup(t, { upstream: async (url, init, fixture) => {
      if (url.endsWith('/session') && ++sessions > 2 && mode === 'role-change') return json({}, 403)
      if (url.endsWith('/health') && mode === 'health') return json({ clinic_reply_retry_enabled: false })
      if (url.includes('/clinic-messages?')) {
        const other = init.headers.Authorization === 'Bearer synthetic-other'
        if (!other && mode === 'already-exists') return json({ messages: [{ id: messageId, ...payload }] })
        if (!other && mode === 'unassigned') return json({ error: 'Appointment not found' }, 404)
        if (other && mode === 'other-access') return json({ messages: [] })
      }
      return fixture(url, init)
    } })
    await s.ready()
    assert.ok([403, 409].includes((await s.call('/send')).status))
    assert.equal((await s.call('/send')).status, 409)
    assert.equal(s.calls.filter((item) => item.url.endsWith('/clinic-messages')).length, 0)
  })
}

for (const mode of ['timeout', 'not-protected', 'wrong-message', 'no-store']) {
  test(`unconfirmed write ${mode} can never be resent or yield PASS`, async (t) => {
    const s = await setup(t, { upstream: async (url, init, fixture) => {
      const response = await fixture(url, init)
      if (!url.endsWith('/clinic-messages')) return response
      if (mode === 'timeout') throw new Error('secret-token-and-key')
      const data = await response.json()
      if (mode === 'not-protected') data.retry_protected = false
      if (mode === 'wrong-message') data.message.message = 'unexpected'
      return json(data, 201, mode !== 'no-store')
    } })
    await s.ready()
    const send = await s.call('/send')
    assert.equal(send.status, 503)
    assert.doesNotMatch(await send.text(), /secret-token-and-key/)
    assert.equal((await s.call('/send')).status, 409)
    assert.equal((await (await s.call('/verify')).json()).passed, false)
  })
}

for (const mode of ['foreign-saved', 'foreign-extra', 'owner-mismatch', 'no-store', 'extra-message']) {
  test(`verification ${mode} cannot falsely PASS`, async (t) => {
    let conversations = 0
    const s = await setup(t, { upstream: async (url, init, fixture) => {
      const response = await fixture(url, init)
      const data = await response.json()
      const other = init.headers.Authorization === 'Bearer synthetic-other'
      if (url.endsWith('/receipt')) {
        if (other && mode === 'foreign-saved') data.reply_receipt = { status: 'saved', appointment_id: TEST_APPOINTMENT, message_id: messageId }
        if (other && mode === 'foreign-extra') data.appointment_id = TEST_APPOINTMENT
        if (!other && mode === 'owner-mismatch') data.reply_receipt.message_id = ids.sender
        return json(data, response.status, mode !== 'no-store')
      }
      if (url.includes('/clinic-messages?') && !other && ++conversations > 1 && mode === 'extra-message') {
        data.messages.push({ id: ids.other, ...payload })
      }
      return json(data, response.status)
    } })
    await s.ready()
    assert.equal((await s.call('/send')).status, 200)
    assert.equal((await (await s.call('/verify')).json()).passed, false)
  })
}

test('session expiry blocks every action without forwarding', async (t) => {
  let now = Date.now()
  const s = await setup(t, { now: () => now })
  await s.ready()
  const before = s.calls.length
  now += 15 * 60_000
  assert.equal((await s.call('/send')).status, 410)
  assert.equal((await s.call('/verify')).status, 410)
  assert.equal(s.calls.length, before)
})

test('expiry during preflight prevents the reply dispatch', async (t) => {
  let now = Date.now()
  const s = await setup(t, { now: () => now, upstream: async (url, init, fixture) => {
    if (url.includes('/clinic-messages?') && init.headers.Authorization === 'Bearer synthetic-other') now += 15 * 60_000
    return fixture(url, init)
  } })
  await s.ready()
  assert.equal((await s.call('/send')).status, 410)
  assert.equal(s.calls.filter((item) => item.url.endsWith('/clinic-messages')).length, 0)
})

test('concurrent send consumes a single write budget before upstream work', async (t) => {
  let entered
  const start = new Promise((resolve) => { entered = resolve })
  let release
  const wait = new Promise((resolve) => { release = resolve })
  const s = await setup(t, { upstream: async (url, init, fixture) => {
    if (url.endsWith('/health')) { entered(); await wait }
    return fixture(url, init)
  } })
  await s.ready()
  const first = s.call('/send')
  await start
  assert.equal((await s.call('/send')).status, 409)
  release()
  assert.equal((await first).status, 200)
  assert.equal(s.calls.filter((item) => item.url.endsWith('/clinic-messages')).length, 1)
})
