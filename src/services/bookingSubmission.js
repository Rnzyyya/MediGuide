const SUBMISSION_KEY = 'orthoguide_unconfirmed_booking_v1'

export function bookingFailureOutcome(error) {
  if (['booking_in_progress', 'booking_key_conflict', 'booking_key_expired', 'booking_request_gone'].includes(error?.code)) return 'uncertain'
  if (error?.code === 'slot_unavailable' || error?.status === 404) return 'slot'
  if (error?.status >= 400 && error.status < 500) return 'rejected'
  return 'uncertain'
}

// Store only an outcome marker, never the submitted identity or health details.
export function createBookingRequestKey() {
  return `v1.${Math.floor(Date.now() / 1000)}.${globalThis.crypto.randomUUID()}`
}

export function createBookingSubmissionGuard(storage, keyFactory = null) {
  let blocked = false
  let busy = false
  let requestKey = ''
  try { blocked = storage?.getItem(SUBMISSION_KEY) === 'pending' } catch { /* Use the in-memory guard. */ }

  function persist() {
    try {
      if (blocked) storage?.setItem(SUBMISSION_KEY, 'pending')
      else storage?.removeItem(SUBMISSION_KEY)
    } catch { /* Storage failure must not unlock an in-flight request. */ }
  }

  return {
    get blocked() { return blocked },
    get requestKey() { return requestKey },
    begin() {
      if (busy || blocked) return false
      requestKey = keyFactory ? keyFactory() : ''
      busy = true
      blocked = true
      persist()
      return true
    },
    finish(outcome) {
      busy = false
      blocked = outcome === 'uncertain'
      if (!blocked) requestKey = ''
      persist()
    },
    confirmNotSaved() {
      if (busy) return false
      blocked = false
      requestKey = ''
      persist()
      return true
    },
  }
}
