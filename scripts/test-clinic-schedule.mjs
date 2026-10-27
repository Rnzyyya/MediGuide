import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { applyClinicShiftPreset, clinicShiftPreset, ORTHOPEDIC_CLINIC_HOURS } from '../src/services/clinicSchedule.js'
import { appointmentTimeGroups, availableTimesForShift, MAX_DAILY_PATIENTS, selectAppointmentTime } from '../src/services/appointmentForm.js'

const tuesday = new Date('2026-10-27T02:00:00Z')

test('confirmed weekly hours produce the next Wednesday and Saturday in Manila', () => {
  assert.deepEqual(clinicShiftPreset(3, tuesday), { schedule_date: '2026-10-28', start_time: '16:00', end_time: '23:00' })
  assert.deepEqual(clinicShiftPreset(6, tuesday), { schedule_date: '2026-10-31', start_time: '16:00', end_time: '23:00' })
  assert.equal(ORTHOPEDIC_CLINIC_HOURS.timeZone, 'Asia/Manila')
  assert.equal(MAX_DAILY_PATIENTS, 30)
})

test('a current clinic day is usable only while a future appointment time remains', () => {
  assert.equal(clinicShiftPreset(3, new Date('2026-10-28T14:29:00Z')).schedule_date, '2026-10-28')
  assert.equal(clinicShiftPreset(3, new Date('2026-10-28T14:30:00Z')).schedule_date, '2026-11-04')
  assert.equal(clinicShiftPreset(6, new Date('2026-10-31T15:30:00Z')).schedule_date, '2026-11-07')
})

test('Manila midnight and year boundaries do not depend on the browser timezone', () => {
  assert.equal(clinicShiftPreset(3, new Date('2026-10-27T16:05:00Z')).schedule_date, '2026-10-28')
  const endOfYear = new Date('2026-12-31T02:00:00Z')
  assert.equal(clinicShiftPreset(3, endOfYear).schedule_date, '2027-01-06')
  assert.equal(clinicShiftPreset(6, endOfYear).schedule_date, '2027-01-02')
  const code = 'import {clinicShiftPreset} from "./src/services/clinicSchedule.js"; console.log(JSON.stringify(clinicShiftPreset(3,new Date("2026-10-27T16:05:00Z"))))'
  for (const TZ of ['UTC', 'America/New_York', 'Asia/Manila']) {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, TZ } })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(JSON.parse(result.stdout).schedule_date, '2026-10-28')
  }
})

test('unsupported weekdays and invalid clocks cannot generate a draft', () => {
  for (const weekday of [-1, 0, 1, 2, 4, 5, 7, '3', null]) assert.throws(() => clinicShiftPreset(weekday, tuesday), RangeError)
  assert.throws(() => clinicShiftPreset(3, new Date('invalid')), RangeError)
})

test('the preset updates only draft date/hours and preserves the selected doctor and closure state', () => {
  const form = { doctor_id: 'synthetic-doctor', schedule_date: '2026-10-27', start_time: '09:00', end_time: '10:00', is_available: false, slot_label: 'Unchanged label', daily_patient_limit: 12 }
  const original = structuredClone(form)
  assert.deepEqual(applyClinicShiftPreset(form, 3, tuesday), {
    ...form, schedule_date: '2026-10-28', start_time: '16:00', end_time: '23:00',
  })
  assert.deepEqual(form, original)
})

test('existing booking rules provide fourteen half-hour choices and never a start at closing time', () => {
  const shift = { id: 'synthetic-shift', doctor_id: 'synthetic-doctor', is_available: true, ...clinicShiftPreset(3, tuesday), daily_patient_limit: 30, daily_booked_count: 0 }
  const times = availableTimesForShift(shift)
  assert.equal(times.length, 14)
  assert.equal(times[0], '16:00')
  assert.equal(times.at(-1), '22:30')
  assert.ok(!times.includes('23:00'))
  const selected = selectAppointmentTime({}, shift, '21:00')
  assert.deepEqual(selected, { doctor_id: shift.doctor_id, schedule_id: shift.id, preferred_date: '2026-10-28', preferred_time: '21:00' })
  assert.equal(appointmentTimeGroups([{ ...shift, daily_booked_count: 30 }], { date: shift.schedule_date }).length, 0)
  assert.equal(appointmentTimeGroups([{ ...shift, daily_patient_limit: 5, daily_booked_count: 5 }], { date: shift.schedule_date }).length, 0)
})

test('preset controls only edit the draft and remain separate from the guarded save', () => {
  const source = readFileSync('src/pages/ClinicAdmin.jsx', 'utf8')
  const handler = source.slice(source.indexOf('function chooseRegularClinicDay('), source.indexOf('async function toggleAvailability('))
  assert.match(handler, /setScheduleForm\(\(current\) => applyClinicShiftPreset\(current, weekday\)\)/)
  assert.doesNotMatch(handler, /createSchedule|updateSchedule|fetch\(/)
  assert.match(source, /onSubmit=\{guardStaffMutation\(handleScheduleSubmit\)\}/)
  assert.match(source, /disabled=\{writeBlocked \|\| isSaving \|\| !scheduleForm.doctor_id\}/)
})

test('public weekly information is separate from real published availability', () => {
  const facility = readFileSync('src/services/facilityService.js', 'utf8')
  const source = readFileSync('src/pages/Map.jsx', 'utf8')
  assert.match(facility, /schedule: ORTHOPEDIC_CLINIC_HOURS.days.map/)
  assert.match(source, /aria-label="Regular orthopedic hours"/)
  assert.match(source, /aria-label="Published appointment dates"/)
  assert.match(source, /No appointment dates are currently published/)
  assert.match(source, /scheduleState === 'fallback' &&/)
  assert.match(source, /slot.doctor_name \|\| slot.slot_label/)
  assert.doesNotMatch(source, /Physician and schedule details will be added after clinic confirmation/)
})
