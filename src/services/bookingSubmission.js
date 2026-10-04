const SUBMISSION_KEY = 'orthoguide_unconfirmed_booking_v1'

export function bookingFailureOutcome(error) {
  if (error?.code === 'slot_unavailable' || error?.status === 404) return 'slot'
  if (error?.status >= 400 && error.status < 500) return 'rejected'
  return 'uncertain'
}

// Store only an outcome marker, never the submitted identity or health details.
export function createBookingSubmissionGuard(storage) {
  let blocked = false
  let busy = false
  try { blocked = storage?.getItem(SUBMISSION_KEY) === 'pending' } catch { /* Use the in-memory guard. */ }

  function persist() {
    try {
      if (blocked) storage?.setItem(SUBMISSION_KEY, 'pending')
      else storage?.removeItem(SUBMISSION_KEY)
    } catch { /* Storage failure must not unlock an in-flight request. */ }
  }

  return {
    get blocked() { return blocked },
    begin() {
      if (busy || blocked) return false
      busy = true
      blocked = true
      persist()
      return true
    },
    finish(outcome) {
      busy = false
      blocked = outcome === 'uncertain'
      persist()
    },
    confirmNotSaved() {
      if (busy) return false
      blocked = false
      persist()
      return true
    },
  }
}
