import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { createClinicReplyRecovery, REPLY_NOT_CONFIRMED } from '../src/services/clinicReplyRecovery.js'
import { createClinicRequester } from '../src/services/clinicRequest.js'
import { createStaffWriteRecovery } from '../src/services/staffWriteRecovery.js'
import { once } from 'node:events'
import { createAdminLayoutFixture } from './admin-layout-fixture.mjs'

const actor = '10000000-0000-4000-8000-000000000001'
const appointmentId = '20000000-0000-4000-8000-000000000002'
const messageId = '30000000-0000-4000-8000-000000000003'
const key = `v1.${Math.floor(Date.now() / 1000)}.40000000-0000-4000-8000-000000000004`
const payload = { appointment_id: appointmentId, sender: 'clinic', message: 'Synthetic private reply' }
const success = { message: { id: messageId, appointment_id: appointmentId, sender: 'clinic', message: payload.message }, retry_protected: true, replayed: false }
const receipt = { reply_receipt: { status: 'saved', appointment_id: appointmentId, message_id: messageId } }
const json = (data, status = 200) => new Response(JSON.stringify(data), { status })
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done }); return { promise, resolve } }

function setup(t, options = {}) {
  const values = new Map()
  const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) }
  const recovery = createStaffWriteRecovery(storage)
  let identity = actor
  let scope = {}
  const calls = []
  const getActorId = () => identity
  const getIdentityScope = () => scope
  const switchAccount = (next) => { identity = next; scope = {}; recovery.forgetReplyContext() }
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, ...init })
    if (url.endsWith('/api/health')) return options.health ? options.health() : json({ clinic_reply_retry_enabled: true })
    if (url.endsWith('/receipt')) return options.lookup ? options.lookup() : json(receipt)
    assert.deepEqual([...values.values()], ['pending'])
    return options.post ? options.post() : json(success, 201)
  })
  const request = createClinicRequester({ apiUrl: 'https://synthetic.example.invalid', recovery, getActorId, getIdentityScope,
    getAdminAccessToken: options.token || (async () => 'synthetic-token'), clearAdminSession: () => switchAccount(null) })
  const replies = createClinicReplyRecovery({ request, recovery, getActorId, getIdentityScope, makeKey: () => key })
  return { replies, recovery, request, storage, values, calls, switchAccount, getActorId }
}

async function uncertain(state) {
  await assert.rejects(state.replies.send(payload), (error) => error.staffWriteUncertain === true)
  assert.equal(state.recovery.getSnapshot().status, 'uncertain')
}

test('enabled reply uses one keyed POST and strict confirmation; keys and PHI never persist', async (t) => {
  const state = setup(t)
  assert.deepEqual(await state.replies.send(payload), success)
  const post = state.calls.find((call) => call.method === 'POST')
  assert.equal(post.headers['Idempotency-Key'], key)
  assert.equal(post.headers.Authorization, 'Bearer synthetic-token')
  assert.deepEqual(JSON.parse(post.body), payload)
  assert.equal('replyContext' in post, false, 'internal context is not a fetch option')
  assert.equal(state.calls.filter((call) => call.method === 'POST').length, 1)
  assert.equal(state.values.size, 0)
  assert.equal(state.recovery.getReplyContext(actor), null)
})

for (const capability of [false, undefined, 'true', null]) {
  test(`non-enabled capability (${capability}) keeps the legacy unkeyed reply contract`, async (t) => {
    const state = setup(t, { health: () => json({ clinic_reply_retry_enabled: capability }), post: () => json({ message: success.message }, 201) })
    await state.replies.send(payload)
    assert.equal(state.calls[1].headers['Idempotency-Key'], undefined)
    assert.equal(state.recovery.getSnapshot().status, 'ready')
  })
}

test('capability failure never automatically retries the reply POST', async (t) => {
  const state = setup(t, { health: () => { throw new Error('Synthetic offline health') }, post: () => json({ message: success.message }, 201) })
  await state.replies.send(payload)
  assert.equal(state.calls.filter((call) => call.method === 'POST').length, 1)
  assert.equal(state.calls[1].headers['Idempotency-Key'], undefined)
})

test('lost saved-reply confirmation resolves only by explicit GET; no resend or payload transmission', async (t) => {
  const state = setup(t, { post: () => { throw new Error('Synthetic lost confirmation after commit') } })
  await uncertain(state)
  assert.deepEqual([...state.values.values()], ['pending'])
  await assert.rejects(state.replies.send(payload))
  assert.equal(state.calls.length, 2)
  assert.equal(await state.replies.check(), true)
  const lookup = state.calls[2]
  assert.equal(lookup.url, 'https://synthetic.example.invalid/api/clinic-messages/receipt')
  assert.equal(lookup.method, undefined)
  assert.equal(lookup.body, undefined)
  assert.equal(lookup.cache, 'no-store')
  assert.equal(lookup.headers['Idempotency-Key'], key)
  assert.equal(state.calls.filter((call) => call.method === 'POST').length, 1)
  assert.equal(state.recovery.getSnapshot().status, 'ready')
  assert.equal(state.values.size, 0)
})

for (const data of [null, {}, [], { reply_receipt: { status: 'not_confirmed' } },
  { reply_receipt: { ...receipt.reply_receipt, appointment_id: actor } },
  { reply_receipt: { ...receipt.reply_receipt, message_id: 'invalid' } },
  { ...receipt, error: 'Invalid' }]) {
  test(`missing or malformed receipt stays locked: ${JSON.stringify(data)}`, async (t) => {
    const state = setup(t, { post: () => json({ error: 'Synthetic uncertain send' }, 503), lookup: () => json(data) })
    await uncertain(state)
    await assert.rejects(state.replies.check(), { message: REPLY_NOT_CONFIRMED })
    assert.equal(state.recovery.getSnapshot().status, 'uncertain')
    assert.deepEqual([...state.values.values()], ['pending'])
    assert.equal(state.calls.filter((call) => call.method === 'POST').length, 1)
  })
}

for (const status of [401, 403, 404, 409, 410, 429, 503]) {
  test(`receipt HTTP ${status} is not permission to resend`, async (t) => {
    const state = setup(t, { post: () => json({ error: 'Synthetic uncertainty' }, 503), lookup: () => json({ error: 'Synthetic lookup failure' }, status) })
    await uncertain(state)
    await assert.rejects(state.replies.check())
    assert.equal(state.recovery.getSnapshot().status, 'uncertain')
    assert.equal(state.calls.filter((call) => call.method === 'POST').length, 1)
  })
}

for (const code of ['clinic_reply_in_progress', 'clinic_reply_key_expired', 'clinic_reply_key_conflict', 'clinic_reply_gone']) {
  test(`keyed POST ${code} retains its unresolved marker`, async (t) => {
    const state = setup(t, { post: () => json({ error: 'Verify earlier reply', code }, code === 'clinic_reply_gone' ? 410 : 409) })
    await uncertain(state)
    assert.ok(state.recovery.getReplyContext(actor))
    await assert.rejects(state.request('/api/patients', { admin: true, method: 'POST', body: '{}' }))
    assert.equal(state.calls.length, 2)
  })
}

for (const data of [{ message: success.message }, { ...success, retry_protected: false },
  { ...success, message: { ...success.message, appointment_id: actor } },
  { ...success, message: { ...success.message, sender: 'user' } },
  { ...success, message: { ...success.message, message: 'Other reply' } },
  { ...success, message: { ...success.message, id: 'invalid' } }]) {
  test(`keyed success must match the actual reply: ${JSON.stringify(data)}`, async (t) => {
    const state = setup(t, { post: () => json(data, 201) })
    await uncertain(state)
  })
}

test('same-tick send and check duplicates never create a second request', async (t) => {
  const health = deferred()
  const lookup = deferred()
  const state = setup(t, { health: () => health.promise, post: () => json({ error: 'Uncertain' }, 503), lookup: () => lookup.promise })
  const send = uncertain(state)
  await assert.rejects(state.replies.send(payload))
  health.resolve(json({ clinic_reply_retry_enabled: true }))
  await send
  const check = state.replies.check()
  await assert.rejects(state.replies.check())
  lookup.resolve(json(receipt))
  await check
  assert.equal(state.calls.length, 3)
})

test('reload retains only the marker, not reply keys, record IDs or identity', async (t) => {
  const state = setup(t, { post: () => json({ error: 'Uncertain' }, 503) })
  await uncertain(state)
  const reloaded = createStaffWriteRecovery(state.storage)
  assert.equal(reloaded.getSnapshot().status, 'uncertain')
  assert.equal(reloaded.getReplyContext(actor), null)
  assert.deepEqual([...state.values.values()], ['pending'])
})

test('sign-out and re-entry invalidate a delayed lookup even for the same account', async (t) => {
  const lookup = deferred()
  const state = setup(t, { post: () => json({ error: 'Uncertain' }, 503), lookup: () => lookup.promise })
  await uncertain(state)
  const check = state.replies.check()
  await new Promise((resolve) => setImmediate(resolve))
  state.switchAccount(null)
  state.switchAccount(actor)
  lookup.resolve(json(receipt))
  await assert.rejects(check)
  assert.equal(state.recovery.getSnapshot().status, 'uncertain')
  assert.equal(state.recovery.getReplyContext(actor), null)
})

test('switching accounts during capability retrieval prevents dispatch', async (t) => {
  const health = deferred()
  const state = setup(t, { health: () => health.promise })
  const send = state.replies.send(payload)
  state.switchAccount(messageId)
  health.resolve(json({ clinic_reply_retry_enabled: true }))
  await assert.rejects(send)
  assert.equal(state.calls.length, 1)
  assert.equal(state.recovery.getSnapshot().status, 'ready')
})

test('switching accounts during token retrieval prevents dispatch', async (t) => {
  const token = deferred()
  const tokenState = setup(t, { token: () => token.promise })
  const tokenSend = tokenState.replies.send(payload)
  await new Promise((resolve) => setImmediate(resolve))
  tokenState.switchAccount(messageId)
  token.resolve('synthetic-token')
  await assert.rejects(tokenSend)
  assert.equal(tokenState.calls.length, 1)
})

test('same-account sign-out while POST is pending never confirms the old operation', async (t) => {
  const post = deferred()
  const state = setup(t, { post: () => post.promise })
  const send = uncertain(state)
  await new Promise((resolve) => setImmediate(resolve))
  state.switchAccount(null)
  state.switchAccount(actor)
  post.resolve(json(success, 201))
  await send
  assert.equal(state.recovery.getReplyContext(actor), null)
})

test('stale receipt cannot clear a later staff operation after manual review', async (t) => {
  const lookup = deferred()
  const state = setup(t, { post: () => json({ error: 'Uncertain' }, 503), lookup: () => lookup.promise })
  await uncertain(state)
  const check = state.replies.check()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(state.recovery.acknowledge('CHECKED'), true)
  const next = state.recovery.begin()
  lookup.resolve(json(receipt))
  await assert.rejects(check)
  assert.equal(state.recovery.getSnapshot().status, 'pending')
  state.recovery.finish(next, 'rejected')
})

test('receipt storage-clear failure stays locked', async (t) => {
  const state = setup(t, { post: () => json({ error: 'Uncertain' }, 503) })
  await uncertain(state)
  state.storage.removeItem = () => { throw new Error('Synthetic unavailable storage') }
  await assert.rejects(state.replies.check())
  assert.deepEqual(state.recovery.getSnapshot(), { status: 'uncertain', storageUnavailable: true })
})

test('UI resolution clears drafts, lookup feedback is scoped, and sign-out drops only in-memory context', async () => {
  const page = await readFile(new URL('../src/pages/ClinicAdmin.jsx', import.meta.url), 'utf8')
  assert.match(page, /await checkPendingClinicReply\(\)/)
  assert.match(page, /clearWorkspaceDrafts\('Earlier reply confirmed saved/)
  assert.match(page, /if \(viewScope\.isCurrent\(\)\) setReplyCheckNotice/)
  assert.match(page, /replyCheckPendingRef\.current/)
  const service = await readFile(new URL('../src/services/appointmentService.js', import.meta.url), 'utf8')
  assert.match(service, /subscribeToAdminSession\(/)
  assert.match(service, /staffWriteRecovery\.forgetReplyContext\(\)/)
  assert.match(service, /replyIdentityScope = \{\}/)
  const notice = await readFile(new URL('../src/pages/StaffWriteRecoveryNotice.jsx', import.meta.url), 'utf8')
  assert.match(notice, /onCheckReply && <button/)
  assert.match(notice, /disabled=\{pending\} onClick=\{onCheckReply\}/)
})

test('local recovery fixture commits a synthetic reply but loses confirmation, then checks without another write', async (t) => {
  const server = createAdminLayoutFixture({ replyWorkflow: true, replyRecovery: true, receiptMisses: 1 })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const base = `http://127.0.0.1:${server.address().port}`
  const initial = await (await fetch(`${base}/api/appointments?view=requests`)).json()
  const fixturePayload = { ...payload, appointment_id: initial.appointments[0].id }
  const headers = { 'Content-Type': 'application/json', 'Idempotency-Key': key }
  const post = await fetch(`${base}/api/clinic-messages`, { method: 'POST', headers, body: JSON.stringify(fixturePayload) })
  assert.equal(post.status, 503)
  assert.deepEqual(await (await fetch(`${base}/api/clinic-messages/receipt`, { headers })).json(), { reply_receipt: { status: 'not_confirmed' } })
  const confirmed = await (await fetch(`${base}/api/clinic-messages/receipt`, { headers })).json()
  assert.equal(confirmed.reply_receipt.status, 'saved')
  assert.equal(confirmed.reply_receipt.appointment_id, fixturePayload.appointment_id)
  const updated = await (await fetch(`${base}/api/appointments?view=requests`)).json()
  assert.equal(updated.messages.length, initial.messages.length + 1)
  assert.equal(updated.appointments[0].clinic_reply, payload.message)
  assert.deepEqual(await (await fetch(`${base}/_fixture/mutation-counts`)).json(), { 'POST /api/clinic-messages': 1, 'GET /api/clinic-messages/receipt': 2 })
})
