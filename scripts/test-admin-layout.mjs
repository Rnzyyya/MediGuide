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
