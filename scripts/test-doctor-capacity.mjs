import assert from 'node:assert/strict'
import test from 'node:test'
import { appointmentTimeGroups, availableTimesForShift, dailyCapacityMessage, dailyPatientLimitError, doctorDayCapacity } from '../src/services/appointmentForm.js'
import { bookingFailureOutcome, createBookingSubmissionGuard } from '../src/services/bookingSubmission.js'

const shift = {
  id: 'morning', doctor_id: 'a', schedule_date: '2099-01-06',
  start_time: '09:00', end_time: '10:00', is_available: true,
  daily_patient_limit: 30, daily_booked_count: 29,
}

test('daily limit accepts whole numbers 1 through 30 only', () => {
  for (let value = 1; value <= 30; value++) assert.equal(dailyPatientLimitError(value), '')
  for (const value of [0, -1, 31, 1.5, '30', null, undefined, true, NaN, Infinity]) {
    assert.ok(dailyPatientLimitError(value))
  }
})

test('daily capacity is shared by every shift and cannot show negative places', () => {
  assert.deepEqual(doctorDayCapacity(shift), { limit: 30, booked: 29, remaining: 1, full: false })
  assert.deepEqual(doctorDayCapacity({ ...shift, daily_booked_count: 31 }), { limit: 30, booked: 31, remaining: 0, full: true })
  assert.equal(doctorDayCapacity({ ...shift, daily_booked_count: undefined }), null)
  assert.equal(doctorDayCapacity({ ...shift, daily_patient_limit: 31 }), null)
})

test('full doctor day hides every shift but not another doctor or date', () => {
  const full = { ...shift, daily_booked_count: 30 }
  const shifts = [full, { ...full, id: 'afternoon', start_time: '13:00', end_time: '14:00' },
    { ...shift, id: 'other-doctor', doctor_id: 'b' },
    { ...shift, id: 'other-date', schedule_date: '2099-01-07' }]
  const before = structuredClone(shifts)
  const groups = appointmentTimeGroups(shifts, { date: shift.schedule_date })
  assert.deepEqual(groups.map(({ shift }) => shift.id), ['other-doctor'])
  assert.equal(appointmentTimeGroups(shifts, { doctorId: 'a', date: '2099-01-07' }).length, 1)
  assert.deepEqual(shifts, before)
})

test('lower daily limits close a date at the configured number', () => {
  assert.equal(availableTimesForShift({ ...shift, daily_patient_limit: 5, daily_booked_count: 5 }).length, 0)
  assert.equal(availableTimesForShift({ ...shift, daily_patient_limit: 5, daily_booked_count: 4 }).length, 2)
})

test('full day allows an existing reservation to move within the same doctor and date', () => {
  const full = { ...shift, daily_booked_count: 30, booked_times: ['09:00'] }
  const existing = { schedule_id: 'morning', doctor_id: 'a', preferred_date: shift.schedule_date,
    preferred_time: '09:00:00', status: 'approved' }
  const shifts = [full, { ...full, id: 'afternoon', start_time: '13:00', end_time: '14:00', booked_times: [] }]
  const groups = appointmentTimeGroups(shifts, { date: shift.schedule_date, existingAppointment: existing })
  assert.equal(groups.length, 2)
  assert.deepEqual(groups[0].times, ['09:00', '09:30'])
  for (const change of [{ status: 'cancelled' }, { doctor_id: 'b' }, { preferred_date: '2099-01-07' }]) {
    assert.equal(appointmentTimeGroups(shifts, { date: shift.schedule_date, existingAppointment: { ...existing, ...change } }).length, 0)
  }
})

test('capacity message distinguishes full days from missing shifts and unselected dates', () => {
  const full = { ...shift, daily_booked_count: 30 }
  assert.match(dailyCapacityMessage([full], { date: shift.schedule_date }), /daily patient limit/)
  assert.equal(dailyCapacityMessage([shift], { date: shift.schedule_date }), '')
  assert.equal(dailyCapacityMessage([full], { doctorId: 'b', date: shift.schedule_date }), '')
  assert.equal(dailyCapacityMessage([full]), '')
})

test('a definite full-day refusal unlocks booking; an ambiguous retry remains locked', () => {
  const error = { code: 'doctor_daily_limit_reached', status: 409 }
  assert.equal(bookingFailureOutcome(error), 'slot')
  const guard = createBookingSubmissionGuard(null)
  assert.equal(guard.begin(), true)
  guard.finish(bookingFailureOutcome(error), error)
  assert.equal(guard.blocked, false)
  assert.equal(guard.begin(), true)
  guard.finish('uncertain', error)
  assert.equal(guard.blocked, true)
})
