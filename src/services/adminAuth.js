import config from '../config.js'

const SESSION_KEY = 'orthoguide-clinic-admin-session'
const SESSION_CHANGE_EVENT = 'orthoguide-clinic-admin-session-change'
const EXPIRY_BUFFER_MS = 60_000

export function isAdminAuthConfigured() {
  return Boolean(config.SUPABASE_URL && config.SUPABASE_PUBLISHABLE_KEY)
}

export function getAdminSession() {
  try {
    const stored = window.sessionStorage.getItem(SESSION_KEY)
    return stored ? JSON.parse(stored) : null
  } catch {
    return null
  }
}

function saveAdminSession(session) {
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
  window.dispatchEvent(new Event(SESSION_CHANGE_EVENT))
  return session
}

export function clearAdminSession() {
  window.sessionStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event(SESSION_CHANGE_EVENT))
}

export function subscribeToAdminSession(callback) {
  const handleStorage = (event) => {
    if (event.key === SESSION_KEY) {
      callback()
    }
  }

  window.addEventListener(SESSION_CHANGE_EVENT, callback)
  window.addEventListener('storage', handleStorage)

  return () => {
    window.removeEventListener(SESSION_CHANGE_EVENT, callback)
    window.removeEventListener('storage', handleStorage)
  }
}

async function authRequest(path, body, accessToken = '', method = 'POST') {
  const response = await fetch(`${config.SUPABASE_URL}/auth/v1${path}`, {
    method,
    headers: {
      apikey: config.SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.msg || data.error_description || data.message || 'Authentication failed')
    error.code = data.error_code || data.code
    error.details = data
    error.status = response.status
    throw error
  }

  return data
}

function normalizeSession(data) {
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + Number(data.expires_in || 3600) * 1000,
    user: data.user || null,
  }
}

async function verifyClinicAdmin(accessToken) {
  const response = await fetch(`${config.API_URL}/api/admin/session`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(data.error || 'This account cannot access clinic administration')
    error.status = response.status
    error.code = data.code
    error.details = data
    throw error
  }

  return data
}

async function submitStaffOnboarding(accessToken, fullName) {
  const response = await fetch(`${config.API_URL}/api/staff/onboarding`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ full_name: fullName }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.error || 'Unable to submit clinic access request')
    error.code = data.code
    error.status = response.status
    throw error
  }
  return data
}

async function assertPasswordIsSafe(password) {
  const response = await fetch(`${config.API_URL}/api/security/password-exposure`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password }),
  })
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(data.error || 'Unable to verify password security. Please try again.')
    error.code = data.code || 'password_check_failed'
    error.status = response.status
    throw error
  }
  if (data.compromised) {
    const error = new Error('This password has appeared in a known data breach. Choose a different password.')
    error.code = 'password_compromised'
    throw error
  }
}

export async function registerClinicStaff({ email, fullName, password }) {
  if (!isAdminAuthConfigured()) {
    throw new Error('Clinic staff registration is not configured')
  }

  await assertPasswordIsSafe(password)
  const redirectTo = encodeURIComponent(`${window.location.origin}/staff-access`)
  const data = await authRequest(`/signup?redirect_to=${redirectTo}`, {
    email,
    password,
    data: {
      full_name: fullName,
      requested_access: 'clinic_staff',
    },
  })

  if (!data.access_token) {
    return { confirmationRequired: true, user: data.user || { email } }
  }

  let onboarding
  try {
    onboarding = await submitStaffOnboarding(data.access_token, fullName)
  } finally {
    await authRequest('/logout', null, data.access_token).catch(() => {})
  }
  return { request: onboarding.request, user: data.user || { email } }
}

export async function signInClinicAdmin(email, password) {
  if (!isAdminAuthConfigured()) {
    throw new Error('Clinic admin authentication is not configured')
  }

  const data = await authRequest('/token?grant_type=password', { email, password })
  const session = normalizeSession(data)

  try {
    const verification = await verifyClinicAdmin(session.access_token)
    session.admin = verification.user
  } catch (error) {
    if (error.code === 'staff_approval_pending') {
      await authRequest('/logout', null, session.access_token).catch(() => {})
      return {
        pending: true,
        user: error.details?.user || { email },
      }
    }
    if (
      error.code === 'admin_forbidden'
      && session.user?.user_metadata?.requested_access === 'clinic_staff'
    ) {
      const fullName = String(session.user.user_metadata.full_name || '').trim()
      if (fullName) {
        let onboarding
        try {
          onboarding = await submitStaffOnboarding(session.access_token, fullName)
        } finally {
          await authRequest('/logout', null, session.access_token).catch(() => {})
        }
        return { pending: true, user: onboarding.request || { email, full_name: fullName } }
      }
    }
    await authRequest('/logout', null, session.access_token).catch(() => {})
    throw error
  }

  return saveAdminSession(session)
}

export async function requestClinicAdminPasswordReset(email) {
  if (!isAdminAuthConfigured()) {
    throw new Error('Clinic admin authentication is not configured')
  }

  const redirectTo = encodeURIComponent(`${window.location.origin}/staff-access`)
  return authRequest(`/recover?redirect_to=${redirectTo}`, { email })
}

export function getPasswordRecoveryToken() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  if (params.get('type') !== 'recovery') {
    return ''
  }
  return params.get('access_token') || ''
}

export function getClinicInviteSession() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  if (params.get('type') !== 'invite') return null
  const accessToken = params.get('access_token') || ''
  return accessToken ? { accessToken } : null
}

export function getClinicSignupSession() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  if (params.get('type') !== 'signup') return null
  const accessToken = params.get('access_token') || ''
  return accessToken ? { accessToken } : null
}

export async function completeConfirmedStaffSignup(accessToken) {
  if (!accessToken) throw new Error('The confirmation link is invalid or has expired')
  const userData = await authRequest('/user', null, accessToken, 'GET')
  const user = userData.user || userData
  const fullName = String(user.user_metadata?.full_name || '').trim()
  if (!fullName) throw new Error('Your staff account is missing a full name')
  let onboarding
  try {
    onboarding = await submitStaffOnboarding(accessToken, fullName)
  } finally {
    await authRequest('/logout', null, accessToken).catch(() => {})
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
  }
  return { request: onboarding.request, user }
}

export async function completeClinicInvite(accessToken, { fullName, password }) {
  if (!accessToken) {
    throw new Error('The invitation link is invalid or has expired')
  }
  await assertPasswordIsSafe(password)
  const userData = await authRequest('/user', {
    password,
    data: { full_name: fullName },
  }, accessToken, 'PUT')

  let data
  try {
    data = await submitStaffOnboarding(accessToken, fullName)
  } finally {
    await authRequest('/logout', null, accessToken).catch(() => {})
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
  }
  return {
    request: data.request,
    user: userData.user || userData,
  }
}

export async function updateClinicAdminPassword(accessToken, password) {
  if (!accessToken) {
    throw new Error('The password recovery link is invalid or has expired')
  }

  await assertPasswordIsSafe(password)
  await authRequest('/user', { password }, accessToken, 'PUT')
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
}

async function refreshAdminSession(session) {
  const data = await authRequest('/token?grant_type=refresh_token', {
    refresh_token: session.refresh_token,
  })
  const refreshed = normalizeSession(data)
  const verification = await verifyClinicAdmin(refreshed.access_token)
  refreshed.admin = verification.user
  return saveAdminSession(refreshed)
}

export async function getAdminAccessToken() {
  const session = getAdminSession()
  if (!session?.access_token) {
    return null
  }

  if (session.expires_at > Date.now() + EXPIRY_BUFFER_MS) {
    return session.access_token
  }

  if (!session.refresh_token) {
    clearAdminSession()
    return null
  }

  try {
    const refreshed = await refreshAdminSession(session)
    return refreshed.access_token
  } catch {
    clearAdminSession()
    return null
  }
}

export async function refreshAdminIdentity() {
  const session = getAdminSession()
  const accessToken = await getAdminAccessToken()
  if (!session || !accessToken) return null

  const verification = await verifyClinicAdmin(accessToken)
  return saveAdminSession({
    ...getAdminSession(),
    admin: verification.user,
  })
}

export async function signOutClinicAdmin() {
  const session = getAdminSession()
  try {
    if (session?.access_token && isAdminAuthConfigured()) {
      await authRequest('/logout', null, session.access_token)
    }
  } catch {
    // Local sign-out must still complete when Supabase is temporarily unavailable.
  } finally {
    clearAdminSession()
  }
}
