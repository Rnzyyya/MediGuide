import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createBookingFixture } from './booking-accessibility-fixture.mjs'

const synthetic = { patient_name: 'Synthetic UI Patient', contact_number: '09170000001', concern: 'Synthetic UI check', date_of_birth: '2000-01-01', consent_to_data_processing: true, schedule_id: 'fixture-shift', preferred_time: '10:00:00' }
async function withFixture(run) {
  const server = createBookingFixture({ workflow: true })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try { await run(`http://127.0.0.1:${server.address().port}`) } finally { await new Promise((resolve) => server.close(resolve)) }
}
const json = (method, body, code = '') => ({ method, headers: { 'Content-Type': 'application/json', ...(code ? { 'X-Appointment-Access-Code': code } : {}) }, body: JSON.stringify(body) })

test('opt-in workflow verifies create, lookup, exact time, reschedule, and released/reserved slots', async () => {
  await withFixture(async (base) => {
    const created = await fetch(`${base}/api/appointments`, json('POST', synthetic))
    assert.equal(created.status, 201)
    const data = await created.json()
    assert.equal(data.access_code, 'FIXTUREONLY')
    assert.equal(data.appointment.preferred_time, '10:00:00')
    const patch = await fetch(`${base}/api/appointments/${data.appointment.id}`, json('PATCH', { schedule_id: 'fixture-shift-b', preferred_time: '14:30:00' }, 'FIXTUREONLY'))
    assert.equal(patch.status, 200)
    const lookup = await (await fetch(`${base}/api/appointments`, { headers: { 'X-Appointment-Access-Code': 'FIXTUREONLY' } })).json()
    assert.equal(lookup.appointments[0].doctor_id, 'fixture-doctor-b')
    assert.equal(lookup.appointments[0].preferred_time, '14:30:00')
    const schedules = await (await fetch(`${base}/api/schedules`)).json()
    assert.deepEqual(schedules.schedules[0].booked_times, ['09:30:00'])
    assert.deepEqual(schedules.schedules[1].booked_times, ['14:30:00'])
  })
})

test('workflow is isolated per run and rejects non-synthetic, unauthorized and non-local writes', async () => {
  await withFixture(async (base) => {
    assert.equal((await fetch(`${base}/api/appointments`, json('POST', { ...synthetic, patient_name: 'Unknown' }))).status, 400)
    assert.equal((await fetch(`${base}/api/appointments`, { ...json('POST', synthetic), headers: { 'Content-Type': 'application/json', Origin: 'https://example.com' } })).status, 403)
    assert.equal((await fetch(`${base}/api/appointments/fixture-created-appointment`, json('PATCH', {}, 'wrong'))).status, 403)
    const lookup = await (await fetch(`${base}/api/appointments`, { headers: { 'X-Appointment-Access-Code': 'FIXTUREONLY' } })).json()
    assert.deepEqual(lookup.appointments, [])
    assert.equal((await fetch(`${base}/api/appointments`, json('POST', { ...synthetic, preferred_time: '09:30:00' }))).status, 409)
    assert.equal((await fetch(`${base}/api/appointments`, json('POST', { ...synthetic, preferred_time: '08:59:00' }))).status, 409)
    assert.equal((await fetch(`${base}/api/appointments`, json('POST', { ...synthetic, preferred_time: '13:60:00' }))).status, 409)
  })
  assert.throws(() => createBookingFixture({ workflow: true, failure: 'timeout' }), /cannot be combined/)
})

test('reschedule locks synchronously, disables controls, and refreshes availability after success', () => {
  const source = readFileSync('src/pages/Appointments.jsx', 'utf8')
  const handler = source.slice(source.indexOf('async function saveReschedule'), source.indexOf('async function changeStatus'))
  assert.match(handler, /if \(reschedulePendingRef.current\) return/)
  assert.ok(handler.indexOf('reschedulePendingRef.current = true') < handler.indexOf('await updateAppointment'))
  assert.match(handler, /rescheduleTimeGroups.some/)
  assert.match(handler, /listSchedules\(\{ availableOnly: true \}\)/)
  assert.match(handler, /finally \{\s+reschedulePendingRef.current = false/)
  assert.match(source, /aria-busy=\{reschedulingId === appointment.id\}/)
})

test('manual minute survives a synthetic create, lookup and reschedule without rounding', async () => {
  await withFixture(async (base) => {
    assert.equal((await fetch(`${base}/api/appointments`, json('POST', { ...synthetic, preferred_time: '10:17:30' }))).status, 409)
    const created = await fetch(`${base}/api/appointments`, json('POST', { ...synthetic, preferred_time: '10:17:00' }))
    assert.equal(created.status, 201)
    const data = await created.json()
    assert.equal(data.appointment.preferred_time, '10:17:00')
    const changed = await fetch(`${base}/api/appointments/${data.appointment.id}`, json('PATCH', { schedule_id: 'fixture-shift-b', preferred_time: '14:43:00' }, 'FIXTUREONLY'))
    assert.equal(changed.status, 200)
    const lookup = await (await fetch(`${base}/api/appointments`, { headers: { 'X-Appointment-Access-Code': 'FIXTUREONLY' } })).json()
    assert.equal(lookup.appointments[0].preferred_time, '14:43:00')
  })
})
