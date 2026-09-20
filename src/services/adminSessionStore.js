export function createAdminSessionStore() {
  let session = null
  const listeners = new Set()

  function notify() {
    listeners.forEach((listener) => listener(session))
  }

  return {
    get() {
      return session
    },
    save(nextSession) {
      session = nextSession
      notify()
      return session
    },
    clear() {
      session = null
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

const adminSessionStore = createAdminSessionStore()

export const getAdminSession = () => adminSessionStore.get()
export const saveAdminSession = (session) => adminSessionStore.save(session)
export const clearAdminSession = () => adminSessionStore.clear()
export const subscribeToAdminSession = (listener) => adminSessionStore.subscribe(listener)
