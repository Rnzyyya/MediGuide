// Tokens identify a particular visit, not just a tab name (including A -> B -> A).
export function createViewScope() {
  let current = null
  return {
    activate(token) { current = token },
    deactivate(token) { if (current === token) current = null },
    isCurrent(token) { return current === token },
    guard(token, callback) {
      return (...args) => current === token ? callback(...args) : undefined
    },
  }
}
