const STORAGE_KEY = 'orthoguide_unconfirmed_staff_write_v1'
export const UNCONFIRMED_STAFF_WRITE = 'The change could not be confirmed. It may already be saved. Check the affected record with clinic staff before submitting another change.'

export function createStaffWriteRecovery(storage = null) {
  const listeners = new Set()
  let active = null
  let replyContext = null
  let snapshot = { status: 'ready', storageUnavailable: false }
  const accessStorage = () => typeof storage === 'function' ? storage() : storage
  const publish = (status, storageUnavailable = false) => {
    snapshot = { status, storageUnavailable }
    listeners.forEach((listener) => listener())
  }
  try {
    if (accessStorage()?.getItem(STORAGE_KEY)) snapshot = { status: 'uncertain', storageUnavailable: false }
  } catch {
    snapshot = { status: 'uncertain', storageUnavailable: true }
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getReplyContext(actorId) {
      return snapshot.status === 'uncertain' && replyContext?.actorId === actorId ? replyContext : null
    },
    forgetReplyContext() { replyContext = null },
    resolveReply(context) {
      if (active || snapshot.status !== 'uncertain' || !context || context !== replyContext) return false
      try { accessStorage()?.removeItem(STORAGE_KEY) } catch {
        publish('uncertain', true)
        return false
      }
      replyContext = null
      publish('ready')
      return true
    },
    begin(context = null) {
      if (snapshot.status !== 'ready') {
        const error = new Error(UNCONFIRMED_STAFF_WRITE)
        error.code = 'staff_write_unconfirmed'
        error.staffWriteUncertain = true
        throw error
      }
      // Only a marker is persisted: never identity, record IDs, payloads or tokens.
      try { accessStorage()?.setItem(STORAGE_KEY, 'pending') } catch {
        publish('uncertain', true)
        const error = new Error('This browser cannot preserve save-confirmation state. No new request was sent. Enable browser session storage before saving.')
        error.code = 'staff_write_storage_unavailable'
        throw error
      }
      active = {}
      replyContext = context
      publish('pending')
      return active
    },
    finish(token, outcome) {
      if (!token || token !== active) return
      active = null
      if (!['confirmed', 'rejected'].includes(outcome)) {
        publish('uncertain')
        return
      }
      try { accessStorage()?.removeItem(STORAGE_KEY) } catch {
        publish('uncertain', true)
        return
      }
      replyContext = null
      publish('ready')
    },
    acknowledge(confirmation) {
      if (active || snapshot.status !== 'uncertain' || confirmation !== 'CHECKED') return false
      try {
        const currentStorage = accessStorage()
        currentStorage?.getItem(STORAGE_KEY)
        currentStorage?.removeItem(STORAGE_KEY)
      } catch {
        publish('uncertain', true)
        return false
      }
      replyContext = null
      publish('ready')
      return true
    },
  }
}

export const staffWriteRecovery = createStaffWriteRecovery(() => globalThis.sessionStorage)
