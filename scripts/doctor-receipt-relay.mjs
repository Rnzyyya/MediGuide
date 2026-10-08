// Loopback-only, explicitly armed verification. Never deploy this tool.
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { LIVE_API, TEST_APPOINTMENT } from './reply-loss-relay.mjs'

export const DOCTOR_REPLY = 'Synthetic doctor receipt isolation test only.'
export const DOCTOR_EMAILS = Object.freeze({
  sender: 'assigned-doctor@example.invalid', other: 'other-doctor@example.invalid',
})
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const conversation = `/api/clinic-messages?appointment_id=${TEST_APPOINTMENT}`
const assets = new Map([
  ['/', ['doctor-receipt-tool.html', 'text/html']],
  ['/tool.js', ['doctor-receipt-tool.js', 'text/javascript']],
  ['/tool.css', ['reply-loss-tool.css', 'text/css']],
])

async function readBody(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > 4096) throw new Error('Body limit')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export function createDoctorReceiptRelay({ armed = false, request = fetch, now = Date.now, emails = DOCTOR_EMAILS } = {}) {
  if (typeof armed !== 'boolean') throw new TypeError('Arming must be explicit')
  if (!emails || Object.keys(emails).sort().join(',') !== 'other,sender'
    || Object.values(emails).some((email) => typeof email !== 'string'
      || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    || emails.sender === emails.other) throw new TypeError('Two distinct doctor emails required')
  const doctorEmails = Object.freeze({ ...emails })
  const actors = {}
  const attempts = { sender: 0, other: 0 }
  let loggingIn = false
  let writeConsumed = false
  let verifying = false
  let verificationReads = 0
  let key = null
  let messageId = null
  let beforeIds = null
  let replyDispatches = 0
  const expiresAt = now() + 15 * 60_000
  const clear = () => { delete actors.sender; delete actors.other; key = null }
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
      clear()
      return json(410, { error: 'Session expired. Do not resend.' })
    }
    if (incoming.headers.host !== new URL(origin).host
      || (incoming.headers.origin && incoming.headers.origin !== origin)
      || (incoming.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(incoming.headers['sec-fetch-site']))) {
      return json(403, { error: 'Local verification origin required' })
    }
    const path = incoming.url
    if (incoming.method === 'GET' && assets.has(path)) {
      const [file, mime] = assets.get(path)
      const content = await readFile(new URL(file, import.meta.url)).catch(() => null)
      if (!content) return json(503, { error: 'Tool unavailable' })
      outgoing.writeHead(200, { 'Content-Type': `${mime}; charset=utf-8` })
      return outgoing.end(content)
    }
    if (incoming.method !== 'POST' || !['/login', '/send', '/verify'].includes(path)) {
      return json(403, { error: 'Outside the approved test' })
    }
    if (!armed) return json(403, { error: 'Live verification is not armed' })
    if (incoming.headers.origin !== origin
      || !/^application\/json(?:;|$)/i.test(incoming.headers['content-type'] || '')) {
      return json(403, { error: 'Same-origin JSON required' })
    }
    const upstream = async (endpoint, { actor, body, key: requestKey } = {}) => {
      const response = await request(`${LIVE_API}${endpoint}`, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json',
          ...(actor ? { Authorization: actor.bearer } : {}),
          ...(requestKey ? { 'Idempotency-Key': requestKey } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
        credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(25_000),
      })
      return { status: response.status, noStore: response.headers.get('cache-control') === 'no-store',
        data: await response.json() }
    }
    const currentDoctor = async (actor, email) => {
      const session = await upstream('/api/admin/session', { actor })
      const user = session.data.user
      return session.status === 200 && session.noStore && session.data.authenticated === true
        && user?.role === 'doctor' && UUID.test(user.id) && user.email === email
        && (!actor.id || actor.id === user.id) ? user.id : null
    }
    const validConversation = (result) => result.status === 200 && result.noStore
      && Array.isArray(result.data.messages) && result.data.messages.every((item) =>
        UUID.test(item.id) && item.appointment_id === TEST_APPOINTMENT)
    let ownsLogin = false
    let ownsVerification = false
    try {
      const body = await readBody(incoming)
      if (path === '/login') {
        const slot = body?.slot
        if (!Object.hasOwn(doctorEmails, slot) || Object.keys(body).sort().join(',') !== 'password,slot'
          || typeof body.password !== 'string' || !body.password) return json(400, { error: 'Doctor password required' })
        if (writeConsumed || actors[slot] || loggingIn || attempts[slot] >= 3) {
          return json(409, { error: 'Login unavailable. Do not restart to resend.' })
        }
        attempts[slot]++
        loggingIn = true
        ownsLogin = true
        const login = await upstream('/api/admin/login', { body: { email: doctorEmails[slot], password: body.password } })
        if (login.status !== 200 || typeof login.data.access_token !== 'string') {
          return json(login.status >= 400 ? login.status : 503, { error: 'Sign-in not confirmed' })
        }
        const actor = { bearer: `Bearer ${login.data.access_token}` }
        actor.id = await currentDoctor(actor, doctorEmails[slot])
        if (!actor.id || Object.values(actors).some((other) => other.id === actor.id)) {
          return json(403, { error: 'Distinct active doctor accounts required. No reply sent.' })
        }
        actors[slot] = actor
        return json(200, { signed_in: slot, ready: Boolean(actors.sender && actors.other) })
      }
      if (!body || Object.keys(body).length !== 0) return json(400, { error: 'No custom payload allowed' })
      if (!actors.sender || !actors.other) return json(401, { error: 'Sign in with both doctors first' })
      if (path === '/send') {
        if (writeConsumed) return json(409, { error: 'Write budget used. Do not resend.' })
        // Consume before any preflight or dispatch, including timeout/disconnect.
        writeConsumed = true
        if (!await currentDoctor(actors.sender, doctorEmails.sender)
          || !await currentDoctor(actors.other, doctorEmails.other)) {
          return json(403, { error: 'Doctor access changed. No reply sent; do not resend.' })
        }
        const health = await upstream('/api/health')
        if (health.status !== 200 || health.data.clinic_reply_retry_enabled !== true
          || health.data.clinic_reply_atomic !== true) return json(409, { error: 'Recovery unavailable. No reply sent.' })
        const before = await upstream(conversation, { actor: actors.sender })
        const denied = await upstream(conversation, { actor: actors.other })
        if (!validConversation(before) || denied.status !== 404 || !denied.noStore
          || JSON.stringify(denied.data) !== JSON.stringify({ error: 'Appointment not found' })
          || before.data.messages.some((item) => item.message === DOCTOR_REPLY)) {
          return json(409, { error: 'Target/access unavailable or test reply exists. Do not resend.' })
        }
        beforeIds = before.data.messages.map((item) => item.id)
        if (now() >= expiresAt) {
          clear()
          return json(410, { error: 'Session expired during preflight. No reply sent.' })
        }
        key = `v1.${Math.floor(now() / 1000)}.${randomUUID()}`
        replyDispatches++
        const saved = await upstream('/api/clinic-messages', { actor: actors.sender, key,
          body: { appointment_id: TEST_APPOINTMENT, sender: 'clinic', message: DOCTOR_REPLY } })
        const message = saved.data.message
        if (saved.status !== 201 || !saved.noStore || saved.data.retry_protected !== true
          || saved.data.replayed !== false || !UUID.test(message?.id)
          || message.appointment_id !== TEST_APPOINTMENT || message.sender !== 'clinic' || message.message !== DOCTOR_REPLY) {
          return json(503, { error: 'Reply unconfirmed. Read-only check only; do not resend.' })
        }
        messageId = message.id
        return json(200, { sent_once: true, read_only_check_available: true })
      }
      if (!key || !replyDispatches || verifying || verificationReads >= 2) {
        return json(409, { error: 'Read-only check unavailable. Do not resend.' })
      }
      verifying = true
      ownsVerification = true
      verificationReads++
      const own = await upstream('/api/clinic-messages/receipt', { actor: actors.sender, key })
      const other = await upstream('/api/clinic-messages/receipt', { actor: actors.other, key })
      const after = await upstream(conversation, { actor: actors.sender })
      const receipt = own.data.reply_receipt
      const senderSaved = own.status === 200 && own.noStore && receipt?.status === 'saved'
        && receipt.appointment_id === TEST_APPOINTMENT && UUID.test(receipt.message_id)
        && Boolean(messageId) && receipt.message_id === messageId
      const otherHidden = other.status === 200 && other.noStore
        && JSON.stringify(other.data) === JSON.stringify({ reply_receipt: { status: 'not_confirmed' } })
      const oneAdditional = validConversation(after) && Array.isArray(beforeIds)
        && after.data.messages.length === beforeIds.length + 1
        && beforeIds.every((id) => after.data.messages.some((item) => item.id === id))
        && after.data.messages.filter((item) => item.message === DOCTOR_REPLY && item.sender === 'clinic').length === 1
        && after.data.messages.some((item) => item.id === messageId && item.message === DOCTOR_REPLY)
      return json(200, { passed: senderSaved && otherHidden && oneAdditional && replyDispatches === 1,
        sender_receipt_saved: senderSaved, other_doctor_receipt_hidden: otherHidden,
        exactly_one_additional_reply: oneAdditional, reply_dispatches: replyDispatches,
        no_store: own.noStore && other.noStore && after.noStore })
    } catch {
      return json(503, { error: 'Verification unconfirmed. Do not resend.' })
    } finally {
      if (ownsLogin) loggingIn = false
      if (ownsVerification) verifying = false
    }
  })
  server.on('close', clear)
  server.requestTimeout = 30_000
  server.headersTimeout = 10_000
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length === 1 && args[0] !== '--allow-one-doctor-reply')) throw new Error('Unsupported arguments')
  const armed = args.length === 1
  const server = createDoctorReceiptRelay({ armed, ...(armed ? { emails: {
    sender: process.env.DOCTOR_RECEIPT_SENDER_EMAIL, other: process.env.DOCTOR_RECEIPT_OTHER_EMAIL,
  } } : {}) })
  server.listen(5189, '127.0.0.1', () => console.log('Doctor receipt verification: http://127.0.0.1:5189 (15-minute session)'))
  setTimeout(() => { server.closeAllConnections(); server.close() }, 15 * 60_000)
}
