// Browser exercise only: this transport never calls the hosted API.
import { createReplyLossRelay, TEST_APPOINTMENT, TEST_REPLY } from './reply-loss-relay.mjs'
const actor = '10000000-0000-4000-8000-000000000001'
const messageId = '30000000-0000-4000-8000-000000000003'
const json = (data, status = 200) => new Response(JSON.stringify(data), { status })
let saved = false
const server = createReplyLossRelay({ armed: true, request: async (url, init) => {
  if (url.endsWith('/login')) return json({ access_token: 'local-fixture-only' })
  if (url.endsWith('/session')) return json({ authenticated: true, user: { id: actor, role: 'super_admin' } })
  if (url.endsWith('/health')) return json({ clinic_reply_retry_enabled: true, clinic_reply_atomic: true })
  if (url.endsWith('/receipt')) return json({ reply_receipt: saved
    ? { status: 'saved', appointment_id: TEST_APPOINTMENT, message_id: messageId } : { status: 'not_confirmed' } })
  const message = { id: messageId, appointment_id: TEST_APPOINTMENT, sender: 'clinic', message: TEST_REPLY }
  if (init.method === 'POST') { saved = true; return json({ message, retry_protected: true, replayed: false }, 201) }
  return json({ messages: saved ? [message] : [] })
} })
server.listen(5189, '127.0.0.1', () => console.log('Synthetic browser fixture only: http://127.0.0.1:5189'))
