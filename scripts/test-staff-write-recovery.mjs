import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import test from 'node:test'
import { createStaffWriteRecovery, UNCONFIRMED_STAFF_WRITE } from '../src/services/staffWriteRecovery.js'
import { createClinicRequester } from '../src/services/clinicRequest.js'
import { createAdminLayoutFixture } from './admin-layout-fixture.mjs'

function memoryStorage() {
  const values = new Map()
  return { values, getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) }
}

function setup(t, respond, options = {}) {
  const storage = options.storage || memoryStorage()
  const recovery = options.recovery || createStaffWriteRecovery(storage)
  const calls = []
  let cleared = 0
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, ...init })
    return respond(url, init)
  })
  const request = createClinicRequester({
    apiUrl: 'https://clinic.example.invalid', recovery,
    getAdminAccessToken: async () => options.token === null ? null : 'synthetic-token',
    clearAdminSession: () => { cleared += 1 },
  })
  return { request, recovery, storage, calls, cleared: () => cleared }
}

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
const write = { admin: true, method: 'POST', body: JSON.stringify({ full_name: 'Synthetic Patient' }) }
const uncertain = (error) => error.staffWriteUncertain === true && error.message === UNCONFIRMED_STAFF_WRITE

test('marker is written before dispatch without any identity, payload, endpoint or credential', (t) => {
  const storage = memoryStorage()
  const state = setup(t, () => {
    assert.deepEqual([...storage.values.values()], ['pending'])
    assert.equal(state.recovery.getSnapshot().status, 'pending')
    return json({ patient: { id: 'synthetic-id' } })
  }, { storage })
  return state.request('/api/patients', write).then(() => assert.equal(storage.values.size, 0))
})

test('uncertainty persists across reload and cannot be cleared by unrelated or stale completions', () => {
  const storage = memoryStorage()
  const recovery = createStaffWriteRecovery(storage)
  const ticket = recovery.begin()
  recovery.finish({}, 'confirmed')
  recovery.finish(null, 'confirmed')
  assert.equal(recovery.getSnapshot().status, 'pending')
  assert.equal(recovery.acknowledge('CHECKED'), false)
  recovery.finish(ticket, 'uncertain')
  recovery.finish(ticket, 'confirmed')
  assert.equal(recovery.getSnapshot().status, 'uncertain')
  const reloaded = createStaffWriteRecovery(storage)
  assert.equal(reloaded.getSnapshot().status, 'uncertain')
  assert.throws(() => reloaded.begin(), /could not be confirmed/)
  assert.equal(reloaded.acknowledge('checked'), false)
  assert.equal(reloaded.acknowledge(''), false)
  assert.equal(reloaded.acknowledge('CHECKED'), true)
  assert.equal(reloaded.getSnapshot().status, 'ready')
  assert.equal(storage.values.size, 0)
})

test('subscriptions publish stable snapshots and confirmed/rejected results release the marker', () => {
  const recovery = createStaffWriteRecovery(memoryStorage())
  const states = []
  const unsubscribe = recovery.subscribe(() => states.push(recovery.getSnapshot().status))
  assert.equal(recovery.getSnapshot(), recovery.getSnapshot())
  recovery.finish(recovery.begin(), 'confirmed')
  recovery.finish(recovery.begin(), 'rejected')
  assert.deepEqual(states, ['pending', 'ready', 'pending', 'ready'])
  unsubscribe()
  recovery.begin()
  assert.equal(states.length, 4)
})

for (const operation of ['getItem', 'setItem', 'removeItem', 'getter']) {
  test(`unavailable storage (${operation}) fails closed`, async (t) => {
    const storage = memoryStorage()
    if (operation !== 'getter') storage[operation] = () => { throw new Error('storage denied') }
    const recovery = createStaffWriteRecovery(operation === 'getter' ? () => { throw new Error('storage denied') } : storage)
    const state = setup(t, () => json({ patient: { id: 'saved' } }), { storage, recovery })
    if (operation === 'removeItem') await state.request('/api/patients', write)
    else await assert.rejects(state.request('/api/patients', write))
    assert.deepEqual(recovery.getSnapshot(), { status: 'uncertain', storageUnavailable: true })
    assert.equal(state.calls.length, operation === 'removeItem' ? 1 : 0)
    assert.equal(recovery.acknowledge('CHECKED'), operation === 'setItem')
  })
}

for (const status of [400, 401, 403, 404, 405, 409, 413, 422, 429]) {
  test(`explicit JSON ${status} rejection permits a corrected user submission`, async (t) => {
    const state = setup(t, () => json({ error: 'Synthetic rejection' }, status))
    await assert.rejects(state.request('/api/patients', write), (error) => error.status === status && !error.staffWriteUncertain)
    assert.equal(state.recovery.getSnapshot().status, 'ready')
    assert.equal(state.storage.values.size, 0)
    assert.equal(state.cleared(), status === 401 ? 1 : 0)
    assert.equal(state.calls.length, 1)
  })
}

for (const status of [408, 500, 502, 503, 504]) {
  test(`HTTP ${status} is uncertain rather than permission to repeat a potentially committed write`, async (t) => {
    const state = setup(t, () => json({ error: 'Synthetic server failure' }, status))
    await assert.rejects(state.request('/api/patients', write), uncertain)
    await assert.rejects(state.request('/api/patients', write), uncertain)
    assert.equal(state.calls.length, 1)
    assert.equal(state.recovery.getSnapshot().status, 'uncertain')
  })
}

for (const body of ['', '{}', 'null', '[]', '"saved"', '{"patient":null}', '{"patient":{}}', '{"patient":{"id":123}}', '{"message":"unrelated"}', '{"error":"bad"}']) {
  test(`invalid staff confirmation ${body || '(empty)'} stays locked`, async (t) => {
    const state = setup(t, () => new Response(body, { status: 200 }))
    await assert.rejects(state.request('/api/patients', write), uncertain)
    assert.equal(state.recovery.getSnapshot().status, 'uncertain')
    assert.equal(state.calls.length, 1)
  })
}

test('an unstructured 4xx response is not a trustworthy rejection receipt', async (t) => {
  const state = setup(t, () => json({}, 400))
  await assert.rejects(state.request('/api/patients', write), uncertain)
})

test('lost confirmation after a simulated committed write never automatically resends', async (t) => {
  let saved = 0
  const state = setup(t, (_url, options) => {
    if ((options.method || 'GET') === 'GET') return json({ patients: [] })
    saved += 1
    throw new TypeError('Synthetic connection lost after save')
  })
  await assert.rejects(state.request('/api/patients', write), uncertain)
  await state.request('/api/patients', { admin: true })
  assert.equal(state.recovery.getSnapshot().status, 'uncertain', 'a GET is not proof that the original operation stopped')
  await assert.rejects(state.request('/api/patients', write), uncertain)
  assert.equal(saved, 1)
  assert.equal(state.calls.length, 2)
})

test('timed-out staff writes stay uncertain after AbortError', async (t) => {
  const state = setup(t, (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
  }))
  await assert.rejects(state.request('/api/patients', { ...write, timeoutMs: 10 }), (error) => uncertain(error) && error.code === 'request_timeout')
  assert.equal(state.calls.length, 1)
  assert.equal(state.recovery.getSnapshot().status, 'uncertain')
})

test('missing authentication does not dispatch or leave an unconfirmed-write marker', async (t) => {
  const state = setup(t, () => { throw new Error('Must not dispatch') }, { token: null })
  await assert.rejects(state.request('/api/patients', write), (error) => error.status === 401)
  assert.equal(state.calls.length, 0)
  assert.equal(state.recovery.getSnapshot().status, 'ready')
})

test('successful write followed by a failed GET does not misclassify the write or retry it', async (t) => {
  const state = setup(t, (_url, options) => {
    if (options.method === 'POST') return json({ patient: { id: 'saved' } })
    throw new Error('Synthetic refresh failure')
  })
  await state.request('/api/patients', write)
  await assert.rejects(state.request('/api/patients', { admin: true }), /refresh failure/)
  assert.equal(state.recovery.getSnapshot().status, 'ready')
  assert.equal(state.calls.filter((call) => call.method === 'POST').length, 1)
})

test('uncertain atomic clinic reply blocks another message or summary write', async (t) => {
  const state = setup(t, () => Promise.reject(new Error('Lost message confirmation')))
  await assert.rejects(state.request('/api/clinic-messages', { admin: true, method: 'POST' }), uncertain)
  await assert.rejects(state.request('/api/clinic-messages', { admin: true, method: 'POST' }), uncertain)
  await assert.rejects(state.request('/api/appointments/appointment', { admin: true, method: 'PATCH' }), uncertain)
  assert.equal(state.calls.length, 1)
})

test('public booking and multipart headers remain unchanged and bypass staff recovery', async (t) => {
  const state = setup(t, () => json({ appointment: { id: 'public' } }))
  const ticket = state.recovery.begin()
  state.recovery.finish(ticket, 'uncertain')
  const body = new FormData()
  body.append('file', 'synthetic')
  await state.request('/api/appointments', { method: 'POST', accessCode: 'synthetic-code', headers: { 'X-Booking-Request-Key': 'synthetic-key' }, body })
  const call = state.calls[0]
  assert.equal(call.headers.Authorization, undefined)
  assert.equal(call.headers['Content-Type'], undefined)
  assert.equal(call.headers['X-Appointment-Access-Code'], 'synthetic-code')
  assert.equal(call.headers['X-Booking-Request-Key'], 'synthetic-key')
  assert.equal(call.body, body)
  assert.equal(state.recovery.getSnapshot().status, 'uncertain')
})

for (const [path, data, method = 'POST'] of [
  ['/api/patients', { patient: { id: 'p' } }],
  ['/api/patients/p/encounters', { encounter: { id: 'e' } }],
  ['/api/encounters/e/amendments', { amendment: { id: 'a' } }],
  ['/api/patients/p/documents', { document: { id: 'd' } }],
  ['/api/documents/d/archive', { document: { id: 'd' } }],
  ['/api/doctors', { doctor: { id: 'd' } }],
  ['/api/schedules', { schedule: { id: 's' } }],
  ['/api/staff/u/archive', { staff: { user_id: 'u' }, doctor: null }],
  ['/api/staff/requests/u/approve', { staff: { user_id: 'u' } }],
  ['/api/staff/requests/u/decline', { status: 'declined' }],
  ['/api/appointments/a', { appointment: { id: 'a' } }, 'PATCH'],
  ['/api/clinic-messages', { message: { id: 'm' } }],
  ['/api/doctors/d', { deleted: true, id: 'd' }, 'DELETE'],
  ['/api/privacy/retention-cleanup', { scope: 'booking_details_only', clinical_records_retained: true }],
]) {
  test(`existing ${method} ${path} success contract unlocks the next deliberate action`, async (t) => {
    const state = setup(t, () => json(data))
    assert.deepEqual(await state.request(path, { admin: true, method }), data)
    assert.equal(state.recovery.getSnapshot().status, 'ready')
    assert.equal(state.calls[0].headers.Authorization, 'Bearer synthetic-token')
  })
}

test('recovery controls require acknowledgement, clear drafts, focus workspace and never resend', async () => {
  const source = (file) => readFile(new URL(file, import.meta.url), 'utf8')
  const notice = await source('../src/pages/StaffWriteRecoveryNotice.jsx')
  assert.match(notice, /checked && confirmation === 'CHECKED' && !pending/)
  assert.match(notice, /disabled=\{!checked \|\| confirmation !== 'CHECKED' \|\| pending\}/)
  assert.match(notice, /role="alert"/)
  assert.match(notice, /headingRef\.current\?\.focus/)
  const page = await source('../src/pages/ClinicAdmin.jsx')
  const start = page.indexOf('function clearWorkspaceDrafts(')
  const end = page.indexOf('\n  }', start)
  const acknowledge = page.slice(start, end)
  for (const name of ['setReplyDrafts', 'setAppointmentEdits', 'setDoctorEdits', 'setWorkspaceRevision']) assert.ok(acknowledge.includes(name))
  assert.match(acknowledge, /workspaceContentRef\.current\?\.focus/)
  assert.match(acknowledge, /loadAdminData\(\)/)
  assert.doesNotMatch(acknowledge, /sendClinicMessage|updateAppointment|createPatient|request\(/)
  assert.match(page, /staffWriteRecovery\.acknowledge\(confirmation\)/)
  assert.match(page, /clearWorkspaceDrafts\('Verification acknowledged/)
  assert.match(page, /writeRecovery.status === 'uncertain'/)
  for (const child of ['ClinicPatients', 'ClinicStaff', 'ArchivedStaff']) assert.match(page, new RegExp(`<${child}\\b[^>]*writeBlocked=\\{writeBlocked\\}`, 's'))
  for (const dialog of ['DeleteRecordDialog', 'RetentionCleanupDialog']) assert.match(await source(`../src/pages/${dialog}.jsx`), /disabled=\{[^}]*writeBlocked/)
  for (const file of ['ClinicAdmin', 'ClinicPatients', 'ClinicStaff', 'ArchivedStaff']) {
    const jsx = await source(`../src/pages/${file}.jsx`)
    for (const [button] of jsx.matchAll(/<button\b[\s\S]*?<\/button>/g)) {
      if (!/onClick=\{guard(?:Staff)?Mutation\(/.test(button) || button.includes('handleRetentionPreview')) continue
      assert.match(button, /disabled=\{[^}]*?(?:writeBlocked|savingAccess)/, `${file} mutation control stays visibly disabled`)
    }
  }
})

test('clinic reply uses one existing message request and sends no copied patient identity', async () => {
  const page = await readFile(new URL('../src/pages/ClinicAdmin.jsx', import.meta.url), 'utf8')
  const start = page.indexOf('async function sendReply(')
  const reply = page.slice(start, page.indexOf('\n  }', start))
  assert.equal((reply.match(/await sendClinicMessage\(/g) || []).length, 1)
  assert.doesNotMatch(reply, /updateAppointment\(|patient_name:|contact_number:/)
  assert.match(reply, /if \(!viewScope\.isCurrent\(\)\) return/)
  const service = await readFile(new URL('../src/services/appointmentService.js', import.meta.url), 'utf8')
  const send = service.slice(service.indexOf('export function sendClinicMessage'), service.indexOf('export function previewRetentionCleanup'))
  assert.match(send, /request\('\/api\/clinic-messages'/)
})

test('opt-in unconfirmed fixture never saves a record and leaves default rejection behavior intact', async () => {
  for (const uncertainMutations of [false, true]) {
    const server = createAdminLayoutFixture({ uncertainMutations })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = `http://127.0.0.1:${server.address().port}`
    try {
      const before = await (await fetch(`${base}/api/patients`)).json()
      assert.equal((await fetch(`${base}/api/patients`, { method: 'POST' })).status, uncertainMutations ? 503 : 405)
      assert.deepEqual(await (await fetch(`${base}/api/patients`)).json(), before)
      assert.deepEqual(await (await fetch(`${base}/_fixture/mutation-counts`)).json(), { 'POST /api/patients': 1 })
    } finally {
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
    }
  }
})
