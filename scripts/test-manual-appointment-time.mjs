import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { appointmentTimeGroups, appointmentTimeSelectionError, availableTimesForShift, bookingStepError, buildAppointmentPayload, selectManualAppointmentTime, selectAppointmentDate, selectAppointmentDoctor } from '../src/services/appointmentForm.js'

const shift = { id: 'synthetic-shift', doctor_id: 'synthetic-doctor', schedule_date: '2099-01-06', start_time: '16:00', end_time: '23:00', is_available: true, daily_patient_limit: 30, daily_booked_count: 0 }
const form = { doctor_id: shift.doctor_id, preferred_date: shift.schedule_date, preferred_time: '', schedule_id: '', concern: 'Synthetic UI check' }
const groupsFor = (shifts = [shift], options = {}) => appointmentTimeGroups(shifts, { doctorId: form.doctor_id, date: form.preferred_date, minuteStep: 1, ...options })

test('manual precision accepts every available minute without changing the final-start cutoff', () => {
  const times = availableTimesForShift(shift, { minuteStep: 1 })
  assert.equal(times.length, 391)
  assert.equal(times[0], '16:00')
  assert.equal(times.at(-1), '22:30')
  assert.ok(times.includes('16:15') && times.includes('17:17'))
  assert.ok(!times.includes('15:59') && !times.includes('22:31') && !times.includes('23:00'))
  for (const minuteStep of [0, -1, 2, Infinity, '1']) assert.throws(() => availableTimesForShift(shift, { minuteStep }), RangeError)
})

test('typed time binds to the matching shift, date and doctor without rounding', () => {
  const selected = selectManualAppointmentTime(form, groupsFor(), '16:17')
  assert.equal(selected.schedule_id, shift.id)
  assert.equal(selected.preferred_time, '16:17')
  assert.equal(appointmentTimeSelectionError(selected, groupsFor()), '')
  assert.equal(buildAppointmentPayload(selected).preferred_time, '16:17:00')
  assert.equal(bookingStepError(0, selected, { timeGroups: groupsFor() }), '')
  assert.equal(form.preferred_time, '')
})

test('invalid, reserved or out-of-shift entries remain visible but cannot pass review', () => {
  const groups = groupsFor([{ ...shift, booked_times: ['16:15:00'] }])
  for (const time of ['15:59', '16:15', '22:31', '23:00']) {
    const selected = selectManualAppointmentTime(form, groups, time)
    assert.equal(selected.preferred_time, time)
    assert.equal(selected.schedule_id, '')
    assert.match(appointmentTimeSelectionError(selected, groups), /unavailable/)
    assert.match(bookingStepError(0, selected, { timeGroups: groups }), /unavailable/)
  }
  assert.match(appointmentTimeSelectionError({ ...form, preferred_time: '25:00' }, groups), /valid/)
  assert.match(bookingStepError(0, form, { timeGroups: groups }), /Enter your preferred/)
})

test('gaps between shifts and mismatched identities cannot borrow availability', () => {
  const early = { ...shift, end_time: '18:00' }
  const late = { ...shift, id: 'late', start_time: '20:00' }
  const groups = groupsFor([early, late])
  assert.equal(selectManualAppointmentTime(form, groups, '20:17').schedule_id, 'late')
  assert.equal(selectManualAppointmentTime(form, groups, '19:00').schedule_id, '')
  assert.equal(selectManualAppointmentTime({ ...form, doctor_id: 'other' }, groups, '16:17').schedule_id, '')
  assert.equal(selectManualAppointmentTime({ ...form, preferred_date: '2099-01-07' }, groups, '16:17').schedule_id, '')
  const selected = selectManualAppointmentTime(form, groups, '16:17')
  assert.equal(selectAppointmentDate(selected, '2099-01-07').preferred_time, '')
  assert.equal(selectAppointmentDoctor(selected, 'other').preferred_time, '')
})

test('manual times still respect past starts, daily caps and an existing reservation', () => {
  const groups = groupsFor([shift], { today: shift.schedule_date, currentMinutes: 16 * 60 + 15 })
  assert.ok(!groups[0].times.includes('16:15'))
  assert.ok(groups[0].times.includes('16:16'))
  assert.equal(groupsFor([{ ...shift, daily_booked_count: 30 }]).length, 0)
  assert.equal(groupsFor([{ ...shift, daily_patient_limit: 5, daily_booked_count: 5 }]).length, 0)
  const existingAppointment = { id: 'synthetic-appointment', doctor_id: shift.doctor_id, preferred_date: shift.schedule_date, schedule_id: shift.id, preferred_time: '16:17:00', status: 'pending' }
  const editing = groupsFor([{ ...shift, daily_booked_count: 30, booked_times: ['16:17'] }], { existingAppointment })
  assert.ok(editing[0].times.includes('16:17'))
})

test('a refreshed reservation blocks the old typed value without clearing it', () => {
  const selected = selectManualAppointmentTime(form, groupsFor(), '16:17')
  const fresh = groupsFor([{ ...shift, booked_times: ['16:17'] }])
  assert.match(bookingStepError(0, selected, { timeGroups: fresh }), /unavailable/)
  assert.equal(selected.preferred_time, '16:17')
})

test('one native minute-precision input replaces the radio grid for booking and rescheduling', () => {
  const component = readFileSync('src/components/AppointmentTimePicker.jsx', 'utf8')
  const page = readFileSync('src/pages/Appointments.jsx', 'utf8')
  assert.equal(component.match(/type="time"/g)?.length, 1)
  assert.match(component, /step=\{60\}/)
  assert.match(component, /min=\{firstTime\}/)
  assert.match(component, /max=\{lastTime\}/)
  assert.match(component, /aria-labelledby=/)
  assert.match(component, /aria-describedby=/)
  assert.match(component, /aria-invalid=/)
  assert.match(component, /role="alert"/)
  assert.doesNotMatch(component, /type="radio"|appointment-time-grid/)
  assert.equal(page.match(/minuteStep: 1/g)?.length, 2)
  assert.equal(page.match(/timeGroups: preferredTimeGroups/g)?.length, 2)
  assert.match(page, /function startReschedule\(appointment\)[\s\S]*?schedule_id: appointment\.schedule_id \|\| ''/)
  assert.doesNotMatch(page, /if \(!stillAvailable\) setForm/)
})
