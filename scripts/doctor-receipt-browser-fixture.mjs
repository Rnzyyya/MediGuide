// Synthetic browser exercise only: this transport never contacts hosted services.
import { createDoctorReceiptRelay, DOCTOR_REPLY, DOCTOR_EMAILS } from './doctor-receipt-relay.mjs'
import { TEST_APPOINTMENT } from './reply-loss-relay.mjs'
const ids = { sender: '10000000-0000-4000-8000-000000000001', other: '20000000-0000-4000-8000-000000000002' }
const message = { id: '30000000-0000-4000-8000-000000000003', appointment_id: TEST_APPOINTMENT,
  sender: 'clinic', message: DOCTOR_REPLY }
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Cache-Control': 'no-store' },
})
let saved = false
const server = createDoctorReceiptRelay({ armed: true, request: async (url, init) => {
  const slot = init.headers.Authorization === 'Bearer synthetic-other' ? 'other' : 'sender'
  if (url.endsWith('/login')) return json({ access_token: JSON.parse(init.body).email === DOCTOR_EMAILS.other
    ? 'synthetic-other' : 'synthetic-sender' })
  if (url.endsWith('/session')) return json({ authenticated: true,
    user: { id: ids[slot], email: DOCTOR_EMAILS[slot], role: 'doctor' } })
  if (url.endsWith('/health')) return json({ clinic_reply_retry_enabled: true, clinic_reply_atomic: true })
  if (url.endsWith('/receipt')) return json({ reply_receipt: slot === 'sender' && saved
    ? { status: 'saved', appointment_id: TEST_APPOINTMENT, message_id: message.id } : { status: 'not_confirmed' } })
  if (url.includes('/clinic-messages?')) return slot === 'other' ? json({ error: 'Appointment not found' }, 404)
    : json({ messages: saved ? [message] : [] })
  if (url.endsWith('/clinic-messages') && init.method === 'POST') {
    saved = true
    return json({ message, retry_protected: true, replayed: false }, 201)
  }
  throw new Error('Unexpected synthetic request')
} })
server.listen(5190, '127.0.0.1', () => console.log('Synthetic doctor receipt fixture: http://127.0.0.1:5190'))
setTimeout(() => { server.closeAllConnections(); server.close() }, 5 * 60_000)
