import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { afterEach } from 'node:test'
import config from '../src/config.js'
import { cancelClinicMfa, enrollClinicMfa, getClinicMfaFactors, signInClinicAdmin, verifyClinicMfa } from '../src/services/adminAuth.js'
import { clearAdminSession, getAdminSession } from '../src/services/adminSessionStore.js'
import { createMfaFixture } from './mfa-ui-fixture.mjs'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

const originalFetch = globalThis.fetch
const originalConfig = { ...config }
const user = { id: 'synthetic-staff', email: 'mfa.demo@example.invalid' }
const session = () => ({ access_token: 'synthetic-aal1', refresh_token: 'synthetic-refresh1', expires_at: Date.now() + 3600000, user })
const factor = { id: 'synthetic-factor', factor_type: 'totp', status: 'verified', friendly_name: 'OrthoGuide device' }
const secret = 'JBSWY3DPEHPK3PXP'
const uri = `otpauth://totp/OrthoGuide%3Amfa.demo%40example.invalid?secret=${secret}&issuer=OrthoGuide&algorithm=SHA1&digits=6&period=30`
function decodeQr(image) {
  assert.match(image, /^data:image\/png;base64,/)
  const png = PNG.sync.read(Buffer.from(image.split(',')[1], 'base64'))
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)
  assert.ok(decoded, 'An independent decoder must read the generated image')
  return decoded.data
}
const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json', ...headers } })
function mockFetch(handler) {
  config.API_URL = 'https://api.example.invalid'
  config.SUPABASE_URL = 'https://auth.example.invalid'
  config.SUPABASE_PUBLISHABLE_KEY = 'synthetic-public-key'
  globalThis.fetch = async (url, options) => handler(String(url), options)
}
afterEach(() => { globalThis.fetch = originalFetch; Object.assign(config, originalConfig); clearAdminSession() })

test('password-only sign in returns an ephemeral MFA session without saving clinic access', async () => {
  mockFetch(url => url.endsWith('/api/admin/login')
    ? json({ ...session(), expires_in: 3600 })
    : json({ code: 'staff_mfa_required', error: 'MFA required', enrollment_required: true }, 403))
  const result = await signInClinicAdmin('mfa.demo@example.invalid', 'synthetic-only')
  assert.equal(result.mfaRequired, true)
  assert.equal(result.session.access_token, 'synthetic-aal1')
  assert.equal(getAdminSession(), null)
})

test('an older backend without MFA proof cannot accidentally admit the new client', async () => {
  mockFetch(url => url.endsWith('/api/admin/login')
    ? json({ ...session(), expires_in: 3600 }) : json({ user: { id: user.id, role: 'super_admin' } }))
  const result = await signInClinicAdmin('mfa.demo@example.invalid', 'synthetic-only')
  assert.equal(result.mfaRequired, true)
  assert.equal(getAdminSession(), null)
})

test('factor listing uses provider-verified identity and returns only TOTP metadata', async () => {
  mockFetch(() => json({ ...user, factors: [factor, { ...factor, id: 'phone', factor_type: 'phone' }] }))
  assert.deepEqual(await getClinicMfaFactors(session()), [{ id: factor.id, friendly_name: factor.friendly_name, status: 'verified' }])
})

test('a mismatched account or malformed factor list fails closed', async () => {
  for (const data of [{ id: 'other', factors: [] }, { ...user, factors: {} }]) {
    mockFetch(() => json(data))
    await assert.rejects(getClinicMfaFactors(session()), /Unable to confirm/)
  }
})

test('setup replaces only unfinished OrthoGuide factors and generates a readable QR locally', async () => {
  const calls = []
  mockFetch((url, options) => {
    calls.push([url, options])
    if (url.endsWith('/user')) return json({ ...user, factors: [
      { ...factor, status: 'unverified' },
      { ...factor, id: 'other-app', status: 'unverified', friendly_name: 'Other app' },
    ] })
    if (options.method === 'DELETE') return json({})
    return json({ id: factor.id, type: 'totp', totp: { secret: 'JBSWY3DPEHPK3PXP', qr_code: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' } })
  })
  const enrollment = await enrollClinicMfa(session())
  assert.equal(enrollment.secret, 'JBSWY3DPEHPK3PXP')
  assert.equal(new URL(decodeQr(enrollment.qr)).searchParams.get('secret'), secret)
  assert.equal(calls.filter(([, o]) => o.method === 'DELETE').length, 1)
  assert.ok(calls.some(([url, o]) => url.endsWith(`/factors/${factor.id}`) && o.method === 'DELETE'))
  assert.ok(!calls.some(([url, o]) => url.endsWith('/factors/other-app') && o.method === 'DELETE'))
  const request = JSON.parse(calls.at(-1)[1].body)
  assert.equal(request.factor_type, 'totp')
  assert.equal(request.issuer, 'OrthoGuide')
  assert.equal(getAdminSession(), null)
})

test('setup never removes an active authenticator', async () => {
  const methods = []
  mockFetch((url, options) => { methods.push(options.method); return json({ ...user, factors: [factor] }) })
  await assert.rejects(enrollClinicMfa(session()), /already active/)
  assert.deepEqual(methods, ['GET'])
})

test('setup QR decodes to the exact provider URI regardless of provider SVG format or size', async () => {
  for (const qr of ['<?xml version="1.0"?>\n<!-- Generated by SVGo -->\n<svg></svg>', 'data:image/svg+xml;utf-8,<svg></svg>', 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', 'x'.repeat(200000), undefined]) {
    mockFetch(url => url.endsWith('/user') ? json({ ...user, factors: [] })
      : json({ id: factor.id, type: 'totp', totp: { secret, uri, qr_code: qr } }))
    const setup = await enrollClinicMfa(session())
    assert.equal(decodeQr(setup.qr), uri)
    assert.equal(getAdminSession(), null)
  }
})

test('setup ignores external or HTML provider QR payloads without fetching them', async () => {
  for (const qr of ['https://example.invalid/secret', 'data:text/html,<svg></svg>', '<html><svg></svg></html>']) {
    const calls = []
    mockFetch(url => { calls.push(url); return url.endsWith('/user') ? json({ ...user, factors: [] })
      : json({ id: factor.id, type: 'totp', totp: { secret, uri, qr_code: qr } }) })
    assert.equal(decodeQr((await enrollClinicMfa(session())).qr), uri)
    assert.equal(calls.length, 2)
    assert.ok(calls.every(url => url.startsWith('https://auth.example.invalid/auth/v1/')))
  }
})

test('setup rejects mismatched, duplicate, unsupported or external OTP URIs without exposing them', async () => {
  for (const invalid of ['https://example.invalid/secret', uri.replace('totp/', 'hotp/'), uri.replace(secret, 'ABCDEFGHIJKLMNOP'), `${uri}&secret=${secret}`, uri.replace('digits=6', 'digits=8'), uri.replace('period=30', 'period=60'), uri.replace('SHA1', 'SHA256'), `${uri}#fragment`, `${uri}&unknown=field`, 'x'.repeat(2049), {}, 123]) {
    mockFetch(url => url.endsWith('/user') ? json({ ...user, factors: [] })
      : json({ id: factor.id, type: 'totp', totp: { secret, uri: invalid } }))
    const setup = await enrollClinicMfa(session())
    assert.equal(setup.qr, '')
    assert.equal(setup.secret, secret, 'Manual enrollment remains available')
  }
})

test('missing provider URI uses encoded account identity and standard Supabase TOTP defaults', async () => {
  const account = { ...user, email: 'test+qr&issuer=Other@example.invalid' }
  mockFetch(url => url.endsWith('/user') ? json({ ...account, factors: [] })
    : json({ id: factor.id, type: 'totp', totp: { secret } }))
  const payload = new URL(decodeQr((await enrollClinicMfa({ ...session(), user: account })).qr))
  assert.equal(decodeURIComponent(payload.pathname.slice(1)), `OrthoGuide:${account.email}`)
  assert.deepEqual(Object.fromEntries(payload.searchParams), { secret, issuer: 'OrthoGuide', algorithm: 'SHA1', digits: '6', period: '30' })
})

test('malformed or excessive enrollment keys fail with a generic message and no workspace session', async () => {
  for (const invalid of ['', 'SHORT', 'not-a-base32-key', 'A'.repeat(129), `${secret}${'='.repeat(7)}`, 123]) {
    mockFetch(url => url.endsWith('/user') ? json({ ...user, factors: [] })
      : json({ id: factor.id, type: 'totp', totp: { secret: invalid, uri } }))
    await assert.rejects(enrollClinicMfa(session()), error => error.message === 'Authenticator setup could not be read. Sign in again to restart setup.')
    assert.equal(getAdminSession(), null)
  }
})

test('missing or failed QR images have a manual setup explanation instead of disappearing silently', () => {
  const page = readFileSync(new URL('../src/pages/ClinicMfa.jsx', import.meta.url), 'utf8')
  assert.match(page, /onError=\{\(\) => setQrFailed\(true\)\}/)
  assert.match(page, /The QR code could not be displayed/)
  assert.match(page, /setQrFailed\(false\)/)
})

test('verification performs challenge then verify then protected backend session check', async () => {
  const calls = []
  mockFetch((url, options) => {
    calls.push([url, options])
    if (url.endsWith('/challenge')) return json({ id: 'synthetic-challenge' })
    if (url.endsWith('/verify')) return json({ access_token: 'synthetic-aal2', refresh_token: 'synthetic-refresh2', expires_in: 3600, user })
    return json({ user: { id: user.id, role: 'doctor', mfa_verified: true } })
  })
  const result = await verifyClinicMfa(session(), factor.id, '123456')
  assert.equal(result.access_token, 'synthetic-aal2')
  assert.equal(result.refresh_token, 'synthetic-refresh2')
  assert.equal(result.admin.mfa_verified, true)
  assert.equal(getAdminSession(), null, 'The still-mounted UI must accept the verified session explicitly')
  assert.equal(calls.length, 3)
  assert.deepEqual(JSON.parse(calls[1][1].body), { challenge_id: 'synthetic-challenge', code: '123456' })
  assert.equal(calls[2][1].headers.Authorization, 'Bearer synthetic-aal2')
  for (const [, options] of calls) {
    assert.equal(options.credentials, 'omit')
    assert.equal(options.redirect, 'error')
    assert.equal(options.cache, 'no-store')
    assert.ok(options.signal)
  }
})

test('invalid codes, invalid factor paths and expired sessions make no HTTP calls', async () => {
  mockFetch(() => { throw new Error('HTTP must not be called') })
  for (const code of ['12345', '1234567', '123 456', 'abcdef', 123456]) {
    await assert.rejects(verifyClinicMfa(session(), factor.id, code), /six-digit/)
  }
  await assert.rejects(verifyClinicMfa(session(), '../factor', '123456'), /Invalid authenticator/)
  await assert.rejects(verifyClinicMfa({ ...session(), expires_at: 0 }, factor.id, '123456'), /expired/)
})

test('wrong codes and provider throttling do not save sessions or automatically retry', async () => {
  for (const status of [400, 429]) {
    let calls = 0
    mockFetch(url => {
      calls++
      return url.endsWith('/challenge') ? json({ id: 'synthetic-challenge' })
        : json({ message: 'Synthetic verification rejected' }, status, { 'Retry-After': '30' })
    })
    await assert.rejects(verifyClinicMfa(session(), factor.id, '000000'), error => error.status === status)
    assert.equal(calls, 2)
    assert.equal(getAdminSession(), null)
  }
})

test('a lost backend confirmation retains rotated tokens only in the temporary MFA error', async () => {
  mockFetch(url => url.endsWith('/challenge') ? json({ id: 'synthetic-challenge' })
    : url.endsWith('/verify') ? json({ access_token: 'synthetic-aal2', refresh_token: 'synthetic-refresh2', expires_in: 3600, user })
      : json({ error: 'Synthetic backend unavailable' }, 503))
  await assert.rejects(verifyClinicMfa(session(), factor.id, '123456'), error => error.mfaSession?.refresh_token === 'synthetic-refresh2')
  assert.equal(getAdminSession(), null)
})

test('verification rejects switched or incomplete provider sessions', async () => {
  for (const result of [{ access_token: 'only-token' }, { access_token: 'other', refresh_token: 'other', user: { id: 'other' } }]) {
    mockFetch(url => url.endsWith('/challenge') ? json({ id: 'challenge' }) : json(result))
    await assert.rejects(verifyClinicMfa(session(), factor.id, '123456'), /incomplete/)
    assert.equal(getAdminSession(), null)
  }
})

test('cancelling signs out only the temporary local session without deleting factors', async () => {
  const calls = []
  mockFetch((url, options) => { calls.push([url, options]); return json({}) })
  await cancelClinicMfa(session())
  assert.equal(calls.length, 1)
  assert.ok(calls[0][0].endsWith('/logout?scope=local'))
  assert.equal(calls[0][1].method, 'POST')
  assert.equal(getAdminSession(), null)
})

test('MFA UI avoids HTML injection, persistence and secret logging and uses a bounded code input', () => {
  const page = readFileSync(new URL('../src/pages/ClinicMfa.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(page, /dangerouslySetInnerHTML|localStorage|sessionStorage|console\./)
  assert.match(page, /autoComplete="one-time-code"/)
  assert.match(page, /pattern="\[0-9\]\{6\}"/)
  assert.match(page, /mounted\.current/)
  assert.match(page, /Date\.now\(\) >= deadline\.current/)
})

test('a tall MFA setup remains top-reachable and keyboard-scrollable', () => {
  const page = readFileSync(new URL('../src/pages/ClinicAdmin.jsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/pages/appointments.css', import.meta.url), 'utf8')
  assert.match(page, /admin-auth-content admin-mfa-content" role="region" aria-label="Authenticator verification content" tabIndex=\{0\}/)
  assert.match(css, /\.admin-auth-content\.admin-mfa-content\s*\{\s*justify-content: flex-start;/)
  assert.match(css, /\.admin-mfa-panel\s*\{[^}]*flex-shrink: 0;[^}]*margin-block: auto;/)
})

test('synthetic fixture never accepts ordinary clinic credentials or permits first-factor record access', async () => {
  const server = createMfaFixture()
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    let result = await originalFetch(`${base}/api/admin/login`, { method: 'POST', body: JSON.stringify({ email: 'real@example.invalid', password: 'not-fixture-input' }) })
    assert.equal(result.status, 401)
    result = await originalFetch(`${base}/api/admin/login`, { method: 'POST', body: JSON.stringify({ email: user.email, password: 'synthetic-mfa-fixture-only' }) })
    const auth = await result.json()
    result = await originalFetch(`${base}/api/patients`, { headers: { Authorization: `Bearer ${auth.access_token}` } })
    assert.equal(result.status, 403)
    assert.equal((await result.json()).code, 'staff_mfa_required')
    assert.equal((await (await originalFetch(`${base}/_fixture/status`)).json()).protectedReads, 0)
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
})

test('synthetic fixture rejects non-local origins', async () => {
  const server = createMfaFixture()
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const response = await originalFetch(`http://127.0.0.1:${server.address().port}/_fixture/status`, { headers: { Origin: 'https://example.invalid' } })
    assert.equal(response.status, 403)
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
})

test('synthetic fixture completes enrollment, rejects a wrong code, and challenges an existing factor on later sign-in', async () => {
  const server = createMfaFixture()
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const call = async (path, token, data, method = data ? 'POST' : 'GET') => {
    const response = await originalFetch(base + path, { method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: data ? JSON.stringify(data) : undefined })
    return { status: response.status, data: await response.json() }
  }
  const signin = () => call('/api/admin/login', null, { email: user.email, password: 'synthetic-mfa-fixture-only' })
  try {
    const initial = await signin()
    const token = initial.data.access_token
    assert.equal((await call('/api/admin/session', token)).status, 403)
    const setup = await call('/auth/v1/factors', token, { factor_type: 'totp' })
    const id = setup.data.id
    assert.equal((await call('/api/admin/session', token)).status, 403)
    const challenge = await call(`/auth/v1/factors/${id}/challenge`, token, {})
    assert.equal((await call(`/auth/v1/factors/${id}/verify`, token, { code: '000000', challenge_id: challenge.data.id })).status, 400)
    assert.equal((await call('/api/admin/session', token)).status, 403)
    const verified = await call(`/auth/v1/factors/${id}/verify`, token, { code: '123456', challenge_id: challenge.data.id })
    assert.equal(verified.status, 200)
    assert.equal((await call('/api/admin/session', verified.data.access_token)).data.user.mfa_verified, true)
    const records = await call('/api/appointments', verified.data.access_token)
    assert.equal(records.status, 200)
    assert.deepEqual(records.data.appointments, [])
    assert.deepEqual(records.data.messages, [])
    assert.deepEqual(records.data.documents, [])
    const nextSignin = await signin()
    assert.equal((await call('/api/admin/session', nextSignin.data.access_token)).status, 403)
    assert.equal((await call('/auth/v1/user', nextSignin.data.access_token)).data.factors[0].status, 'verified')
    assert.equal((await call(`/auth/v1/factors/${id}`, nextSignin.data.access_token, undefined, 'DELETE')).status, 403)
    assert.equal((await call('/_fixture/status')).data.setups, 1)
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
})
