import { UNCONFIRMED_STAFF_WRITE } from './staffWriteRecovery.js'
import { validReplyContext, replyConfirmationMatches } from './clinicReplyRecovery.js'

function confirmsStaffWrite(endpoint, method, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.error) return false
  if (method === 'DELETE') return data.deleted === true && typeof data.id === 'string' && Boolean(data.id)
  if (endpoint === '/api/privacy/retention-cleanup') {
    return data.scope === 'booking_details_only' && data.clinical_records_retained === true
  }
  if (/^\/api\/staff\/requests\/[^/]+\/decline$/.test(endpoint)) return data.status === 'declined'
  const key = endpoint === '/api/clinic-messages' ? 'message'
    : /\/amendments$/.test(endpoint) ? 'amendment'
      : /\/encounters(?:\/|$)/.test(endpoint) ? 'encounter'
        : /\/documents(?:\/|$)/.test(endpoint) ? 'document'
          : /^\/api\/patients(?:\/|$)/.test(endpoint) ? 'patient'
            : /^\/api\/doctors(?:\/|$)/.test(endpoint) ? 'doctor'
              : /^\/api\/schedules(?:\/|$)/.test(endpoint) ? 'schedule'
                : /^\/api\/staff(?:\/|$)/.test(endpoint) ? 'staff'
                  : /^\/api\/appointments(?:\/|$)/.test(endpoint) ? 'appointment' : null
  const record = key && data[key]
  return Boolean(record && typeof record === 'object' && !Array.isArray(record)
    && typeof (key === 'staff' ? record.user_id : record.id) === 'string'
    && (key === 'staff' ? record.user_id : record.id))
}

export function createClinicRequester({ apiUrl, getAdminAccessToken, clearAdminSession, recovery, getActorId, getIdentityScope = getActorId }) {
  return async function request(endpoint, options = {}) {
    const { admin = false, accessCode = '', timeoutMs = 30000, headers: optionHeaders = {}, replyContext = null, ...fetchOptions } = options
    const method = (fetchOptions.method || 'GET').toUpperCase()
    const isWrite = admin && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    let ticket = null
    const actorId = admin && getActorId ? getActorId() : null
    const identityScope = admin && getIdentityScope ? getIdentityScope() : null
    const identityCurrent = () => !admin || !getActorId
      || (getActorId() === actorId && getIdentityScope() === identityScope)
    try {
      const token = admin ? await getAdminAccessToken() : null
      if (admin && !token) {
        const error = new Error('Clinic admin sign-in required')
        error.status = 401
        throw error
      }
      if (admin && !identityCurrent()) throw new Error('Clinic sign-in changed. No new request was sent.')
      if (replyContext && (!isWrite || endpoint !== '/api/clinic-messages' || method !== 'POST'
        || !validReplyContext(replyContext) || !getActorId || actorId !== replyContext.actorId
        || optionHeaders['Idempotency-Key'] !== replyContext.key)) throw new Error('Invalid reply recovery context')
      if (isWrite) ticket = recovery.begin(replyContext)
      const response = await fetch(`${apiUrl}${endpoint}`, {
        ...fetchOptions,
        headers: {
          ...(!(fetchOptions.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(accessCode ? { 'X-Appointment-Access-Code': accessCode } : {}),
          ...optionHeaders,
        },
        signal: controller.signal,
      })
      let data = {}
      let parsed = false
      try { data = await response.json(); parsed = true } catch { /* Lost or malformed confirmation is uncertain for staff writes. */ }
      if (!response.ok) {
        if (admin && (response.status === 401 || data?.code === 'staff_mfa_required') && identityCurrent()) clearAdminSession()
        const error = new Error(data?.error || data?.message || `Request failed with ${response.status}`)
        error.status = response.status
        error.code = data?.code
        error.staffWriteRejected = parsed && response.status >= 400 && response.status < 500
          && response.status !== 408 && Boolean(typeof data?.error === 'string' || typeof data?.message === 'string')
        throw error
      }
      if (admin && !identityCurrent()) throw new Error('Clinic sign-in changed before confirmation')
      if (isWrite && (!parsed || !confirmsStaffWrite(endpoint, method, data))) {
        throw new Error('Invalid save confirmation')
      }
      if (replyContext && !replyConfirmationMatches(replyContext, JSON.parse(fetchOptions.body), data)) {
        throw new Error('Invalid reply confirmation')
      }
      if (ticket) recovery.finish(ticket, 'confirmed')
      return data
    } catch (caught) {
      let error = caught
      if (ticket) {
        const rejected = !replyContext && identityCurrent() && error.staffWriteRejected === true && !controller.signal.aborted
        recovery.finish(ticket, rejected ? 'rejected' : 'uncertain')
        if (!rejected) {
          error = new Error(UNCONFIRMED_STAFF_WRITE)
          error.status = caught?.status
          error.code = caught?.code
          error.staffWriteUncertain = true
        }
      }
      if (controller.signal.aborted) {
        if (isWrite && ticket) error.code = 'request_timeout'
        else {
          const timeoutError = new Error('The clinic service is taking longer than expected. Please try again.')
          timeoutError.code = 'request_timeout'
          throw timeoutError
        }
      }
      throw error
    } finally {
      clearTimeout(timeout)
    }
  }
}
