import { useLayoutEffect, useMemo, useRef } from 'react'
import { createViewScope } from '../services/viewScope'

export function useViewScope(section, identity) {
  const controllerRef = useRef(null)
  if (!controllerRef.current) controllerRef.current = createViewScope()
  const token = useMemo(() => ({}), [section, identity])
  const controller = controllerRef.current
  useLayoutEffect(() => {
    controller.activate(token)
    return () => controller.deactivate(token)
  }, [controller, token])
  return useMemo(() => ({
    isCurrent: () => controller.isCurrent(token),
    guard: (callback) => controller.guard(token, callback),
  }), [controller, token])
}
