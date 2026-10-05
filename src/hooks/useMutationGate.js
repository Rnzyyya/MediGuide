import { useMemo, useRef, useSyncExternalStore } from 'react'
import { createMutationGate, guardMutation } from '../services/mutationGate'

export function useMutationGate() {
  const gateRef = useRef(null)
  if (!gateRef.current) gateRef.current = createMutationGate()
  const gate = gateRef.current
  const pending = useSyncExternalStore(gate.subscribe, gate.getSnapshot, gate.getSnapshot)
  const guard = useMemo(() => (handler) => guardMutation(gate, handler), [gate])
  return { pending, guard }
}
