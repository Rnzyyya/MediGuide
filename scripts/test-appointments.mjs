import assert from 'node:assert/strict'
import test from 'node:test'

import {
  availableTimesForShift,
  appointmentTimeGroups,
  bookingStepError,
  buildAppointmentPayload,
  createAppointmentDraft,
  createInitialAppointmentForm,
  filterAvailableSchedules,
  restoreAppointmentDraft,
  selectAppointmentDate,
  selectAppointmentDoctor,
  selectAppointmentSchedule,
  selectAppointmentTime,
  shiftTimeError,
  selectAppointmentType,
  selectPaymentType,
  selectedAppointmentDocuments,
} from '../src/services/appointmentForm.js'
import {
  createAppointmentPrefill,
  createChatBookingDraft,
  normalizeAppointmentPrefill,
} from '../src/services/chatBookingHandoff.js'
import { collectCalendarAppointments, collectCalendarSchedules } from '../src/services/calendarPaging.js'
import { buildTimelineSlots, calendarDoctorOptions, filterCalendarByDoctor, shiftsAtTime } from '../src/services/calendarTimeline.js'
import { appointmentReminderWindow, buildAppointmentCalendar } from '../src/services/appointmentReminder.js'
import { createBookingFixture } from './booking-accessibility-fixture.mjs'
import { bookingFailureOutcome, createBookingRequestKey, createBookingSubmissionGuard } from '../src/services/bookingSubmission.js'

test('combined time choices exclude closed, elapsed, full and unrelated shifts without mutating input', () => {
  const shifts = [
    { id: 'afternoon', doctor_id: 'a', schedule_date: '2026-10-05', start_time: '13:00', end_time: '14:00', is_available: true, booked_times: ['13:30'] },
    { id: 'morning', doctor_id: 'a', schedule_date: '2026-10-05', start_time: '09:00', end_time: '10:00', is_available: true },
    { id: 'other', doctor_id: 'b', schedule_date: '2026-10-05', start_time: '09:00', end_time: '10:00', is_available: true },
    { id: 'closed', doctor_id: 'a', schedule_date: '2026-10-05', start_time: '09:00', end_time: '10:00', is_available: false },
    { id: 'yesterday', doctor_id: 'a', schedule_date: '2026-10-04', start_time: '09:00', end_time: '10:00', is_available: true },
    { id: 'full', doctor_id: 'a', schedule_date: '2026-10-05', start_time: '15:00', end_time: '15:30', is_available: true, booked_times: ['15:00'] },
  ]
  const copy = structuredClone(shifts)
  const groups = appointmentTimeGroups(shifts, { doctorId: 'a', date: '2026-10-05', today: '2026-10-05', currentMinutes: 550 })
  assert.deepEqual(groups.map(({ shift, times }) => [shift.id, times]), [['morning', ['09:30']], ['afternoon', ['13:00']]])
  assert.deepEqual(shifts, copy)
})

test('one time selection sets the exact shift, doctor, date and time together', () => {
  const current = { patient_name: 'Synthetic Patient', preferred_time: '', schedule_id: '' }
  const shift = { id: 's2', doctor_id: 'b', schedule_date: '2026-10-06' }
  assert.deepEqual(selectAppointmentTime(current, shift, '14:30'), {
    ...current, doctor_id: 'b', schedule_id: 's2', preferred_date: '2026-10-06', preferred_time: '14:30',
  })
  assert.equal(current.preferred_time, '')
})

test('rescheduling retains an existing booked time only on its own shift', () => {
  const shifts = ['s1', 's2'].map((id) => ({ id, doctor_id: 'a', schedule_date: '2026-10-06', start_time: '09:00', end_time: '09:30', is_available: true, booked_times: ['09:00'] }))
  const groups = appointmentTimeGroups(shifts, { date: '2026-10-06', today: '2026-10-05', existingAppointment: { schedule_id: 's1', preferred_time: '09:00:00' } })
  assert.deepEqual(groups.map(({ shift, times }) => [shift.id, times]), [['s1', ['09:00']]])
})

test('preferred time choices require a date rather than mixing days', () => {
  const shifts = [{ id: 's1', schedule_date: '2026-10-06', start_time: '09:00', end_time: '10:00', is_available: true }]
  assert.deepEqual(appointmentTimeGroups(shifts), [])
  assert.deepEqual(appointmentTimeGroups(shifts, { date: '' }), [])
})

test('shift time validation matches the backend minimum duration and rejects overnight or malformed ranges', () => {
  assert.equal(shiftTimeError('09:00', '09:30'), '')
  assert.equal(shiftTimeError('09:15', '10:45'), '')
  for (const [start, end] of [['09:00', '09:15'], ['10:00', '09:00'], ['23:00', '01:00'], ['25:00', '26:00'], ['', '10:00']]) {
    assert.ok(shiftTimeError(start, end))
  }
})
test('request keys use secure random UUIDs and ambiguous attempts keep the same in-memory key', () => {
  assert.match(createBookingRequestKey(), /^v1\.[1-9]\d{9}\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  let count = 0
  const guard = createBookingSubmissionGuard(null, () => `synthetic-key-${++count}`)
  assert.equal(guard.begin(), true)
  const key = guard.requestKey
  assert.equal(guard.begin(), false)
  assert.equal(count, 1)
  guard.finish('uncertain')
  assert.equal(guard.requestKey, key)
  guard.confirmNotSaved()
  assert.equal(guard.requestKey, '')
  assert.equal(guard.begin(), true)
  assert.notEqual(guard.requestKey, key)
  guard.finish('saved')
  assert.equal(guard.requestKey, '')
  for (const code of ['booking_in_progress', 'booking_key_conflict', 'booking_key_expired', 'booking_request_gone']) {
    assert.equal(bookingFailureOutcome({ code, status: 409 }), 'uncertain')
  }
})

test('secure-key generation failure leaves the submission guard unlocked', () => {
  const guard = createBookingSubmissionGuard(null, () => { throw new Error('No secure randomness') })
  assert.throws(() => guard.begin(), /secure randomness/)
  assert.equal(guard.blocked, false)
  assert.equal(guard.confirmNotSaved(), true)
})

test('keyed local fixture rejects missing keys and accepts the generated header format', async () => {
  const server = createBookingFixture({ failure: 'server', requireKey: true })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}/api/appointments`
  try {
    assert.equal((await fetch(url, { method: 'POST' })).status, 400)
    const response = await fetch(url, { method: 'POST', headers: { 'Idempotency-Key': createBookingRequestKey() } })
    assert.equal(response.status, 503)
    assert.equal((await response.json()).error, 'Synthetic server failure')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('booking failure distinguishes definite rejections from ambiguous writes', () => {
  assert.equal(bookingFailureOutcome({ code: 'slot_unavailable', status: 409 }), 'slot')
  assert.equal(bookingFailureOutcome({ status: 404 }), 'slot')
  for (const status of [400, 401, 403, 409, 422, 429]) {
    assert.equal(bookingFailureOutcome({ status }), 'rejected')
  }
  for (const error of [new TypeError('Network failed'), { code: 'request_timeout' }, { status: 500 }, { status: 503 }, {}]) {
    assert.equal(bookingFailureOutcome(error), 'uncertain')
  }
})

test('submission guard blocks rapid duplicates and survives a pending-page reload without personal data', () => {
  const saved = new Map()
  const storage = {
    getItem: (key) => saved.get(key),
    setItem: (key, value) => saved.set(key, value),
    removeItem: (key) => saved.delete(key),
  }
  const guard = createBookingSubmissionGuard(storage)
  assert.equal(guard.begin(), true)
  assert.equal(guard.begin(), false)
  assert.equal(guard.confirmNotSaved(), false)
  assert.deepEqual([...saved.values()], ['pending'])
  const restored = createBookingSubmissionGuard(storage)
  assert.equal(restored.blocked, true)
  assert.equal(restored.begin(), false)
  guard.finish('uncertain')
  assert.equal(guard.begin(), false)
  assert.equal(guard.confirmNotSaved(), true)
  assert.equal(saved.size, 0)
  assert.equal(guard.begin(), true)
  guard.finish('saved')
  assert.equal(guard.blocked, false)
  assert.equal(saved.size, 0)
})

test('definite slot and validation rejection allow a corrected submission; broken storage does not bypass the guard', () => {
  const guard = createBookingSubmissionGuard({
    getItem() { throw new Error('blocked storage') },
    setItem() { throw new Error('blocked storage') },
    removeItem() { throw new Error('blocked storage') },
  })
  for (const outcome of ['slot', 'rejected']) {
    assert.equal(guard.begin(), true)
    assert.equal(guard.begin(), false)
    guard.finish(outcome)
    assert.equal(guard.blocked, false)
  }
  assert.equal(guard.begin(), true)
  guard.finish('uncertain')
  assert.equal(guard.begin(), false)
})

test('opt-in loopback faults simulate failed responses without saving records', async () => {
  assert.throws(() => createBookingFixture({ failure: 'save' }), /Unknown/)
  for (const failure of ['slot', 'timeout', 'incomplete', 'server', 'rate-limit']) {
    const server = createBookingFixture({ failure, delayMs: 5 })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const base = `http://127.0.0.1:${server.address().port}`
    try {
      const response = await fetch(`${base}/api/appointments`, { method: 'POST', body: '{}' })
      assert.equal(response.status, { slot: 409, timeout: 503, incomplete: 200, server: 503, 'rate-limit': 429 }[failure])
      const result = await response.json()
      assert.equal(result.appointment, undefined)
      assert.equal(result.access_code, undefined)
      const shifts = await (await fetch(`${base}/api/schedules`)).json()
      assert.equal(shifts.schedules[0].is_available, failure !== 'slot')
      assert.equal((await fetch(`${base}/api/appointments`, { method: 'DELETE' })).status, 405)
      assert.equal((await fetch(`${base}/api/appointments`, { method: 'POST', headers: { Origin: 'https://example.com' } })).status, 403)
    } finally {
      await new Promise((resolve) => server.close(resolve))
    }
  }
})

function completeForm() {
  return {
    schedule_id: 'schedule-1',
    doctor_id: 'doctor-1',
    patient_name: 'Jamie Santos',
    date_of_birth: '2000-01-02',
    gender: 'Prefer not to say',
    complete_address: 'San Pablo City',
    contact_number: '09171234567',
    email: 'jamie@example.com',
    company_name: '',
    payment_type: 'self_pay',
    hmo_provider: '',
    hmo_card_number: '',
    consultation_mode: 'face_to_face',
    appointment_type: 'new',
    previous_doctor_name: '',
    concern: 'Right knee concern',
    symptom_description: 'Pain for three days',
    attachment_url: '',
    preferred_date: '2026-09-22',
    preferred_time: '09:00',
    consent_to_data_processing: true,
    ignored_internal_value: 'do not persist',
  }
}

test('appointment draft persists scheduling choices without personal or health data', () => {
  const draft = createAppointmentDraft(completeForm())
  assert.equal(draft.form.doctor_id, 'doctor-1')
  assert.equal(draft.form.preferred_time, '09:00')
  assert.equal(draft.form.patient_name, undefined)
  assert.equal(draft.form.contact_number, undefined)
  assert.equal(draft.form.concern, undefined)
  assert.equal(draft.form.symptom_description, undefined)
  assert.equal(draft.form.consent_to_data_processing, undefined)
  assert.equal(draft.form.ignored_internal_value, undefined)
})

test('restored draft never restores consent', () => {
  const restored = restoreAppointmentDraft(
    JSON.stringify(createAppointmentDraft(completeForm())),
    '2026-09-20',
  )
  assert.equal(restored.concern, undefined)
  assert.equal(restored.patient_name, undefined)
  assert.equal(restored.consent_to_data_processing, false)
})

test('stale appointment date resets its selected shift and time', () => {
  const form = completeForm()
  form.preferred_date = '2026-09-19'
  const restored = restoreAppointmentDraft(createAppointmentDraft(form), '2026-09-20')
  assert.equal(restored.preferred_date, '2026-09-20')
  assert.equal(restored.schedule_id, '')
  assert.equal(restored.preferred_time, '')
})

test('invalid or outdated draft is ignored', () => {
  assert.equal(restoreAppointmentDraft('{bad json', '2026-09-20'), null)
  assert.equal(restoreAppointmentDraft({ version: 999, form: completeForm() }, '2026-09-20'), null)
  for (const date of ['not-a-date', '2026-02-30', '2026-13-01']) {
    const restored = restoreAppointmentDraft(createAppointmentDraft({ ...completeForm(), preferred_date: date }), '2026-10-04')
    assert.equal(restored.preferred_date, '2026-10-04')
    assert.equal(restored.schedule_id, '')
    assert.equal(restored.preferred_time, '')
  }
})

test('visit step requires a shift, time, doctor, and concern', () => {
  const form = completeForm()
  form.schedule_id = ''
  assert.match(bookingStepError(0, form), /available shifts/)
  assert.equal(bookingStepError(0, completeForm()), '')
})

test('patient step requires a full name, birth date, and phone', () => {
  const form = completeForm()
  form.patient_name = 'Jamie'
  assert.match(bookingStepError(1, form), /full name/)
  assert.equal(bookingStepError(1, completeForm()), '')
})

test('patient validation rejects missing names, invalid birth dates, phones, and emails before review', () => {
  const options = { today: '2026-10-04' }
  for (const value of [undefined, null, '', '   ', 'Jamie']) {
    assert.match(bookingStepError(1, { ...completeForm(), patient_name: value }, options), /full name/)
  }
  for (const value of ['2026-02-30', 'not-a-date', '0000-01-01']) {
    assert.match(bookingStepError(1, { ...completeForm(), date_of_birth: value }, options), /valid date of birth/)
  }
  assert.match(bookingStepError(1, { ...completeForm(), date_of_birth: '2026-10-05' }, options), /future/)
  for (const value of ['abc', '12345', '091712345678', '08171234567']) {
    assert.match(bookingStepError(1, { ...completeForm(), contact_number: value }, options), /valid Philippine/)
  }
  for (const value of ['not-an-email', 'jamie@example', 'jam ie@example.com']) {
    assert.match(bookingStepError(1, { ...completeForm(), email: value }, options), /valid email/)
  }
})

test('patient validation accepts backend-compatible phone formats, leap dates, and optional email', () => {
  for (const mobile of ['09171234567', '+63 917 123 4567', '639171234567', '(0917) 123-4567']) {
    assert.equal(bookingStepError(1, {
      ...completeForm(), patient_name: '  Jamie   Santos  ', date_of_birth: '2000-02-29',
      contact_number: mobile, email: '',
    }, { today: '2026-10-04' }), '')
  }
  assert.equal(bookingStepError(1, { ...completeForm(), date_of_birth: '2026-10-04' }, { today: '2026-10-04' }), '')
})

test('visit validation rejects malformed or elapsed dates and invalid times', () => {
  for (const date of ['2026-02-30', '2026-13-01', 'not-a-date']) {
    assert.match(bookingStepError(0, { ...completeForm(), preferred_date: date }), /valid appointment date/)
  }
  assert.match(bookingStepError(0, completeForm(), { today: '2026-10-04' }), /future appointment date/)
  for (const time of ['24:00', '09:99', 'noon']) {
    assert.match(bookingStepError(0, { ...completeForm(), preferred_time: time }), /valid appointment time/)
  }
})

test('synthetic reschedule fixture exposes only fake data and rejects appointment edits', async () => {
  const server = createBookingFixture()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    assert.equal((await fetch(`${base}/api/appointments`)).status, 403)
    const response = await fetch(`${base}/api/appointments`, { headers: { 'X-Appointment-Access-Code': 'FIXTUREONLY' } })
    assert.equal((await response.json()).appointments[0].id, 'fixture-appointment')
    assert.equal((await fetch(`${base}/api/appointments/fixture-appointment`, { method: 'PATCH', body: '{}' })).status, 405)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('booking UI fixture is read-only and rejects non-local origins', async () => {
  const server = createBookingFixture()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    const doctors = await fetch(`${base}/api/doctors`)
    assert.equal((await doctors.json()).doctors[0].name, 'Synthetic UI Doctor')
    const denied = await fetch(`${base}/api/doctors`, { headers: { Origin: 'https://example.com' } })
    assert.equal(denied.status, 403)
    for (const method of ['POST', 'PATCH', 'DELETE']) {
      const response = await fetch(`${base}/api/appointments`, { method })
      assert.equal(response.status, 405)
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
})

test('review step requires fresh privacy consent', () => {
  const form = completeForm()
  form.consent_to_data_processing = false
  assert.match(bookingStepError(2, form), /provide consent/)
  assert.equal(bookingStepError(2, completeForm()), '')
})

test('chat summary starts a booking without restoring stored patient details', () => {
  const savedForm = completeForm()
  savedForm.concern = 'Old concern'
  savedForm.symptom_description = 'Old symptom notes'
  const chatPrefill = normalizeAppointmentPrefill(createAppointmentPrefill(createChatBookingDraft({
    affected_body_parts: ['knee'],
    side: 'right',
    symptoms: ['pain', 'swelling'],
    severity: 'moderate',
    duration: 'days',
    original_message: 'Masakit at namamaga ang kanan kong tuhod.',
    care_category: 'joint',
  })))

  const initialized = createInitialAppointmentForm({
    today: '2026-09-20',
    contactNumber: '09999999999',
    storedDraft: JSON.stringify(createAppointmentDraft(savedForm)),
    chatPrefill,
  })

  assert.equal(initialized.patient_name, '')
  assert.equal(initialized.contact_number, '09999999999')
  assert.equal(initialized.concern, 'Right knee pain')
  assert.match(initialized.symptom_description, /Reported symptoms: pain, swelling/)
  assert.equal(initialized.consent_to_data_processing, false)
})

test('selected schedule and time survive a refresh through the safe draft', () => {
  const slot = {
    id: 'shift-2',
    doctor_id: 'doctor-2',
    schedule_date: '2026-09-24',
  }
  let form = createInitialAppointmentForm({
    today: '2026-09-20',
    contactNumber: '09170000000',
  })
  form = selectAppointmentSchedule(form, slot)
  form.preferred_time = '10:30'
  form.concern = 'Knee pain'

  const restored = createInitialAppointmentForm({
    today: '2026-09-20',
    storedDraft: JSON.stringify(createAppointmentDraft(form)),
  })

  assert.equal(restored.doctor_id, 'doctor-2')
  assert.equal(restored.schedule_id, 'shift-2')
  assert.equal(restored.preferred_date, '2026-09-24')
  assert.equal(restored.preferred_time, '10:30')
  assert.equal(restored.concern, '')
})

test('schedule filtering respects availability, doctor, and date', () => {
  const schedules = [
    { id: 'one', doctor_id: 'doctor-1', schedule_date: '2026-09-24', is_available: true },
    { id: 'two', doctor_id: 'doctor-2', schedule_date: '2026-09-24', is_available: true },
    { id: 'three', doctor_id: 'doctor-1', schedule_date: '2026-09-25', is_available: true },
    { id: 'four', doctor_id: 'doctor-1', schedule_date: '2026-09-24', is_available: false },
  ]
  assert.deepEqual(
    filterAvailableSchedules(schedules, { doctorId: 'doctor-1', date: '2026-09-24' })
      .map((slot) => slot.id),
    ['one'],
  )
})

test('time selection excludes booked and elapsed times but keeps an edited time', () => {
  const shift = {
    schedule_date: '2026-09-20',
    start_time: '09:00',
    end_time: '11:00',
    booked_times: ['09:30', '10:00:00'],
  }
  assert.deepEqual(availableTimesForShift(shift, {
    today: '2026-09-20',
    currentMinutes: 9 * 60,
  }), ['10:30'])
  assert.deepEqual(availableTimesForShift(shift, {
    includeTime: '10:00',
    today: '2026-09-20',
    currentMinutes: 9 * 60,
  }), ['10:00', '10:30'])
})

test('doctor and date changes clear an incompatible shift and time', () => {
  const form = completeForm()
  const changedDoctor = selectAppointmentDoctor(form, 'doctor-2')
  assert.equal(changedDoctor.schedule_id, '')
  assert.equal(changedDoctor.preferred_time, '')
  const changedDate = selectAppointmentDate(form, '2026-09-25')
  assert.equal(changedDate.schedule_id, '')
  assert.equal(changedDate.preferred_time, '')
})

test('conditional HMO and follow-up data is cleared when no longer applicable', () => {
  const form = {
    ...completeForm(),
    payment_type: 'hmo',
    hmo_provider: 'Health Plan',
    hmo_card_number: 'HMO-123',
    appointment_type: 'follow_up',
    previous_doctor_name: 'Dr. Santos',
  }
  const selfPay = selectPaymentType(form, 'self_pay')
  assert.equal(selfPay.hmo_provider, '')
  assert.equal(selfPay.hmo_card_number, '')
  const newPatient = selectAppointmentType(form, 'new')
  assert.equal(newPatient.previous_doctor_name, '')
})

test('self-pay booking cannot submit previously selected HMO card files', () => {
  const files = {
    hmo_card_front: { name: 'front.jpg' },
    hmo_card_back: { name: 'back.jpg' },
    company_id: { name: 'company.pdf' },
    doctor_referral: { name: 'referral.pdf' },
  }
  assert.deepEqual(
    selectedAppointmentDocuments(files, 'self_pay').map(([type]) => type),
    ['company_id', 'doctor_referral'],
  )
  assert.equal(selectedAppointmentDocuments(files, 'hmo').length, 4)
})

test('complete booking flow validates and formats the API payload', () => {
  const form = completeForm()
  for (const step of [0, 1, 2]) assert.equal(bookingStepError(step, form), '')
  const payload = buildAppointmentPayload(form)
  assert.equal(payload.preferred_time, '09:00:00')
  assert.equal(payload.concern, 'Right knee concern')
})

test('calendar loads every appointment page without repeating records', async () => {
  const pages = []
  const appointments = await collectCalendarAppointments(async (page) => {
    pages.push(page)
    return page === 1
      ? { appointments: [{ id: 'one' }, { id: 'two' }], has_more: true }
      : { appointments: [{ id: 'two' }, { id: 'three' }], has_more: false }
  })
  assert.deepEqual(pages, [1, 2])
  assert.deepEqual(appointments.map((item) => item.id), ['one', 'two', 'three'])
})

test('calendar rejects incomplete or unbounded paging responses', async () => {
  await assert.rejects(
    collectCalendarAppointments(async () => ({ appointments: [], has_more: true }), { maxPages: 2 }),
    /too many appointments/,
  )
  await assert.rejects(
    collectCalendarAppointments(async () => ({ appointments: [] })),
    /needs an update/,
  )
})

test('calendar loads each shift page without repeating records', async () => {
  const pages = []
  const schedules = await collectCalendarSchedules(async (page) => {
    pages.push(page)
    return page === 1
      ? { schedules: [{ id: 'first' }, { id: 'second' }], has_more: true }
      : { schedules: [{ id: 'second' }, { id: 'third' }], has_more: false }
  })
  assert.deepEqual(pages, [1, 2])
  assert.deepEqual(schedules.map((item) => item.id), ['first', 'second', 'third'])
  await assert.rejects(collectCalendarSchedules(async () => ({ schedules: [] })), /needs an update/)
})

test('calendar hours follow shifts and retain out-of-shift bookings', () => {
  const schedules = [
    { start_time: '07:30:00', end_time: '08:30:00', doctor_id: 'a' },
    { start_time: '08:00:00', end_time: '09:00:00', doctor_id: 'b' },
  ]
  const slots = buildTimelineSlots(schedules, [{ preferred_time: '10:15:00' }])
  assert.deepEqual(slots, ['07:30', '08:00', '08:30', '10:15'])
  assert.deepEqual(shiftsAtTime(schedules, '08:00').map((item) => item.doctor_id), ['a', 'b'])
  assert.deepEqual(shiftsAtTime(schedules, '09:00'), [])
})

test('calendar ignores invalid shift hours and has no artificial clinic-day grid', () => {
  assert.deepEqual(buildTimelineSlots([], []), [])
  assert.deepEqual(buildTimelineSlots([
    { start_time: '18:00', end_time: '09:00' },
    { start_time: 'not-time', end_time: '10:00' },
  ], []), [])
})

test('calendar doctor filter scopes appointment counts and shift timeline together', () => {
  const appointments = [
    { id: 'one', doctor_id: 'a', doctor_name: 'Dr. Alba', preferred_time: '09:00' },
    { id: 'two', doctor_id: 'b', doctor_name: 'Dr. Cruz', preferred_time: '10:00' },
  ]
  const schedules = [
    { doctor_id: 'a', doctor_name: 'Dr. Alba', start_time: '08:00', end_time: '09:00' },
    { doctor_id: 'b', doctor_name: 'Dr. Cruz', start_time: '10:00', end_time: '11:00' },
  ]
  assert.deepEqual(calendarDoctorOptions(appointments, schedules), [
    { id: 'a', name: 'Dr. Alba' },
    { id: 'b', name: 'Dr. Cruz' },
  ])
  const filteredAppointments = filterCalendarByDoctor(appointments, 'a')
  const filteredSchedules = filterCalendarByDoctor(schedules, 'a')
  assert.deepEqual(filteredAppointments.map((item) => item.id), ['one'])
  assert.deepEqual(buildTimelineSlots(filteredSchedules, filteredAppointments), ['08:00', '08:30', '09:00'])
  assert.equal(filterCalendarByDoctor(appointments, '').length, 2)
  assert.deepEqual(filterCalendarByDoctor(appointments, 'missing'), [])
})

test('appointment reminders appear only for approved or confirmed visits within seven days', () => {
  const appointment = { status: 'approved', preferred_date: '2026-09-28' }
  assert.deepEqual(appointmentReminderWindow(appointment, '2026-09-27'), {
    daysUntil: 1,
    label: 'Appointment tomorrow',
  })
  assert.equal(appointmentReminderWindow({ ...appointment, status: 'pending' }, '2026-09-27'), null)
  assert.equal(appointmentReminderWindow({ ...appointment, preferred_date: '2026-10-06' }, '2026-09-27'), null)
  assert.equal(appointmentReminderWindow({ ...appointment, preferred_date: '2026-09-26' }, '2026-09-27'), null)
})

test('calendar download includes private device alarms without symptom details', () => {
  const appointment = {
    id: 'appointment-1',
    status: 'confirmed',
    preferred_date: '2026-09-28',
    preferred_time: '09:00:00',
    doctor_name: 'Dr. Cruz',
    concern: 'Private knee complaint',
  }
  const content = buildAppointmentCalendar(appointment, {
    name: 'AIC Health Hub San Pablo City',
    address: 'Clinic address, San Pablo City',
  }, new Date('2026-09-27T00:00:00Z'))
  assert.match(content, /DTSTART;TZID=Asia\/Manila:20260928T090000/)
  assert.match(content, /DTEND;TZID=Asia\/Manila:20260928T093000/)
  assert.match(content, /TRIGGER:-P1D/)
  assert.match(content, /TRIGGER:-PT1H/)
  assert.ok(content.includes('LOCATION:AIC Health Hub San Pablo City\\, Clinic address\\, San Pablo City'))
  assert.doesNotMatch(content, /Private knee complaint/)
})
