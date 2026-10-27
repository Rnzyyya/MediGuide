export const APPOINTMENT_DRAFT_VERSION = 2
export const MAX_DAILY_PATIENTS = 30

export function dailyPatientLimitError(value) {
  return Number.isInteger(value) && value >= 1 && value <= MAX_DAILY_PATIENTS
    ? '' : 'Daily patient limit must be a whole number from 1 to 30.'
}

export function doctorDayCapacity(shift) {
  const limit = shift?.daily_patient_limit
  const booked = shift?.daily_booked_count
  if (dailyPatientLimitError(limit) || !Number.isInteger(booked) || booked < 0) return null
  return { limit, booked, remaining: Math.max(0, limit - booked), full: booked >= limit }
}

export function dailyCapacityMessage(schedules, { doctorId = '', date = '' } = {}) {
  const matching = filterAvailableSchedules(schedules, { doctorId, date })
  return date && matching.length > 0 && matching.every((shift) => doctorDayCapacity(shift)?.full)
    ? 'The daily patient limit has been reached. Choose another date or doctor.' : ''
}

// Keep refresh recovery useful without writing identity, contact, or health data to storage.
const DRAFT_FIELDS = [
  'schedule_id',
  'doctor_id',
  'payment_type',
  'consultation_mode',
  'appointment_type',
  'preferred_date',
  'preferred_time',
]

function emptyAppointmentForm(today, contactNumber = '') {
  return {
    schedule_id: '',
    doctor_id: '',
    patient_name: '',
    date_of_birth: '',
    gender: '',
    complete_address: '',
    contact_number: contactNumber,
    email: '',
    company_name: '',
    payment_type: 'self_pay',
    hmo_provider: '',
    hmo_card_number: '',
    consultation_mode: 'face_to_face',
    appointment_type: 'new',
    previous_doctor_name: '',
    concern: '',
    symptom_description: '',
    attachment_url: '',
    preferred_date: today,
    preferred_time: '',
    consent_to_data_processing: false,
  }
}

function timeToMinutes(value) {
  const [hours = '0', minutes = '0'] = String(value || '').split(':')
  return Number(hours) * 60 + Number(minutes)
}

function minutesToTime(totalMinutes) {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0')
  const minutes = String(totalMinutes % 60).padStart(2, '0')
  return `${hours}:${minutes}`
}

function bookedTimesForShift(shift) {
  if (Array.isArray(shift?.booked_times)) return shift.booked_times
  if (!shift?.booked_times) return []
  if (typeof shift.booked_times === 'string') {
    try {
      const parsed = JSON.parse(shift.booked_times.replaceAll("'", '"'))
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return shift.booked_times
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((value) => value.trim().replace(/^"|"$/g, ''))
        .filter(Boolean)
    }
  }
  return typeof shift.booked_times === 'object' ? Object.values(shift.booked_times) : []
}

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

    if (!validDateOnly(restored.preferred_date) || restored.preferred_date < today) {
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

export function createInitialAppointmentForm({
  today,
  contactNumber = '',
  storedDraft = null,
  chatPrefill = null,
} = {}) {
  const base = emptyAppointmentForm(today, contactNumber)
  const restored = restoreAppointmentDraft(storedDraft, today)
  const merged = {
    ...base,
    ...(restored || {}),
    ...(chatPrefill || {}),
  }
  if (!merged.contact_number) merged.contact_number = contactNumber
  merged.consent_to_data_processing = false
  return merged
}

export function filterAvailableSchedules(schedules, { doctorId = '', date = '' } = {}) {
  return (Array.isArray(schedules) ? schedules : []).filter((slot) => (
    slot?.is_available
    && (!doctorId || slot.doctor_id === doctorId)
    && (!date || slot.schedule_date === date)
  ))
}

export function availableTimesForShift(shift, {
  includeTime = '',
  today = '',
  currentMinutes = -1,
  hasDailyReservation = false,
  minuteStep = 30,
} = {}) {
  if (![1, 30].includes(minuteStep)) throw new RangeError('Time precision must be one or thirty minutes')
  if (!shift?.start_time || !shift?.end_time) return []
  if (doctorDayCapacity(shift)?.full && !hasDailyReservation) return []
  const start = timeToMinutes(shift.start_time)
  const end = timeToMinutes(shift.end_time)
  const booked = new Set(bookedTimesForShift(shift).map((value) => String(value).slice(0, 5)))
  const isToday = Boolean(today) && shift.schedule_date === today
  const times = []

  for (let minutes = start; minutes + 30 <= end; minutes += minuteStep) {
    const value = minutesToTime(minutes)
    const isPast = isToday && minutes <= currentMinutes
    if ((!booked.has(value) || value === includeTime) && !isPast) times.push(value)
  }
  return times
}

export function selectAppointmentDoctor(form, doctorId) {
  return {
    ...form,
    doctor_id: doctorId,
    schedule_id: '',
    preferred_time: '',
  }
}

export function appointmentTimeGroups(schedules, {
  doctorId = '', date = '', today = '', currentMinutes = -1, existingAppointment = null,
  minuteStep = 30,
} = {}) {
  if (!date) return []
  return filterAvailableSchedules(schedules, { doctorId, date })
    .filter((shift) => !today || shift.schedule_date >= today)
    .sort((a, b) => `${a.schedule_date} ${a.start_time}`.localeCompare(`${b.schedule_date} ${b.start_time}`))
    .map((shift) => ({
      shift,
      times: availableTimesForShift(shift, {
        today, currentMinutes, minuteStep,
        hasDailyReservation: ['pending', 'approved', 'confirmed'].includes(existingAppointment?.status)
          && existingAppointment.doctor_id === shift.doctor_id
          && existingAppointment.preferred_date === shift.schedule_date,
        includeTime: shift.id === existingAppointment?.schedule_id
          ? existingAppointment.preferred_time?.slice(0, 5) : '',
      }),
    }))
    .filter((group) => group.times.length > 0)
}

export function selectAppointmentTime(form, shift, time) {
  return { ...selectAppointmentSchedule(form, shift), preferred_time: time }
}

export function selectManualAppointmentTime(form, groups, time) {
  const matching = groups.filter(({ shift, times }) => shift.doctor_id === form.doctor_id
    && shift.schedule_date === form.preferred_date && times.includes(time))
  const group = matching.find(({ shift }) => shift.id === form.schedule_id) || matching[0]
  return selectAppointmentTime(form, group?.shift, time)
}

export function appointmentTimeSelectionError(form, groups) {
  if (!form.preferred_time) return 'Enter your preferred appointment time.'
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.preferred_time)) return 'Enter a valid appointment time.'
  return groups.some(({ shift, times }) => shift.id === form.schedule_id
    && shift.doctor_id === form.doctor_id && shift.schedule_date === form.preferred_date
    && times.includes(form.preferred_time))
    ? '' : "That preferred time is unavailable. Enter another time within the doctor's shift."
}

export function shiftTimeError(start, end) {
  const pattern = /^([01]\d|2[0-3]):[0-5]\d$/
  if (!pattern.test(start) || !pattern.test(end)) return 'Enter valid start and end times.'
  if (timeToMinutes(end) - timeToMinutes(start) < 30) {
    return 'End time must be at least 30 minutes after start time.'
  }
  return ''
}

export function selectAppointmentDate(form, preferredDate) {
  return {
    ...form,
    preferred_date: preferredDate,
    schedule_id: '',
    preferred_time: '',
  }
}

export function selectAppointmentSchedule(form, slot) {
  return {
    ...form,
    doctor_id: slot?.doctor_id || form.doctor_id,
    schedule_id: slot?.id || '',
    preferred_date: slot?.schedule_date || form.preferred_date,
    preferred_time: '',
  }
}

export function selectAppointmentType(form, appointmentType) {
  return {
    ...form,
    appointment_type: appointmentType,
    previous_doctor_name: appointmentType === 'follow_up' ? form.previous_doctor_name : '',
  }
}

export function selectPaymentType(form, paymentType) {
  return {
    ...form,
    payment_type: paymentType,
    hmo_provider: paymentType === 'hmo' ? form.hmo_provider : '',
    hmo_card_number: paymentType === 'hmo' ? form.hmo_card_number : '',
  }
}

export function selectedAppointmentDocuments(files, paymentType) {
  return Object.entries(files).filter(([documentType, file]) => (
    file && (paymentType === 'hmo' || !documentType.startsWith('hmo_card_'))
  ))
}

export function buildAppointmentPayload(form) {
  return {
    ...form,
    preferred_time: form.preferred_time?.length === 5
      ? `${form.preferred_time}:00`
      : form.preferred_time,
  }
}

function validDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function bookingStepError(step, form, { doctorRequired = true, today = '', timeGroups } = {}) {
  if (step === 0) {
    if (doctorRequired && !form.doctor_id) return 'Choose an orthopedic specialist.'
    if (!form.preferred_date) return 'Choose your preferred appointment date.'
    if (!validDateOnly(form.preferred_date)) return 'Choose a valid appointment date.'
    if (today && form.preferred_date < today) return 'Choose today or a future appointment date.'
    if (timeGroups !== undefined) {
      const timeError = appointmentTimeSelectionError(form, timeGroups)
      if (timeError) return timeError
    }
    if (!form.schedule_id) return "Choose one of the doctor's available shifts."
    if (!form.preferred_time) return 'Choose your preferred appointment time.'
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.preferred_time)) return 'Choose a valid appointment time.'
    if (!form.concern?.trim()) return 'Enter the chief complaint or reason for the visit.'
    return ''
  }

  if (step === 1) {
    const name = typeof form.patient_name === 'string' ? form.patient_name.trim() : ''
    if (name.split(/\s+/).length < 2) {
      return 'Enter your full name, including at least a first and last name.'
    }
    if (!form.date_of_birth) return 'Enter the patient date of birth.'
    if (!validDateOnly(form.date_of_birth)) return 'Enter a valid date of birth.'
    if (today && form.date_of_birth > today) return 'Date of birth cannot be in the future.'
    if (!form.contact_number?.trim()) return 'Enter a mobile phone number.'
    let mobile = form.contact_number.trim().replace(/[\s()-]/g, '')
    if (mobile.startsWith('+63')) mobile = `0${mobile.slice(3)}`
    else if (mobile.startsWith('63') && mobile.length === 12) mobile = `0${mobile.slice(2)}`
    if (!/^09\d{9}$/.test(mobile)) return 'Enter a valid Philippine mobile number, such as 09171234567.'
    if (form.email?.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
      return 'Enter a valid email address.'
    }
    return ''
  }

  if (step === 2 && !form.consent_to_data_processing) {
    return 'Read the privacy notice and provide consent before sending the request.'
  }
  return ''
}
