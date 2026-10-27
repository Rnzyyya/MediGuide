// Loopback-only fake Auth/API for UI tests. Fixed synthetic inputs, no real OTP verification.
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'

export function createMfaFixture() {
  const sessions = new Map()
  const user = { id: 'synthetic-mfa-staff', email: 'mfa.demo@example.invalid' }
  let factor = null
  let challenge = null
  const counts = { signins: 0, setups: 0, verifies: 0, protectedReads: 0 }
  const tokenFor = aal => { const token = `fixture-${randomUUID()}`; sessions.set(token, aal); return token }
  const sessionData = aal => ({ access_token: tokenFor(aal), refresh_token: `fixture-refresh-${randomUUID()}`,
    expires_in: 3600, user: { ...user, factors: factor ? [factor] : [] } })
  return http.createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    const origin = request.headers.origin
    if (origin && !/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(origin)) return response.writeHead(403).end('{}')
    if (!['127.0.0.1', 'localhost'].includes((request.headers.host || '').split(':')[0])) return response.writeHead(403).end('{}')
    response.setHeader('Access-Control-Allow-Origin', origin || 'http://127.0.0.1:5234')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, apikey')
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
    if (request.method === 'OPTIONS') return response.writeHead(204).end()
    const url = new URL(request.url, 'http://127.0.0.1')
    const send = (value, status = 200) => response.writeHead(status).end(JSON.stringify(value))
    const aal = sessions.get((request.headers.authorization || '').replace(/^Bearer /, ''))
    const body = []
    let size = 0
    request.on('data', chunk => {
      size += chunk.length
      if (size > 2048) { response.writeHead(413).end('{}'); request.destroy(); return }
      body.push(chunk)
    })
    request.on('end', () => {
      let data = {}
      try { if (size) data = JSON.parse(Buffer.concat(body).toString('utf8')) } catch { return send({ error: 'Invalid synthetic body' }, 400) }
      if (request.method === 'GET' && url.pathname === '/_fixture/status') return send({ synthetic_only: true, ...counts, enrolled: factor?.status === 'verified' })
      if (request.method === 'POST' && url.pathname === '/api/admin/login') {
        if (data.email !== user.email || data.password !== 'synthetic-mfa-fixture-only') return send({ error: 'Use the documented synthetic account only' }, 401)
        counts.signins++
        return send(sessionData('aal1'))
      }
      if (url.pathname === '/api/admin/session') {
        if (!aal) return send({ error: 'Synthetic authentication required' }, 401)
        if (aal !== 'aal2' || factor?.status !== 'verified') return send({ error: 'Synthetic MFA required', code: 'staff_mfa_required', enrollment_required: factor?.status !== 'verified' }, 403)
        return send({ authenticated: true, user: { ...user, role: 'super_admin', name: 'Synthetic MFA Staff', mfa_verified: true } })
      }
      if (url.pathname.startsWith('/auth/v1/')) {
        if (!aal) return send({ message: 'Synthetic session expired' }, 401)
        if (request.method === 'GET' && url.pathname === '/auth/v1/user') return send({ ...user, factors: factor ? [factor] : [] })
        if (request.method === 'POST' && url.pathname === '/auth/v1/logout') {
          sessions.delete((request.headers.authorization || '').replace(/^Bearer /, ''))
          return send({})
        }
        if (request.method === 'POST' && url.pathname === '/auth/v1/factors') {
          if (factor?.status === 'verified') return send({ message: 'Active synthetic factor exists' }, 400)
          factor = { id: randomUUID(), status: 'unverified', factor_type: 'totp', friendly_name: 'OrthoGuide synthetic setup' }
          counts.setups++
          const image = '<svg xmlns="http://www.w3.org/2000/svg" width="208" height="208"><rect width="208" height="208" fill="white"/><rect x="8" y="8" width="192" height="192" fill="none" stroke="black" stroke-width="4"/><text x="104" y="95" text-anchor="middle" font-family="sans-serif" font-size="18">SYNTHETIC</text><text x="104" y="120" text-anchor="middle" font-family="sans-serif" font-size="12">Not a real QR code</text></svg>'
          return send({ id: factor.id, type: 'totp', totp: { secret: 'JBSWY3DPEHPK3PXP', qr_code: image } })
        }
        if (factor && request.method === 'DELETE' && url.pathname === `/auth/v1/factors/${factor.id}`) {
          if (factor.status !== 'unverified') return send({ message: 'Cannot remove an active synthetic factor' }, 403)
          factor = null
          return send({})
        }
        if (factor && request.method === 'POST' && url.pathname === `/auth/v1/factors/${factor.id}/challenge`) {
          challenge = randomUUID()
          return send({ id: challenge, expires_at: Math.floor(Date.now() / 1000) + 300 })
        }
        if (factor && request.method === 'POST' && url.pathname === `/auth/v1/factors/${factor.id}/verify`) {
          counts.verifies++
          if (data.code !== '123456' || data.challenge_id !== challenge || !challenge) return send({ message: 'Synthetic code rejected. Use 123456 only in this local fixture.' }, 400)
          challenge = null
          factor.status = 'verified'
          return send(sessionData('aal2'))
        }
        return send({ message: 'Synthetic Auth route unavailable' }, 405)
      }
      if (url.pathname.startsWith('/api/')) {
        if (aal !== 'aal2' || factor?.status !== 'verified') return send({ error: 'Synthetic MFA required', code: 'staff_mfa_required' }, 403)
        if (request.method !== 'GET') return send({ error: 'No clinic changes in this fixture' }, 405)
        counts.protectedReads++
        const name = url.pathname.split('/')[2]
        return send({ [name.replaceAll('-', '_')]: [], total: 0, page: 1, has_more: false,
          appointments: [], messages: [], documents: [], schedules: [], doctors: [],
          pagination: { page: 1, pages: 1, total: 0 } })
      }
      return send({ error: 'Synthetic route unavailable' }, 404)
    })
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] !== '--synthetic-only' || process.argv[3] !== '--port' || !/^\d{4,5}$/.test(process.argv[4] || '') || process.argv.length !== 5) {
    throw new Error('Usage: node scripts/mfa-ui-fixture.mjs --synthetic-only --port 5214')
  }
  const port = Number(process.argv[4])
  if (port < 1024 || port > 65535) throw new Error('Invalid fixture port')
  createMfaFixture().listen(port, '127.0.0.1', () => console.log(`Synthetic MFA fixture on http://127.0.0.1:${port}; never use real credentials or codes.`))
}
