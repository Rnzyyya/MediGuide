import { createClinicRequester } from './services/clinicRequest.js'
import { createClinicReplyRecovery } from './services/clinicReplyRecovery.js'
import { createStaffWriteRecovery } from './services/staffWriteRecovery.js'

const form = document.querySelector('#login')
const send = document.querySelector('#send')
const check = document.querySelector('#check')
const status = document.querySelector('#status')
let token = null
let actor = null
let attempted = false
let baseline = null
const recovery = createStaffWriteRecovery(null)
const request = createClinicRequester({ apiUrl: '', recovery,
  getAdminAccessToken: async () => token, getActorId: () => actor,
  clearAdminSession: () => { token = null; actor = null; recovery.forgetReplyContext() },
})
const replies = createClinicReplyRecovery({ request, recovery, getActorId: () => actor })
const conversation = '/api/clinic-messages?appointment_id=21c135fe-0adc-4ba8-be77-a3e28a2027e3'
const announce = (text) => { status.textContent = text }
document.querySelector('#show').onchange = (event) => { form.elements.password.type = event.target.checked ? 'text' : 'password' }
form.onsubmit = async (event) => {
  event.preventDefault()
  form.querySelector('button').disabled = true
  try {
    const response = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.elements.email.value, password: form.elements.password.value }),
      cache: 'no-store', signal: AbortSignal.timeout(30_000),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error)
    token = data.access_token
    actor = data.actor_id
    form.reset()
    form.hidden = true
    const health = await request('/api/health')
    if (health.clinic_reply_retry_enabled !== true) throw new Error('Recovery unavailable. No reply sent.')
    const dataBefore = await request(conversation, { admin: true })
    baseline = dataBefore.messages.length
    if (dataBefore.messages.some((item) => item.is_test_reply)) throw new Error('This synthetic reply already exists. Do not send again.')
    send.disabled = false
    announce('Signed in. Ready for the single approved synthetic reply.')
  } catch (error) {
    form.elements.password.value = ''
    announce(error.message || 'Sign-in unconfirmed. Stop and inspect the test.')
    form.querySelector('button').disabled = Boolean(token)
  }
}
send.onclick = async () => {
  if (attempted) return
  attempted = true
  send.disabled = true
  announce('Sending the one synthetic reply. Do not reload or resend.')
  try {
    await replies.send({ appointment_id: '21c135fe-0adc-4ba8-be77-a3e28a2027e3', sender: 'clinic', message: 'Synthetic lost-confirmation test only.' })
    announce('Unexpected confirmation received. Stop and inspect the test.')
  } catch {
    check.disabled = !recovery.getReplyContext(actor)
    announce(check.disabled ? 'No recovery context. Stop and inspect; do not resend.' : 'Confirmation withheld. Reply is unconfirmed and resend is locked. Use Check reply.')
  }
}
check.onclick = async () => {
  check.disabled = true
  try {
    await replies.check()
    const data = await request(conversation, { admin: true })
    const evidence = await request('/verification', { admin: true })
    const matches = data.messages.filter((item) => item.is_test_reply).length
    announce(matches === 1 && data.messages.length === baseline + 1
      && evidence.replyDispatches === 1 && evidence.savedConfirmationWithheld === true && evidence.receiptReads >= 1
      ? 'PASS: matching receipt confirmed; exactly one additional synthetic reply, no resend.'
      : 'Receipt confirmed, but conversation count differs. Stop and inspect; do not resend.')
  } catch {
    check.disabled = !recovery.getReplyContext(actor)
    announce('Reply still unconfirmed. Do not resend. A read-only check may be repeated.')
  }
}
