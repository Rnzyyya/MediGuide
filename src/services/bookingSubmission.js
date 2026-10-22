const SUBMISSION_KEY = 'orthoguide_unconfirmed_booking_v1'
const TERMINAL_RETRY_CODES = new Set(['booking_key_conflict', 'booking_key_expired', 'booking_request_gone', 'booking_key_invalid'])
const KEY_PATTERN = /^v1\.([1-9]\d{9})\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export function bookingFailureOutcome(error) {
  if (['booking_in_progress', 'booking_key_conflict', 'booking_key_expired', 'booking_request_gone'].includes(error?.code)) return 'uncertain'
  if (['slot_unavailable', 'doctor_daily_limit_reached'].includes(error?.code) || error?.status === 404) return 'slot'
  if (error?.status >= 400 && error.status < 500) return 'rejected'
  return 'uncertain'
}

// Store only an outcome marker, never the submitted identity or health details.
export function createBookingRequestKey() {
  return `v1.${Math.floor(Date.now() / 1000)}.${globalThis.crypto.randomUUID()}`
}

export function createBookingSubmissionGuard(storage, keyFactory = null, now = Date.now) {
  let blocked = false
  let busy = false
  let requestKey = ''
  let payloadJson = ''
  let files = []
  let terminal = false
  let retryAfter = 0
  try { blocked = storage?.getItem(SUBMISSION_KEY) === 'pending' } catch { /* Use the in-memory guard. */ }

  function persist() {
    try {
      if (blocked) storage?.setItem(SUBMISSION_KEY, 'pending')
      else storage?.removeItem(SUBMISSION_KEY)
    } catch { /* Storage failure must not unlock an in-flight request. */ }
  }

  function clearSnapshot() {
    requestKey = ''
    payloadJson = ''
    files = []
    terminal = false
    retryAfter = 0
  }

  function retryReason() {
    if (!blocked || !payloadJson || !KEY_PATTERN.test(requestKey)) return 'unavailable'
    if (terminal) return 'terminal'
    const issued = Number(requestKey.split('.')[1]) * 1000
    if (issued > now() + 120000 || issued + 86400000 <= now()) return 'expired'
    if (busy) return 'busy'
    if (now() < retryAfter) return 'wait'
    return ''
  }

  return {
    get blocked() { return blocked },
    get requestKey() { return requestKey },
    get payload() { return payloadJson ? JSON.parse(payloadJson) : null },
    get files() { return files },
    get retryReason() { return retryReason() },
    get canRetry() { return retryReason() === '' },
    begin(payload, documents = []) {
      if (busy || blocked) return false
      // Keep an exact JSON snapshot and immutable File references in memory only.
      const snapshot = payload ? JSON.stringify(payload) : ''
      const snapshotFiles = Object.freeze(documents.map(([type, file]) => Object.freeze([type, file])))
      const key = keyFactory ? keyFactory() : ''
      payloadJson = snapshot
      files = snapshotFiles
      requestKey = key
      busy = true
      blocked = true
      persist()
      return true
    },
    beginRetry() {
      if (retryReason()) return false
      busy = true
      return true
    },
    finish(outcome, error = null) {
      busy = false
      blocked = outcome === 'uncertain'
      if (!blocked) clearSnapshot()
      else {
        terminal ||= TERMINAL_RETRY_CODES.has(error?.code)
        // A failed retry never proves that the earlier attempt was not saved.
        retryAfter = now() + (error?.status === 429 ? 30000 : error?.code === 'booking_in_progress' ? 5000 : 0)
      }
      persist()
    },
    confirmNotSaved() {
      if (busy) return false
      blocked = false
      clearSnapshot()
      persist()
      return true
    },
  }
}
