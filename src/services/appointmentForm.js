export const APPOINTMENT_DRAFT_VERSION = 1

const DRAFT_FIELDS = [
  'schedule_id',
  'doctor_id',
  'patient_name',
  'date_of_birth',
  'gender',
  'complete_address',
  'contact_number',
  'email',
  'company_name',
  'payment_type',
  'hmo_provider',
  'hmo_card_number',
  'consultation_mode',
  'appointment_type',
  'previous_doctor_name',
  'concern',
  'symptom_description',
  'attachment_url',
  'preferred_date',
  'preferred_time',
]

function cleanDraftFields(value) {
  if (!value || typeof value !== 'object') return null
  return Object.fromEntries(DRAFT_FIELDS.map((field) => [
    field,
    typeof value[field] === 'string' ? value[field] : '',
  ]))
}

export function createAppointmentDraft(form) {
  return {
    version: APPOINTMENT_DRAFT_VERSION,
    form: cleanDraftFields(form),
  }
}

export function restoreAppointmentDraft(value, today) {
  try {
    const payload = typeof value === 'string' ? JSON.parse(value) : value
    if (payload?.version !== APPOINTMENT_DRAFT_VERSION) return null
    const restored = cleanDraftFields(payload.form)
    if (!restored) return null

    if (!restored.preferred_date || restored.preferred_date < today) {
      restored.preferred_date = today
      restored.schedule_id = ''
      restored.preferred_time = ''
    }
    return {
      ...restored,
      consent_to_data_processing: false,
    }
  } catch {
    return null
  }
}

export function bookingStepError(step, form, { doctorRequired = true } = {}) {
  if (step === 0) {
    if (doctorRequired && !form.doctor_id) return 'Choose an orthopedic specialist.'
    if (!form.preferred_date) return 'Choose your preferred appointment date.'
    if (!form.schedule_id) return "Choose one of the doctor's available shifts."
    if (!form.preferred_time) return 'Choose your preferred appointment time.'
    if (!form.concern?.trim()) return 'Enter the chief complaint or reason for the visit.'
    return ''
  }

  if (step === 1) {
    if (form.patient_name?.trim().split(/\s+/).length < 2) {
      return 'Enter your full name, including at least a first and last name.'
    }
    if (!form.date_of_birth) return 'Enter the patient date of birth.'
    if (!form.contact_number?.trim()) return 'Enter a mobile phone number.'
    return ''
  }

  if (step === 2 && !form.consent_to_data_processing) {
    return 'Read the privacy notice and provide consent before sending the request.'
  }
  return ''
}
