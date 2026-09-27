import assert from 'node:assert/strict'
import test from 'node:test'

import {
  availableTimesForShift,
  bookingStepError,
  buildAppointmentPayload,
  createAppointmentDraft,
  createInitialAppointmentForm,
  filterAvailableSchedules,
  restoreAppointmentDraft,
  selectAppointmentDate,
  selectAppointmentDoctor,
  selectAppointmentSchedule,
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
