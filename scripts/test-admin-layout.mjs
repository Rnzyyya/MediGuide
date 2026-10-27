import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import test from 'node:test'
import { createAdminLayoutFixture } from './admin-layout-fixture.mjs'

const source = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('direct routes receive the global constrained flex page layout', async () => {
  const global = await source('../src/App.css')
  const lazy = await source('../src/pages/pages.css')
  assert.match(global, /\.page\s*\{[^}]*display: flex;[^}]*flex-direction: column;[^}]*height: 100%;[^}]*min-height: 0;/s)
  assert.doesNotMatch(lazy, /\.page\s*\{/)
})

test('workspace content and short desktop sidebar have their own scrolling', async () => {
  const styles = await source('../src/pages/appointments.css')
  const navigation = await source('../src/components/BottomNavigation.css')
  assert.match(styles, /\.appointment-content\s*\{[^}]*min-height: 0;[^}]*overflow-y: auto;/s)
  assert.match(navigation, /@media \(min-width: 900px\)[\s\S]*?\.bottom-nav\s*\{[^}]*overflow-y: auto;/)
  assert.match(navigation, /@media \(max-height: 500px\) and \(max-width: 899px\)/)
})

test('doctor reading order matches the visual order without CSS ordering', async () => {
  const jsx = await source('../src/pages/ClinicAdmin.jsx')
  const css = await source('../src/pages/appointments.css')
  assert.ok(jsx.indexOf('doctor-directory-section') < jsx.indexOf('doctor-availability-section'))
  assert.doesNotMatch(css, /\.doctor-(?:directory|availability)-section\s*\{[^}]*order:/)
  assert.match(jsx, /role="region" aria-label="Clinic workspace content" tabIndex=\{0\}/)
  assert.match(jsx, /schedule\.is_available \? 'Close shift' : 'Open shift'/)
})

test('doctor card layout adapts to available width and empty candidates', async () => {
  const css = await source('../src/pages/appointments.css')
  const jsx = await source('../src/pages/ClinicAdmin.jsx')
  assert.match(css, /repeat\(auto-fit, minmax\(min\(100%, 540px\), 1fr\)\)/)
  assert.match(css, /@media \(max-width: 640px\)\s*\{\s*\.admin-page \.admin-grid--doctor,/)
  assert.match(jsx, /disabled=\{isSaving \|\| doctorCandidates\.length === 0\}/)
})

test('active navigation is revealed on route changes and viewport resizing', async () => {
  const jsx = await source('../src/components/BottomNavigation.jsx')
  assert.match(jsx, /ref=\{isActive \? activeLinkRef : undefined\}/)
  assert.match(jsx, /scrollIntoView\(\{\s*block: 'nearest', inline: 'nearest', behavior: 'instant'/)
  assert.match(jsx, /\[location\.pathname, activeAdminSection, isAdmin\]/)
  assert.match(jsx, /addEventListener\('resize', revealActiveLink\)/)
  assert.match(jsx, /removeEventListener\('resize', revealActiveLink\)/)
})

test('staff table stacks on phones without dropping accessible table roles', async () => {
  const jsx = await source('../src/pages/ClinicStaff.jsx')
  const css = await source('../src/pages/appointments.css')
  assert.match(jsx, /role="table" aria-label="Clinic staff access"/)
  assert.match(jsx, /role="region" aria-label="Staff access records" tabIndex=\{0\}/)
  for (const label of ['Staff', 'Role', 'Doctor profile', 'Status', 'Actions']) {
    assert.ok(jsx.includes(`role="cell" data-label="${label}"`))
  }
  assert.match(css, /@media \(max-width: 640px\)\s*\{[\s\S]*?\.clinic-staff-table td\s*\{\s*display: block;/)
  assert.match(css, /\.clinic-staff-table \.staff-row-actions\s*\{[^}]*flex-wrap: wrap;/)
  assert.match(css, /\.clinic-staff-table td small\s*\{\s*overflow-wrap: anywhere;/)
})

test('workspace feedback and appointment controls have accessible names', async () => {
  const jsx = await source('../src/pages/ClinicAdmin.jsx')
  const css = await source('../src/pages/appointments.css')
  assert.match(jsx, /workspaceFeedback && \(\s*<div className="admin-workspace-feedback" role="region" aria-label="Clinic workspace feedback" tabIndex=\{0\}>/)
  assert.ok(jsx.indexOf('className="admin-workspace-feedback"') < jsx.indexOf('aria-label="Clinic workspace content"'))
  assert.doesNotMatch(css, /\.admin-workspace-feedback\s*\{[^}]*position: (?:sticky|fixed|absolute);/)
  assert.match(jsx, /className=\{`appointment-alert appointment-alert--\$\{workspaceFeedback.type\}`\}/)
  assert.match(jsx, /role=\{workspaceFeedback.type === 'error' \? 'alert' : 'status'\}/)
  assert.match(jsx, /aria-label="Filter appointment status"/)
  assert.match(jsx, /aria-label="Refresh appointment records"/)
  for (const field of ['Doctor', 'Appointment date', 'Appointment time']) {
    assert.ok(jsx.includes(`aria-label={\`${field} for \${appointment.patient_name}\`}`))
  }
})

test('synthetic fixture includes populated requests, appointments, profiles and archives', async () => {
  const server = createAdminLayoutFixture()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  const get = async (path) => (await fetch(`${base}${path}`)).json()
  try {
    const requests = await get('/api/appointments?view=requests')
    assert.equal(requests.appointments.length, 1)
    assert.equal(requests.appointments[0].status, 'pending')
    assert.equal(requests.messages.length, 6)
    assert.ok(requests.messages.every((item) => item.created_at && item.message.length > 100))
    const active = await get('/api/appointments?view=appointments')
    assert.equal(active.appointments.length, 2)
    assert.ok(active.appointments.every((item) => item.status === 'approved'))
    const patients = await get('/api/patients')
    assert.equal(patients.pagination.total, 3)
    const profile = await get(`/api/patients/${patients.patients[0].id}`)
    assert.equal(profile.patient.id, patients.patients[0].id)
    assert.equal(profile.appointments.length, 1)
    for (const [path, field] of [['doctors', 'doctors'], ['staff', 'staff'], ['appointments', 'appointments'], ['patients', 'patients'], ['schedules', 'schedules']]) {
      assert.equal((await get(`/api/${path}?archived=true`))[field].length, 1)
    }
    assert.equal((await get('/api/chat-feedback/summary')).totals.total, 25)
    assert.equal((await get('/api/staff/requests')).requests[0].status, 'pending')
    const preflight = await fetch(`${base}/api/appointments/layout-appointment-0`, { method: 'OPTIONS', headers: { Origin: 'http://127.0.0.1:5180' } })
    assert.match(preflight.headers.get('access-control-allow-methods'), /PATCH/)
    assert.equal((await fetch(`${base}/api/appointments/layout-appointment-0`, { method: 'PATCH' })).status, 405)
    assert.deepEqual(await get('/api/appointments?view=requests'), requests)
  } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
})

test('synthetic fixture rejects record mutations and non-local origins', async () => {
  const server = createAdminLayoutFixture()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    const doctors = await (await fetch(`${base}/api/doctors`)).json()
    assert.equal(doctors.doctors.length, 4)
    for (const method of ['POST', 'PATCH', 'DELETE']) {
      assert.equal((await fetch(`${base}/api/doctors/layout-doctor-0`, { method })).status, 405)
    }
    assert.equal((await fetch(`${base}/api/doctors`, { headers: { Origin: 'https://example.com' } })).status, 403)
    assert.equal((await fetch(`${base}/api/admin/login`, { method: 'POST' })).status, 200)
    const unchanged = await (await fetch(`${base}/api/doctors`)).json()
    assert.deepEqual(unchanged, doctors)
  } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
})

test('patient focus follows explicit selection, not routine record reloads', async () => {
  const jsx = await source('../src/pages/ClinicPatients.jsx')
  const page = await source('../src/pages/ClinicAdmin.jsx')
  assert.match(jsx, /loadPatient\(patientId, \{ focus = false \} = \{\}\)/)
  assert.match(jsx, /loadPatient\(patient\.id, \{ focus: true \}\)/)
  assert.match(jsx, /if \(requestId !== detailLoadId\.current\) return/)
  assert.match(jsx, /setFocusDetail\(focus\)/)
  assert.match(jsx, /<h3 ref=\{detailHeadingRef\} tabIndex=\{-1\}>/)
  assert.match(jsx, /detailHeadingRef\.current\?\.scrollIntoView\(\{ block: 'start'/)
  assert.match(jsx, /registerButtonRef\.current\?\.focus\(\)/)
  assert.match(page, /workspaceContentRef\.current\?\.focus\(\{ preventScroll: true \}\)/)
  assert.match(page, /workspaceContentRef\.current\?\.scrollTo\(\{ top: 0/)
})

test('delayed fixture mutations still reject without changing records', async () => {
  assert.throws(() => createAdminLayoutFixture({ mutationDelayMs: 5001 }), RangeError)
  const server = createAdminLayoutFixture({ mutationDelayMs: 40 })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    const before = await (await fetch(`${base}/api/staff`)).json()
    const started = performance.now()
    const rejected = await fetch(`${base}/api/staff/layout-staff-0`, { method: 'PATCH' })
    assert.equal(rejected.status, 405)
    assert.ok(performance.now() - started >= 30)
    assert.deepEqual(await (await fetch(`${base}/api/staff`)).json(), before)
    assert.deepEqual(await (await fetch(`${base}/_fixture/mutation-counts`)).json(), { 'PATCH /api/staff/layout-staff-0': 1 })
  } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
})

test('workspace fieldset preserves flexible children and existing section spacing', async () => {
  const css = await source('../src/pages/appointments.css')
  assert.match(css, /\.staff-workspace-controls\s*\{[^}]*display: flex;[^}]*flex-direction: column;[^}]*gap: var\(--spacing-4\);[^}]*min-width: 0;[^}]*border: 0;/s)
  assert.match(css, /\.staff-workspace-controls > \*\s*\{[^}]*min-width: 0;[^}]*flex-shrink: 0;/s)
})

test('synthetic reply workflow is opt-in and never enables other record mutations', async () => {
  for (const options of [{ replyWorkflow: true }, { replyWorkflow: true, uncertainMutations: true }, {}]) {
    const server = createAdminLayoutFixture(options)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = `http://127.0.0.1:${server.address().port}`
    try {
      const payload = { appointment_id: 'layout-appointment-0', sender: 'clinic', message: '  Synthetic reply check  ' }
      const response = await fetch(`${base}/api/clinic-messages`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      })
      const saved = options.replyWorkflow && !options.uncertainMutations
      assert.equal(response.status, saved ? 201 : options.uncertainMutations ? 503 : 405)
      const data = await (await fetch(`${base}/api/appointments?view=requests`)).json()
      assert.equal(data.messages.length, saved ? 7 : 6)
      assert.equal(data.appointments[0].clinic_reply, saved ? 'Synthetic reply check' : undefined)
      if (saved) {
        assert.equal((await response.json()).message.message, 'Synthetic reply check')
        assert.ok(Number.isFinite(Date.parse(data.messages.at(-1).created_at)))
      }
      assert.equal((await fetch(`${base}/api/appointments/layout-appointment-0`, { method: 'PATCH' })).status,
        options.uncertainMutations ? 503 : 405)
    } finally {
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
    }
  }
})
