import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { getWorkspaceFeedback } from '../src/services/workspaceFeedback.js'
import { createAdminLayoutFixture } from './admin-layout-fixture.mjs'

test('idle workspace has no feedback', () => {
  assert.equal(getWorkspaceFeedback({}), null)
})

test('save, refresh and success resolve to one message throughout a mutation', () => {
  const message = 'Doctor record updated.'
  for (const state of [
    { mutationPending: true },
    { mutationPending: true, isLoading: true, statusMessage: message },
    { mutationPending: true, statusMessage: message },
  ]) {
    assert.deepEqual(getWorkspaceFeedback(state), { type: 'info', message: 'Processing clinic request. Please wait.' })
  }
  assert.deepEqual(getWorkspaceFeedback({ isLoading: true, statusMessage: message }), {
    type: 'info', message: 'Loading clinic records.',
  })
  assert.deepEqual(getWorkspaceFeedback({ statusMessage: message }), { type: 'success', message })
})

test('an error remains visible even when loading or old success is present', () => {
  for (const mutationPending of [true, false]) {
    for (const isLoading of [true, false]) {
      assert.deepEqual(getWorkspaceFeedback({ error: 'Could not refresh records.', mutationPending, isLoading, statusMessage: 'Saved.' }), {
        type: 'error', message: 'Could not refresh records.',
      })
    }
  }
})

test('cleared feedback cannot follow the user into another section', () => {
  assert.equal(getWorkspaceFeedback({ error: '', statusMessage: '', isLoading: false, mutationPending: false }), null)
})

test('feedback reserves its own space outside the scrolling record controls', () => {
  const source = readFileSync('src/pages/ClinicAdmin.jsx', 'utf8')
  const feedback = source.indexOf('className="admin-workspace-feedback"')
  const content = source.indexOf('aria-label="Clinic workspace content"')
  assert.ok(feedback > 0 && feedback < content)
  assert.match(source, /aria-label="Clinic workspace feedback" tabIndex=\{0\}/)
  assert.match(source, /getWorkspaceFeedback\(\{ error, mutationPending, isLoading: isLoading && activeTab !== 'archive', statusMessage \}\)/)
  assert.match(source, /role=\{workspaceFeedback.type === 'error' \? 'alert' : 'status'\}/)
  assert.match(source, /aria-atomic="true"/)
  assert.equal(source.match(/\{workspaceFeedback.message\}/g)?.length, 1)
})

test('success gets its full dismissal interval only after loading and saving finish', () => {
  const source = readFileSync('src/pages/ClinicAdmin.jsx', 'utf8')
  assert.match(source, /if \(!adminSession \|\| !statusMessage \|\| mutationPending \|\| isLoading\) return undefined/)
  assert.match(source, /\[adminSession, statusMessage, mutationPending, isLoading\]/)
})

test('feedback cannot float over the form and long notices stay bounded', () => {
  const css = readFileSync('src/pages/appointments.css', 'utf8')
  const rule = css.match(/\.admin-workspace-feedback\s*\{([^}]+)\}/)?.[1]
  assert.ok(rule)
  assert.doesNotMatch(rule, /position:\s*(?:sticky|fixed|absolute)|z-index:/)
  assert.match(rule, /flex-shrink: 0/)
  assert.match(rule, /max-height: min\(28dvh, 160px\)/)
  assert.match(rule, /overflow-y: auto/)
})

test('opt-in doctor fixture supports a delayed save and refresh without enabling other writes', async () => {
  assert.throws(() => createAdminLayoutFixture({ readDelayMs: 5001 }), RangeError)
  const server = createAdminLayoutFixture({ doctorWorkflow: true, mutationDelayMs: 25, readDelayMs: 25 })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    const { doctors } = await (await fetch(`${base}/api/doctors`)).json()
    const payload = { name: doctors[0].name, phone: doctors[0].phone, specialty: doctors[0].specialty, daily_patient_limit: 29 }
    const patch = (body, origin = '') => ({ method: 'PATCH', headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify(body) })
    assert.equal((await fetch(`${base}/api/doctors/${doctors[0].id}`, patch(payload, 'https://example.com'))).status, 403)
    assert.equal((await fetch(`${base}/api/doctors/${doctors[0].id}`, patch({ ...payload, name: 'Not synthetic' }))).status, 400)
    assert.equal((await fetch(`${base}/api/doctors/${doctors[0].id}`, patch({ ...payload, role: 'super_admin' }))).status, 400)
    const started = performance.now()
    assert.equal((await fetch(`${base}/api/doctors/${doctors[0].id}`, patch(payload))).status, 200)
    assert.ok(performance.now() - started >= 15)
    const readStarted = performance.now()
    const refreshed = await (await fetch(`${base}/api/doctors`)).json()
    assert.ok(performance.now() - readStarted >= 15)
    assert.equal(refreshed.doctors[0].daily_patient_limit, 29)
    assert.deepEqual(refreshed.doctors.slice(1), doctors.slice(1))
    assert.equal((await fetch(`${base}/api/staff/layout-staff-0`, patch({}))).status, 405)
    assert.equal((await fetch(`${base}/api/doctors/${doctors[0].id}`, { method: 'DELETE' })).status, 405)
  } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
})
