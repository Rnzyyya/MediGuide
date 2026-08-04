import config from '../config'
import { clearAdminSession, getAdminAccessToken } from './adminAuth'

const API_TIMEOUT = 30000
const PUBLIC_SCHEDULE_TIMEOUT = 10000

async function request(endpoint, options = {}) {
  const {
    admin = false,
    accessCode = '',
    timeoutMs = API_TIMEOUT,
    headers: optionHeaders = {},
    ...fetchOptions
  } = options
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const adminAccessToken = admin ? await getAdminAccessToken() : null
    if (admin && !adminAccessToken) {
      const error = new Error('Clinic admin sign-in required')
      error.status = 401
      throw error
    }

    const response = await fetch(`${config.API_URL}${endpoint}`, {
      ...fetchOptions,
      headers: {
        'Content-Type': 'application/json',
        ...(adminAccessToken ? { Authorization: `Bearer ${adminAccessToken}` } : {}),
        ...(accessCode ? { 'X-Appointment-Access-Code': accessCode } : {}),
        ...optionHeaders,
      },
      signal: controller.signal,
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      if (admin && response.status === 401) {
        clearAdminSession()
      }
      const error = new Error(data.error || data.message || `Request failed with ${response.status}`)
      error.status = response.status
      error.code = data.code
      throw error
    }

    return data
  } catch (error) {
    if (controller.signal.aborted) {
      const timeoutError = new Error('The clinic service is taking longer than expected. Please try again.')
      timeoutError.code = 'request_timeout'
      throw timeoutError
    }
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

export function listDoctors() {
  return request('/api/doctors', { timeoutMs: PUBLIC_SCHEDULE_TIMEOUT })
}

export function listSchedules({ doctorId = '', availableOnly = false } = {}) {
  const params = new URLSearchParams()
  if (doctorId) params.set('doctor_id', doctorId)
  if (availableOnly) params.set('available', 'true')
  const query = params.toString()
  return request(`/api/schedules${query ? `?${query}` : ''}`, {
    timeoutMs: PUBLIC_SCHEDULE_TIMEOUT,
  })
}

export function createSchedule(payload) {
  return request('/api/schedules', {
    admin: true,
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateSchedule(scheduleId, payload) {
  return request(`/api/schedules/${scheduleId}`, {
    admin: true,
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function listAppointments({
  status = '',
  contactNumber = '',
  accessCode = '',
  admin = false,
} = {}) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (contactNumber) params.set('contact_number', contactNumber)
  const query = params.toString()
  return request(`/api/appointments${query ? `?${query}` : ''}`, { admin, accessCode })
}

export function createAppointment(payload) {
  return request('/api/appointments', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateAppointment(
  appointmentId,
  payload,
  { admin = false, accessCode = '' } = {},
) {
  return request(`/api/appointments/${appointmentId}`, {
    admin,
    accessCode,
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function cancelAppointment(appointmentId, accessCode) {
  return request(`/api/appointments/${appointmentId}/cancel`, {
    accessCode,
    method: 'POST',
  })
}

export function listClinicMessages(
  appointmentId = '',
  { admin = false, accessCode = '' } = {},
) {
  const query = appointmentId ? `?appointment_id=${encodeURIComponent(appointmentId)}` : ''
  return request(`/api/clinic-messages${query}`, { admin, accessCode })
}

export function sendClinicMessage(payload, { admin = false, accessCode = '' } = {}) {
  return request('/api/clinic-messages', {
    admin,
    accessCode,
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function cleanupExpiredAppointmentData() {
  return request('/api/privacy/retention-cleanup', {
    admin: true,
    method: 'POST',
    body: JSON.stringify({}),
  })
}
