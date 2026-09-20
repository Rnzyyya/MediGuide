import assert from 'node:assert/strict'
import test from 'node:test'

import {
  bookingStepError,
  createAppointmentDraft,
  restoreAppointmentDraft,
} from '../src/services/appointmentForm.js'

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

test('appointment draft persists only allowlisted form fields', () => {
  const draft = createAppointmentDraft(completeForm())
  assert.equal(draft.form.patient_name, 'Jamie Santos')
  assert.equal(draft.form.consent_to_data_processing, undefined)
  assert.equal(draft.form.ignored_internal_value, undefined)
})

test('restored draft never restores consent', () => {
  const restored = restoreAppointmentDraft(
    JSON.stringify(createAppointmentDraft(completeForm())),
    '2026-09-20',
  )
  assert.equal(restored.concern, 'Right knee concern')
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
