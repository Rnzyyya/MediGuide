import config from '../config.js'
import {
  clearAdminSession,
  getAdminSession,
  saveAdminSession,
  subscribeToAdminSession,
} from './adminSessionStore.js'

const EXPIRY_BUFFER_MS = 60_000

export {
  clearAdminSession,
  getAdminSession,
  subscribeToAdminSession,
}

export function isAdminAuthConfigured() {
  return Boolean(config.SUPABASE_URL && config.SUPABASE_PUBLISHABLE_KEY)
}

async function authRequest(path, body, accessToken = '', method = 'POST') {
  const response = await fetch(`${config.SUPABASE_URL}/auth/v1${path}`, {
    method,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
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
    error.retryAfterSeconds = Math.max(1, Number(response.headers.get('Retry-After')) || 60)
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
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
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

  if (data.user?.mfa_verified !== true) {
    const error = new Error('Authenticator verification is required before opening the clinic workspace.')
    error.code = 'staff_mfa_required'
    error.status = 403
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

  const response = await fetch(`${config.API_URL}/api/admin/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.error || 'Authentication failed')
    error.code = data.code
    error.details = data
    error.status = response.status
    error.retryAfterSeconds = Number(data.retry_after_seconds || response.headers.get('Retry-After') || 0)
    throw error
  }
  const session = normalizeSession(data)

  try {
    const verification = await verifyClinicAdmin(session.access_token)
    session.admin = verification.user
  } catch (error) {
    if (error.code === 'staff_mfa_required') {
      clearAdminSession()
      return { mfaRequired: true, session }
    }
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

function requireMfaSession(session) {
  if (!session?.access_token || !Number.isFinite(session.expires_at) || session.expires_at <= Date.now()) {
    throw new Error('Your verification session expired. Sign in again.')
  }
}

function requireFactorId(factorId) {
  if (typeof factorId !== 'string' || !/^[a-zA-Z0-9-]{1,100}$/.test(factorId)) {
    throw new Error('Invalid authenticator. Sign in again.')
  }
}

export async function getClinicMfaFactors(session) {
  requireMfaSession(session)
  const data = await authRequest('/user', null, session.access_token, 'GET')
  const user = data.user || data
  if (user.id !== session.user?.id || !Array.isArray(user.factors || [])) {
    throw new Error('Unable to confirm the authenticator account. Sign in again.')
  }
  return (user.factors || []).filter(factor => factor.factor_type === 'totp').map(factor => ({
    id: factor.id, status: factor.status, friendly_name: factor.friendly_name || 'Authenticator',
  }))
}

async function mfaQrImage(totp, email) {
  try {
    let uri = totp.uri
    if (uri == null || uri === '') {
      if (typeof email !== 'string' || !email || email.length > 254) return ''
      const params = new URLSearchParams({ secret: totp.secret, issuer: 'OrthoGuide', algorithm: 'SHA1', digits: '6', period: '30' })
      uri = `otpauth://totp/${encodeURIComponent(`OrthoGuide:${email}`)}?${params}`
    }
    if (typeof uri !== 'string' || uri.length > 2048 || /[\x00-\x20]/.test(uri)) return ''
    const parsed = new URL(uri)
    const params = parsed.searchParams
    const keys = [...params.keys()]
    if (parsed.protocol !== 'otpauth:' || parsed.hostname !== 'totp' || parsed.username || parsed.password || parsed.port || parsed.hash
      || parsed.pathname.length <= 1 || new Set(keys).size !== keys.length
      || keys.some(key => !['secret', 'issuer', 'algorithm', 'digits', 'period'].includes(key))
      || params.get('secret')?.replace(/=+$/, '').toUpperCase() !== totp.secret.replace(/=+$/, '').toUpperCase()
      || (params.get('algorithm') || 'SHA1').toUpperCase() !== 'SHA1'
      || (params.get('digits') || '6') !== '6' || (params.get('period') || '30') !== '30') return ''
    // Encode locally; provider SVG variants and external QR services are never used.
    const { default: QRCode } = await import('qrcode')
    return await QRCode.toDataURL(uri, { type: 'image/png', errorCorrectionLevel: 'M', margin: 4, scale: 6 })
  } catch {
    return ''
  }
}

export async function enrollClinicMfa(session) {
  const factors = await getClinicMfaFactors(session)
  if (factors.some(factor => factor.status === 'verified')) {
    throw new Error('An authenticator is already active. Return to sign in and use its code.')
  }
  // Starting a new setup explicitly replaces only unfinished OrthoGuide factors.
  for (const factor of factors.filter(item => item.status === 'unverified' && item.friendly_name.startsWith('OrthoGuide '))) {
    requireFactorId(factor.id)
    await authRequest(`/factors/${factor.id}`, null, session.access_token, 'DELETE')
  }
  const data = await authRequest('/factors', {
    factor_type: 'totp', issuer: 'OrthoGuide', friendly_name: `OrthoGuide ${Date.now()}`,
  }, session.access_token)
  requireFactorId(data.id)
  if (data.type !== 'totp' || typeof data.totp?.secret !== 'string' || !/^[A-Z2-7]{16,128}={0,6}$/i.test(data.totp.secret)) {
    throw new Error('Authenticator setup could not be read. Sign in again to restart setup.')
  }
  return {
    id: data.id,
    secret: data.totp.secret,
    qr: await mfaQrImage(data.totp, session.user?.email),
  }
}

export async function verifyClinicMfa(session, factorId, code) {
  requireMfaSession(session)
  requireFactorId(factorId)
  if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code)) {
    throw new Error('Enter the six-digit code from your authenticator app.')
  }
  const challenge = await authRequest(`/factors/${factorId}/challenge`, {}, session.access_token)
  if (typeof challenge.id !== 'string' || !challenge.id) throw new Error('Unable to create an authenticator challenge.')
  const data = await authRequest(`/factors/${factorId}/verify`, {
    challenge_id: challenge.id, code,
  }, session.access_token)
  if (!data.access_token || !data.refresh_token || data.user?.id !== session.user?.id) {
    throw new Error('Authenticator confirmation was incomplete. Sign in again.')
  }
  const upgraded = normalizeSession(data)
  try {
    const verification = await verifyClinicAdmin(upgraded.access_token)
    if (verification.user.id !== upgraded.user.id) throw new Error('The clinic account could not be confirmed. Sign in again.')
    upgraded.admin = verification.user
  } catch (error) {
    error.mfaSession = upgraded
    throw error
  }
  return upgraded
}

export async function cancelClinicMfa(session) {
  try {
    if (session?.access_token) await authRequest('/logout?scope=local', null, session.access_token)
  } finally {
    clearAdminSession()
  }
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
