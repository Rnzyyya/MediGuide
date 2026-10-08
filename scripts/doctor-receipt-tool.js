const select = (id) => document.getElementById(id)
const send = select('send')
const verify = select('verify')
const result = select('result')
const signedIn = new Set()
let consumed = false
let busy = false

async function request(path, body) {
  const response = await fetch(path, { method: 'POST', credentials: 'omit', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Unconfirmed result. Do not resend.')
  return data
}

function controls() {
  send.disabled = busy || consumed || signedIn.size !== 2
  for (const slot of ['sender', 'other']) {
    select(`${slot}-form`).querySelector('button').disabled = busy || consumed || signedIn.has(slot)
  }
}

for (const slot of ['sender', 'other']) {
  const password = select(`${slot}-password`)
  select(`${slot}-show`).addEventListener('change', (event) => {
    password.type = event.target.checked ? 'text' : 'password'
  })
  select(`${slot}-form`).addEventListener('submit', async (event) => {
    event.preventDefault()
    if (busy || consumed || signedIn.has(slot)) return
    busy = true
    controls()
    select(`${slot}-status`).textContent = 'Signing in...'
    try {
      const data = await request('/login', { slot, password: password.value })
      if (data.signed_in !== slot) throw new Error('Sign-in not confirmed')
      signedIn.add(slot)
      select(`${slot}-status`).textContent = 'Signed in as active doctor'
      password.disabled = true
      if (signedIn.size === 2) result.textContent = 'Both doctors signed in. Ready for the one approved reply.'
    } catch (error) {
      select(`${slot}-status`).textContent = error.message
    } finally {
      password.value = ''
      password.type = 'password'
      select(`${slot}-show`).checked = false
      busy = false
      controls()
    }
  })
}

send.addEventListener('click', async () => {
  if (busy || consumed || signedIn.size !== 2) return
  consumed = true
  busy = true
  controls()
  result.textContent = 'Checking access and sending once...'
  try {
    await request('/send', {})
    result.textContent = 'One reply saved. Check both doctors; no resend is allowed.'
  } catch (error) {
    result.textContent = error.message
  } finally {
    busy = false
    controls()
    verify.disabled = false
  }
})

verify.addEventListener('click', async () => {
  if (busy || !consumed) return
  busy = true
  verify.disabled = true
  result.textContent = 'Checking receipts and reply count (read-only)...'
  try {
    const data = await request('/verify', {})
    result.textContent = `${data.passed ? 'PASS' : 'NOT VERIFIED'}: sender receipt ${data.sender_receipt_saved ? 'saved' : 'unconfirmed'}; `
      + `other doctor receipt ${data.other_doctor_receipt_hidden ? 'hidden' : 'not verified'}; `
      + `exactly one additional reply ${data.exactly_one_additional_reply ? 'confirmed' : 'not verified'}; `
      + `dispatches ${data.reply_dispatches}; no-store ${data.no_store ? 'confirmed' : 'not verified'}. No resend allowed.`
  } catch (error) {
    result.textContent = error.message
  } finally {
    busy = false
    controls()
  }
})
