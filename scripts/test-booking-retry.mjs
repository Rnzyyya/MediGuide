import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createBookingFixture } from './booking-accessibility-fixture.mjs'
import { createBookingSubmissionGuard, createBookingRequestKey } from '../src/services/bookingSubmission.js'

const synthetic = { patient_name: 'Synthetic UI Patient', contact_number: '09170000001', concern: 'Synthetic UI check', date_of_birth: '2000-01-01', consent_to_data_processing: true, schedule_id: 'fixture-shift', preferred_time: '10:00:00' }
const keyAt = (time) => `v1.${Math.floor(time / 1000)}.11111111-1111-4111-8111-111111111111`

test('retry snapshots JSON and immutable file selections without storing patient data or keys', () => {
  const stored = new Map()
  const storage = { getItem: (key) => stored.get(key), setItem: (key, value) => stored.set(key, value), removeItem: (key) => stored.delete(key) }
  const guard = createBookingSubmissionGuard(storage, createBookingRequestKey)
  const payload = structuredClone(synthetic)
  const file = new File(['Synthetic only'], 'synthetic.txt')
  const files = [['company_id', file]]
  assert.equal(guard.begin(payload, files), true)
  payload.concern = 'Changed after submission'
  files.length = 0
  guard.payload.concern = 'Changed getter value'
  assert.deepEqual(guard.payload, synthetic)
  assert.equal(guard.files[0][1], file)
  assert.throws(() => guard.files.push(['doctor_referral', file]), TypeError)
  assert.throws(() => { guard.files[0][0] = 'doctor_referral' }, TypeError)
  assert.deepEqual([...stored.values()], ['pending'])
  guard.finish('uncertain')
  const restored = createBookingSubmissionGuard(storage, createBookingRequestKey)
  assert.equal(restored.blocked, true)
  assert.equal(restored.canRetry, false)
  assert.equal(restored.payload, null)
  assert.equal(restored.requestKey, '')
  assert.equal(restored.begin(synthetic), false)
  assert.equal(restored.beginRetry(), false)
})

test('retry is manual, synchronous and reuses one key; confirmation clears the memory snapshot', () => {
  let keys = 0
  const guard = createBookingSubmissionGuard(null, () => { keys++; return createBookingRequestKey() })
  assert.equal(guard.begin(synthetic), true)
  assert.equal(guard.beginRetry(), false)
  guard.finish('uncertain')
  const key = guard.requestKey
  assert.equal(guard.begin(synthetic), false)
  assert.equal(guard.beginRetry(), true)
  assert.equal(guard.beginRetry(), false)
  assert.equal(guard.confirmNotSaved(), false)
  assert.equal(guard.requestKey, key)
  assert.equal(keys, 1)
  guard.finish('saved')
  assert.equal(guard.payload, null)
  assert.deepEqual(guard.files, [])
  assert.equal(guard.requestKey, '')
  assert.equal(guard.beginRetry(), false)
})

test('expired and future-dated keys never start a retry', () => {
  let now = Date.now()
  const guard = createBookingSubmissionGuard(null, () => keyAt(now), () => now)
  guard.begin(synthetic)
  guard.finish('uncertain')
  now += 86400000
  assert.equal(guard.retryReason, 'expired')
  assert.equal(guard.beginRetry(), false)
  assert.equal(guard.blocked, true)
  const future = createBookingSubmissionGuard(null, () => keyAt(now + 180000), () => now)
  future.begin(synthetic)
  future.finish('uncertain')
  assert.equal(future.beginRetry(), false)
})

test('terminal errors require clinic confirmation; legacy or restored requests cannot retry', () => {
  for (const code of ['booking_key_conflict', 'booking_key_expired', 'booking_request_gone', 'booking_key_invalid']) {
    const guard = createBookingSubmissionGuard(null, createBookingRequestKey)
    guard.begin(synthetic)
    guard.finish('uncertain', { code })
    assert.equal(guard.retryReason, 'terminal')
    assert.equal(guard.beginRetry(), false)
    assert.equal(guard.confirmNotSaved(), true)
    assert.equal(guard.payload, null)
    assert.equal(guard.blocked, false)
  }
  const legacy = createBookingSubmissionGuard(null)
  legacy.begin(synthetic)
  legacy.finish('uncertain')
  assert.equal(legacy.canRetry, false)
})

test('busy and rate-limited retries preserve uncertainty and impose a manual cooldown', () => {
  for (const [error, wait] of [[{ code: 'booking_in_progress' }, 5000], [{ status: 429 }, 30000]]) {
    let now = Date.now()
    const guard = createBookingSubmissionGuard(null, () => keyAt(now), () => now)
    guard.begin(synthetic)
    guard.finish('uncertain', error)
    assert.equal(guard.retryReason, 'wait')
    assert.equal(guard.beginRetry(), false)
    now += wait
    assert.equal(guard.beginRetry(), true)
    guard.finish('uncertain', { status: 400 })
    assert.equal(guard.blocked, true)
    assert.deepEqual(guard.payload, synthetic)
  }
})

test('storage or snapshot failure cannot bypass the pending lock', () => {
  const storage = { getItem() { throw Error('blocked') }, setItem() { throw Error('blocked') }, removeItem() { throw Error('blocked') } }
  const guard = createBookingSubmissionGuard(storage, createBookingRequestKey)
  const cyclic = {}; cyclic.self = cyclic
  assert.throws(() => guard.begin(cyclic), TypeError)
  assert.equal(guard.blocked, false)
  guard.begin(synthetic)
  guard.finish('uncertain')
  assert.equal(guard.begin(synthetic), false)
  assert.equal(guard.beginRetry(), true)
})

for (const retryFault of ['saved', 'unsaved', 'incomplete', 'busy', 'rate-limit', 'expired', 'gone', 'conflict']) {
  test(`synthetic HTTP ${retryFault}: one booking with the original key and payload, never a fresh attempt`, async () => {
    const server = createBookingFixture({ workflow: true, retryFault })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    let now = Date.now()
    const guard = createBookingSubmissionGuard(null, () => keyAt(now), () => now)
    const post = () => fetch(`http://127.0.0.1:${server.address().port}/api/appointments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': guard.requestKey }, body: JSON.stringify(guard.payload),
    })
    try {
      guard.begin(synthetic)
      const first = await post()
      assert.equal(first.status, retryFault === 'incomplete' ? 200 : 503)
      guard.finish('uncertain')
      assert.equal(server.bookingMetrics.posts, 1)
      assert.equal(guard.begin(synthetic), false)
      assert.equal(guard.beginRetry(), true)
      const retry = await post()
      const data = await retry.json()
      if (['expired', 'gone', 'conflict'].includes(retryFault)) {
        guard.finish('uncertain', { status: retry.status, code: data.code })
        assert.equal(guard.canRetry, false)
        assert.equal(guard.blocked, true)
      } else {
        if (['busy', 'rate-limit'].includes(retryFault)) {
          guard.finish('uncertain', { status: retry.status, code: data.code })
          assert.equal(guard.beginRetry(), false)
          now += 30000
          assert.equal(guard.beginRetry(), true)
          const final = await post()
          assert.equal(final.status, 200)
          assert.equal((await final.json()).access_code, 'FIXTUREONLY')
        } else {
          assert.equal(retry.status, retryFault === 'unsaved' ? 201 : 200)
          assert.equal(data.appointment.preferred_time, synthetic.preferred_time)
          assert.equal(data.access_code, 'FIXTUREONLY')
        }
        guard.finish('saved')
        assert.equal(guard.blocked, false)
      }
      assert.equal(server.bookingMetrics.inserts, 1)
    } finally { await new Promise((resolve) => server.close(resolve)) }
  })
}

test('changed payload with the same key is rejected without a second synthetic insert', async () => {
  const server = createBookingFixture({ workflow: true, retryFault: 'saved' })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const key = createBookingRequestKey()
  const post = (payload) => fetch(`http://127.0.0.1:${server.address().port}/api/appointments`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify(payload) })
  try {
    await post(synthetic)
    const changed = await post({ ...synthetic, preferred_time: '11:00:00' })
    assert.equal(changed.status, 409)
    assert.equal((await changed.json()).code, 'booking_key_conflict')
    assert.equal(server.bookingMetrics.inserts, 1)
  } finally { await new Promise((resolve) => server.close(resolve)) }
})

test('booking UI retries only the snapshot, locks editing, and uploads only after confirmation', () => {
  const source = readFileSync('src/pages/Appointments.jsx', 'utf8')
  const retry = source.slice(source.indexOf('async function retrySubmittedBooking'), source.indexOf('async function sendPreparedBooking'))
  assert.match(retry, /submissionGuard.beginRetry\(\)/)
  assert.match(retry, /sendPreparedBooking\(submissionGuard.payload, submissionGuard.files, true\)/)
  assert.doesNotMatch(retry, /buildAppointmentPayload|bookingStepError|setTimeout/)
  assert.match(source, /const outcome = retry \? 'uncertain' : bookingFailureOutcome\(err\)/)
  assert.match(source, /fieldset className="booking-form-fields" disabled=\{isSaving \|\| submissionUnconfirmed\}/)
  assert.ok(source.indexOf("submissionGuard.finish('saved')") < source.indexOf('await uploadAppointmentDocument('))
  assert.match(source, /if \(newAccessCode\) accessPanelRef.current\?\.focus\(\)/)
})
