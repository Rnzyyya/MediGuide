// Explicitly armed, loopback-only verification. Never deploy this tool.
import http from 'node:http'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

export const LIVE_API = 'https://orthoguide-api.onrender.com'
export const TEST_APPOINTMENT = '21c135fe-0adc-4ba8-be77-a3e28a2027e3'
export const TEST_REPLY = 'Synthetic lost-confirmation test only.'
const KEY = /^v1\.[1-9]\d{9}\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const digest = (value) => createHash('sha256').update(value).digest('hex')
const assets = new Map([
  ['/', ['reply-loss-tool.html', 'text/html']],
  ['/tool.js', ['reply-loss-tool.js', 'text/javascript']],
  ['/tool.css', ['reply-loss-tool.css', 'text/css']],
  ...['clinicRequest', 'clinicReplyRecovery', 'staffWriteRecovery'].map((name) =>
    [`/services/${name}.js`, [`../src/services/${name}.js`, 'text/javascript']]),
])

async function readBody(request) {
  let size = 0
  const chunks = []
  for await (const chunk of request) {
    size += chunk.length
    if (size > 4096) throw new Error('Body limit')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export function createReplyLossRelay({ armed = false, request = fetch, now = Date.now } = {}) {
  if (typeof armed !== 'boolean') throw new TypeError('Arming must be explicit')
  let tokenHash = null
  let keyHash = null
  let messageId = null
  let loginAttempts = 0
  let loggingIn = false
  let healthReads = 0
  let receiptReads = 0
  let conversationReads = 0
  let writes = 0
  let replyDispatches = 0
  const expiresAt = now() + 15 * 60_000
  const server = http.createServer(async (incoming, outgoing) => {
    const origin = `http://127.0.0.1:${server.address().port}`
    const json = (status, data) => {
      if (outgoing.destroyed) return
      outgoing.writeHead(status, { 'Content-Type': 'application/json' })
      outgoing.end(JSON.stringify(data))
    }
    outgoing.setHeader('Cache-Control', 'no-store')
    outgoing.setHeader('X-Content-Type-Options', 'nosniff')
    outgoing.setHeader('Referrer-Policy', 'no-referrer')
    outgoing.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'")
    if (now() >= expiresAt) {
      tokenHash = null
      return json(410, { error: 'Verification session expired. Do not resend a reply.' })
    }
    if (incoming.headers.host !== new URL(origin).host
      || (incoming.headers.origin && incoming.headers.origin !== origin)
      || (incoming.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(incoming.headers['sec-fetch-site']))) {
      return json(403, { error: 'Local verification origin required' })
    }
    const path = incoming.url
    const method = incoming.method
    if (method === 'GET' && assets.has(path)) {
      const [file, mime] = assets.get(path)
      const content = await readFile(new URL(file, import.meta.url)).catch(() => null)
      if (!content) return json(503, { error: 'Local tool unavailable' })
      outgoing.writeHead(200, { 'Content-Type': `${mime}; charset=utf-8` })
      return outgoing.end(content)
    }
    // Exact paths only: no arbitrary URL, query forwarding, cookies or proxy headers.
    const conversationPath = `/api/clinic-messages?appointment_id=${TEST_APPOINTMENT}`
    const allowed = (method === 'GET' && ['/api/health', '/api/clinic-messages/receipt', '/verification', conversationPath].includes(path))
      || (method === 'POST' && ['/api/admin/login', '/api/clinic-messages'].includes(path))
    if (!allowed) return json(403, { error: 'Outside the approved synthetic test' })
    if (!armed) return json(403, { error: 'Live verification is not armed' })
    if (method === 'POST' && (incoming.headers.origin !== origin
      || !/^application\/json(?:;|$)/i.test(incoming.headers['content-type'] || ''))) {
      return json(403, { error: 'Same-origin JSON required' })
    }
    const auth = incoming.headers.authorization || ''
    const key = incoming.headers['idempotency-key'] || ''
    const authenticated = tokenHash && digest(auth) === tokenHash
    const upstream = async (endpoint, { body, headers = {}, method: verb = 'GET' } = {}) => {
      const response = await request(`${LIVE_API}${endpoint}`, {
        method: verb, headers: { 'Content-Type': 'application/json', ...headers },
        ...(body ? { body: JSON.stringify(body) } : {}),
        credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(25_000),
      })
      return { status: response.status, data: await response.json() }
    }
    let ownsLogin = false
    try {
      if (path === '/api/health') {
        if (++healthReads > 5) return json(429, { error: 'Health read budget exhausted' })
        const result = await upstream(path)
        return json(result.status, {
          clinic_reply_retry_enabled: result.status === 200 && result.data.clinic_reply_retry_enabled === true
            && result.data.clinic_reply_atomic === true,
        })
      }
      if (path === '/api/admin/login') {
        if (writes || tokenHash || loggingIn || loginAttempts >= 3) return json(409, { error: 'Login budget exhausted. Do not restart to resend.' })
        loggingIn = true
        ownsLogin = true
        loginAttempts++
        const data = await readBody(incoming)
        if (!data || typeof data.email !== 'string' || typeof data.password !== 'string'
          || Object.keys(data).sort().join(',') !== 'email,password' || !data.email || !data.password) {
          return json(400, { error: 'Email and password required' })
        }
        const login = await upstream(path, { method: 'POST', body: data })
        if (login.status !== 200 || typeof login.data.access_token !== 'string') {
          return json(login.status >= 400 ? login.status : 503, { error: 'Sign-in was not confirmed' })
        }
        const bearer = `Bearer ${login.data.access_token}`
        const session = await upstream('/api/admin/session', { headers: { Authorization: bearer } })
        if (session.status !== 200 || session.data.authenticated !== true
          || session.data.user?.role !== 'super_admin' || !UUID.test(session.data.user?.id)) {
          return json(403, { error: 'Existing super-admin access required. No reply sent.' })
        }
        tokenHash = digest(bearer)
        return json(200, { access_token: login.data.access_token, actor_id: session.data.user.id })
      }
      if (!authenticated) return json(401, { error: 'Sign in through this tool first' })
      if (path === '/verification') return json(200, {
        replyDispatches, savedConfirmationWithheld: Boolean(messageId), receiptReads,
      })
      const headers = { Authorization: auth }
      if (path === conversationPath) {
        if (++conversationReads > 5) return json(429, { error: 'Read budget exhausted' })
        const result = await upstream(path, { headers })
        if (result.status !== 200 || !Array.isArray(result.data.messages)
          || result.data.messages.some((item) => item.appointment_id !== TEST_APPOINTMENT)) {
          return json(503, { error: 'Synthetic conversation could not be verified' })
        }
        return json(200, { messages: result.data.messages.map(({ id, message, sender }) => ({
          id, sender, is_test_reply: message === TEST_REPLY,
        })) })
      }
      if (path === '/api/clinic-messages/receipt') {
        if (!keyHash || digest(key) !== keyHash) return json(403, { error: 'Only this test receipt is allowed' })
        if (++receiptReads > 5) return json(429, { error: 'Receipt read budget exhausted' })
        const result = await upstream(path, { headers: { ...headers, 'Idempotency-Key': key } })
        const receipt = result.data.reply_receipt
        if (result.status === 200 && receipt?.status === 'saved'
          && receipt.appointment_id === TEST_APPOINTMENT && UUID.test(receipt.message_id)
          && (!messageId || receipt.message_id === messageId)) {
          return json(200, { reply_receipt: { status: 'saved', appointment_id: TEST_APPOINTMENT, message_id: receipt.message_id } })
        }
        return json(result.status >= 400 ? result.status : 200,
          result.status >= 400 ? { error: 'Receipt could not be confirmed' } : { reply_receipt: { status: 'not_confirmed' } })
      }
      const body = await readBody(incoming)
      if (writes || !KEY.test(key) || body?.appointment_id !== TEST_APPOINTMENT
        || body.sender !== 'clinic' || body.message !== TEST_REPLY
        || Object.keys(body).sort().join(',') !== 'appointment_id,message,sender') {
        return json(403, { error: 'Only one exact synthetic reply is allowed. Do not resend.' })
      }
      // Consume before dispatch, including timeout/disconnect: never restore the write budget.
      writes++
      keyHash = digest(key)
      const before = await upstream(conversationPath, { headers })
      if (before.status !== 200 || !Array.isArray(before.data.messages)
        || before.data.messages.some((item) => item.appointment_id !== TEST_APPOINTMENT || item.message === TEST_REPLY)) {
        return json(409, { error: 'Synthetic target unavailable or reply already exists. Do not resend.' })
      }
      replyDispatches++
      const result = await upstream(path, { method: 'POST', body, headers: { ...headers, 'Idempotency-Key': key } })
      if (result.status === 201 && result.data.retry_protected === true && result.data.replayed === false
        && result.data.message?.appointment_id === TEST_APPOINTMENT && result.data.message.sender === 'clinic'
        && result.data.message.message === TEST_REPLY && UUID.test(result.data.message.id)) {
        messageId = result.data.message.id
      }
      // Discard confirmation; only an explicit receipt lookup can unlock the shared controller.
      return json(503, { error: 'Test confirmation deliberately withheld. Check reply; do not resend.' })
    } catch {
      // Never expose upstream errors, credentials, response bodies or request keys.
      return json(503, { error: 'Verification request unconfirmed. Do not resend.' })
    } finally {
      if (ownsLogin) loggingIn = false
    }
  })
  server.requestTimeout = 30_000
  server.headersTimeout = 10_000
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length === 1 && args[0] !== '--allow-one-synthetic-reply')) {
    throw new Error('Only --allow-one-synthetic-reply is supported')
  }
  const armed = args.length === 1
  const server = createReplyLossRelay({ armed })
  server.listen(5188, '127.0.0.1', () => {
    console.log(`Local verification tool: http://127.0.0.1:5188 (live forwarding ${armed ? 'armed for ONE synthetic reply' : 'disabled'})`)
  })
  setTimeout(() => { server.closeAllConnections(); server.close() }, 15 * 60_000)
}
