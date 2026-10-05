// One in-flight write per mounted workspace, including section changes.
export function createMutationGate() {
  let pending = false
  const listeners = new Set()
  const publish = () => listeners.forEach((listener) => listener())
  return {
    getSnapshot: () => pending,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async run(action) {
      if (pending) return
      pending = true
      publish()
      try {
        return await action()
      } finally {
        pending = false
        publish()
      }
    },
  }
}

export function guardMutation(gate, handler) {
  return (event) => {
    // Prevent native form navigation even when a repeated submission is ignored.
    event?.preventDefault?.()
    return gate.run(() => handler(event))
  }
}
