import config from '../config'
import { clearAdminSession, getAdminAccessToken } from './adminAuth'

const API_TIMEOUT = 30000
const PUBLIC_SCHEDULE_TIMEOUT = 10000

function normalizeBookedTimes(value) {
  if (Array.isArray(value)) return value
  if (!value) return []
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value.replaceAll("'", '"'))
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return value
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((time) => time.trim().replace(/^"|"$/g, ''))
        .filter(Boolean)
    }
  }
  if (typeof value === 'object') return Object.values(value)
  return []
}

function normalizeSchedule(schedule) {
  return {
    ...schedule,
    booked_times: normalizeBookedTimes(schedule?.booked_times),
  }
}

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

    const isFormData = fetchOptions.body instanceof FormData
    const response = await fetch(`${config.API_URL}${endpoint}`, {
      ...fetchOptions,
      headers: {
        ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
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

export function listDoctors({ archived = false, admin = false, page = 1 } = {}) {
  const query = archived ? `?archived=true&page=${page}` : ''
  return request(`/api/doctors${query}`, {
    admin,
    timeoutMs: admin ? API_TIMEOUT : PUBLIC_SCHEDULE_TIMEOUT,
  })
}

export function createDoctor(payload) {
  return request('/api/doctors', {
    admin: true,
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function listDoctorCandidates() {
  return request('/api/doctors/candidates', { admin: true })
}

export function updateDoctor(doctorId, payload) {
  return request(`/api/doctors/${doctorId}`, {
    admin: true,
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function archiveDoctor(doctorId, reason = '') {
  return request(`/api/doctors/${doctorId}/archive`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function restoreDoctor(doctorId) {
  return request(`/api/doctors/${doctorId}/restore`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function deleteDoctor(doctorId) {
  return request(`/api/doctors/${doctorId}`, {
    admin: true,
    method: 'DELETE',
  })
}

export function listSchedules({
  doctorId = '',
  availableOnly = false,
  archived = false,
  admin = false,
  month = '',
  page = 1,
} = {}) {
  const params = new URLSearchParams()
  if (doctorId) params.set('doctor_id', doctorId)
  if (availableOnly) params.set('available', 'true')
  if (archived) {
    params.set('archived', 'true')
    params.set('page', String(page))
  }
  if (month) {
    params.set('month', month)
    params.set('page', String(page))
  }
  const query = params.toString()
  return request(`/api/schedules${query ? `?${query}` : ''}`, {
    admin,
    timeoutMs: admin ? API_TIMEOUT : PUBLIC_SCHEDULE_TIMEOUT,
  }).then((data) => ({
    ...data,
    schedules: (data.schedules || []).map(normalizeSchedule),
  }))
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

export function archiveSchedule(scheduleId, reason = '') {
  return request(`/api/schedules/${scheduleId}/archive`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function restoreSchedule(scheduleId) {
  return request(`/api/schedules/${scheduleId}/restore`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function deleteSchedule(scheduleId) {
  return request(`/api/schedules/${scheduleId}`, {
    admin: true,
    method: 'DELETE',
  })
}

export function listAppointments({
  status = '',
  contactNumber = '',
  accessCode = '',
  admin = false,
  archived = false,
  month = '',
  view = '',
  page = 1,
} = {}) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (contactNumber) params.set('contact_number', contactNumber)
  if (archived) params.set('archived', 'true')
  if (month || view || archived) {
    if (month) params.set('month', month)
    if (view) params.set('view', view)
    params.set('page', String(page))
  }
  const query = params.toString()
  return request(`/api/appointments${query ? `?${query}` : ''}`, { admin, accessCode })
}

export function archiveAppointment(appointmentId, reason = '') {
  return request(`/api/appointments/${appointmentId}/archive`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function restoreAppointment(appointmentId) {
  return request(`/api/appointments/${appointmentId}/restore`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function deleteAppointment(appointmentId) {
  return request(`/api/appointments/${appointmentId}`, {
    admin: true,
    method: 'DELETE',
  })
}

export function createAppointment(payload, { requestKey = '' } = {}) {
  return request('/api/appointments', {
    method: 'POST',
    headers: requestKey ? { 'Idempotency-Key': requestKey } : {},
    body: JSON.stringify(payload),
  })
}

export function listAppointmentDocuments(
  appointmentId = '',
  { admin = false, accessCode = '' } = {},
) {
  const query = appointmentId ? `?appointment_id=${encodeURIComponent(appointmentId)}` : ''
  return request(`/api/appointment-documents${query}`, { admin, accessCode })
}

export function uploadAppointmentDocument(appointmentId, documentType, file, accessCode) {
  const body = new FormData()
  body.append('document_type', documentType)
  body.append('file', file)
  return request(`/api/appointments/${appointmentId}/documents`, {
    accessCode,
    method: 'POST',
    body,
    timeoutMs: 60000,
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

export function previewRetentionCleanup() {
  return request('/api/privacy/retention-cleanup', { admin: true, cache: 'no-store' })
}

export function cleanupExpiredAppointmentData(previewToken) {
  return request('/api/privacy/retention-cleanup', {
    admin: true,
    method: 'POST',
    body: JSON.stringify({ confirm: true, preview_token: previewToken }),
  })
}

export function listPatients({ search = '', page = 1, archived = false } = {}) {
  const params = new URLSearchParams({ page: String(page), page_size: '20' })
  if (search) params.set('search', search)
  if (archived) params.set('archived', 'true')
  return request(`/api/patients?${params.toString()}`, { admin: true })
}

export function getPatient(patientId) {
  return request(`/api/patients/${patientId}`, { admin: true })
}

export function createPatient(payload) {
  return request('/api/patients', {
    admin: true,
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updatePatient(patientId, payload) {
  return request(`/api/patients/${patientId}`, {
    admin: true,
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function archivePatient(patientId, reason = '') {
  return request(`/api/patients/${patientId}/archive`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function restorePatient(patientId) {
  return request(`/api/patients/${patientId}/restore`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function deletePatient(patientId) {
  return request(`/api/patients/${patientId}`, {
    admin: true,
    method: 'DELETE',
  })
}

export function createPatientEncounter(patientId, payload) {
  return request(`/api/patients/${patientId}/encounters`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updatePatientEncounter(encounterId, payload) {
  return request(`/api/encounters/${encounterId}`, {
    admin: true,
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function createEncounterAmendment(encounterId, payload) {
  return request(`/api/encounters/${encounterId}/amendments`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function archivePatientEncounter(encounterId, reason = '') {
  return request(`/api/encounters/${encounterId}/archive`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function restorePatientEncounter(encounterId) {
  return request(`/api/encounters/${encounterId}/restore`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function createPatientDocument(patientId, payload) {
  return request(`/api/patients/${patientId}/documents`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updatePatientDocument(documentId, payload) {
  return request(`/api/documents/${documentId}`, {
    admin: true,
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function archivePatientDocument(documentId, reason = '') {
  return request(`/api/documents/${documentId}/archive`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function restorePatientDocument(documentId) {
  return request(`/api/documents/${documentId}/restore`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function listClinicStaff({ archived = false, page = 1 } = {}) {
  return request(`/api/staff${archived ? `?archived=true&page=${page}` : ''}`, { admin: true })
}

export function restoreClinicStaff(userId) {
  return request(`/api/staff/${userId}/restore`, { admin: true, method: 'POST' })
}

export function listClinicStaffRequests() {
  return request('/api/staff/requests', { admin: true })
}

export function approveClinicStaffRequest(userId, payload) {
  return request(`/api/staff/requests/${userId}/approve`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function declineClinicStaffRequest(userId, payload = {}) {
  return request(`/api/staff/requests/${userId}/decline`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateClinicStaff(userId, payload) {
  return request(`/api/staff/${userId}`, {
    admin: true,
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function archiveClinicStaff(userId, reason = '') {
  return request(`/api/staff/${userId}/archive`, {
    admin: true,
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}
