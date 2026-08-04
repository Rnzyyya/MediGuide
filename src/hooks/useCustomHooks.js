/**
 * useLocalStorage Hook
 * Manages state that persists to localStorage with automatic sync
 */

import { useState, useEffect } from 'react'
import { getAdminSession, subscribeToAdminSession } from '../services/adminAuth'

export function useAdminSessionStatus() {
  const [isAdmin, setIsAdmin] = useState(() => Boolean(getAdminSession()))

  useEffect(() => {
    return subscribeToAdminSession(() => {
      setIsAdmin(Boolean(getAdminSession()))
    })
  }, [])

  return isAdmin
}

export function useAdminSession() {
  const [session, setSession] = useState(getAdminSession)

  useEffect(() => {
    return subscribeToAdminSession(() => {
      setSession(getAdminSession())
    })
  }, [])

  return session
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return isOnline
}

/**
 * Custom hook for managing localStorage state
 * @param {string} key - localStorage key
 * @param {any} initialValue - Initial value if key doesn't exist
 * @returns {[any, Function]} - [storedValue, setValue]
 */
export function useLocalStorage(key, initialValue) {
  // Get stored value or use initial value
  const getStoredValue = () => {
    try {
      const item = window.localStorage.getItem(key)
      return item ? JSON.parse(item) : initialValue
    } catch (error) {
      console.warn(`Error reading localStorage key "${key}":`, error)
      return initialValue
    }
  }

  const [storedValue, setStoredValue] = useState(getStoredValue)

  // Update localStorage when state changes
  const setValue = (value) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value
      setStoredValue(valueToStore)
      window.localStorage.setItem(key, JSON.stringify(valueToStore))
    } catch (error) {
      console.warn(`Error setting localStorage key "${key}":`, error)
    }
  }

  return [storedValue, setValue]
}

/**
 * useAsync Hook
 * Manages async operations with loading and error states
 */

/**
 * Custom hook for managing async operations
 * @param {Function} asyncFunction - Async function to execute
 * @param {Array} dependencies - Dependency array for useEffect
 * @returns {Object} - { status, value, error }
 */
export function useAsync(asyncFunction, dependencies = []) {
  const [status, setStatus] = useState('idle')
  const [value, setValue] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let isMounted = true

    const execute = async () => {
      setStatus('pending')
      setValue(null)
      setError(null)

      try {
        const response = await asyncFunction()
        if (isMounted) {
          setValue(response)
          setStatus('success')
        }
      } catch (err) {
        if (isMounted) {
          setError(err)
          setStatus('error')
        }
      }
    }

    execute()

    return () => {
      isMounted = false
    }
  }, dependencies)

  return { status, value, error }
}

/**
 * useGeolocation Hook
 * Gets user's current geolocation
 */

/**
 * Custom hook for geolocation
 * @returns {Object} - { coords, loading, error }
 */
export function useGeolocation() {
  const [coordinates, setCoordinates] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!navigator.geolocation) {
      setError('Geolocation not supported')
      setLoading(false)
      return
    }

    const handleSuccess = (position) => {
      const { latitude, longitude } = position.coords
      setCoordinates({ latitude, longitude })
      setLoading(false)
    }

    const handleError = (err) => {
      setError(err.message)
      setLoading(false)
    }

    navigator.geolocation.getCurrentPosition(handleSuccess, handleError)
  }, [])

  return { coords: coordinates, loading, error }
}

/**
 * usePrevious Hook
 * Returns previous value of a prop or state
 */

/**
 * Custom hook to get previous value
 * @param {any} value - Current value
 * @returns {any} - Previous value
 */
export function usePrevious(value) {
  const ref = React.useRef()

  useEffect(() => {
    ref.current = value
  }, [value])

  return ref.current
}
