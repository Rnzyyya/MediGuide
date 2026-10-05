import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { createAdminSessionStore } from '../src/services/adminSessionStore.js'

function exampleSession() {
  return {
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_at: Date.now() + 60_000,
    user: { email: 'staff@example.com' },
    admin: { role: 'secretary' },
  }
}

test('admin session stays in memory and is returned after sign in', () => {
  const store = createAdminSessionStore()
  const session = exampleSession()

  assert.equal(store.get(), null)
  assert.equal(store.save(session), session)
  assert.equal(store.get(), session)
})

test('clearing the admin session removes credentials', () => {
  const store = createAdminSessionStore()
  store.save(exampleSession())

  store.clear()

  assert.equal(store.get(), null)
})

test('session subscribers receive sign-in and sign-out changes', () => {
  const store = createAdminSessionStore()
  const changes = []
  const unsubscribe = store.subscribe((session) => changes.push(session))
  const session = exampleSession()

  store.save(session)
  store.clear()
  unsubscribe()
  store.save(exampleSession())

  assert.deepEqual(changes, [session, null])
})

test('separate browser runtimes do not share admin credentials', () => {
  const firstRuntime = createAdminSessionStore()
  const secondRuntime = createAdminSessionStore()

  firstRuntime.save(exampleSession())

  assert.equal(secondRuntime.get(), null)
})

test('admin authentication never persists credentials in browser storage', async () => {
  const authSource = await readFile(new URL('../src/services/adminAuth.js', import.meta.url), 'utf8')
  const storeSource = await readFile(new URL('../src/services/adminSessionStore.js', import.meta.url), 'utf8')

  assert.doesNotMatch(authSource, /(?:local|session)Storage/)
  assert.doesNotMatch(storeSource, /(?:local|session)Storage/)
})

test('password sign-in uses the backend rate-limited login route', async () => {
  const authSource = await readFile(new URL('../src/services/adminAuth.js', import.meta.url), 'utf8')
  const signInSource = authSource.slice(
    authSource.indexOf('export async function signInClinicAdmin'),
    authSource.indexOf('export async function requestClinicAdminPasswordReset'),
  )

  assert.match(signInSource, /\/api\/admin\/login/)
  assert.doesNotMatch(signInSource, /\/token\?grant_type=password/)
})

test('workspace notices clear on section changes and expire automatically', async () => {
  const pageSource = await readFile(new URL('../src/pages/ClinicAdmin.jsx', import.meta.url), 'utf8')

  assert.match(pageSource, /previousActiveTab\.current !== activeTab/)
  assert.match(pageSource, /setStatusMessage\(''\)/)
  assert.match(pageSource, /WORKSPACE_STATUS_DISMISS_MS = 5000/)
  assert.match(pageSource, /window\.setTimeout/)
  assert.match(pageSource, /window\.clearTimeout/)
  assert.match(pageSource, /useViewScope\(activeTab, adminSession\)/)
  assert.match(pageSource, /viewScope\.guard\(publishStatusMessage\)/)
  assert.match(pageSource, /viewScope\.guard\(publishError\)/)
})

test('view scopes reject delayed success and failure feedback after navigation', async () => {
  const { createViewScope } = await import('../src/services/viewScope.js')
  const scope = createViewScope()
  const firstVisit = {}
  scope.activate(firstVisit)
  const messages = []
  const publish = scope.guard(firstVisit, (message) => messages.push(message))
  publish('Current result')
  const nextVisit = {}
  scope.activate(nextVisit)
  await Promise.resolve()
  publish('Late success')
  publish('Late failure')
  assert.deepEqual(messages, ['Current result'])
  assert.equal(scope.isCurrent(firstVisit), false)
  assert.equal(scope.isCurrent(nextVisit), true)
})

test('returning to the same section does not revive its original callbacks', async () => {
  const { createViewScope } = await import('../src/services/viewScope.js')
  const scope = createViewScope()
  const firstStaffVisit = {}
  scope.activate(firstStaffVisit)
  const messages = []
  const oldPublish = scope.guard(firstStaffVisit, (value) => messages.push(value))
  scope.activate({})
  const secondStaffVisit = {}
  scope.activate(secondStaffVisit)
  oldPublish('Old staff response')
  scope.guard(secondStaffVisit, (value) => messages.push(value))('Fresh staff response')
  assert.deepEqual(messages, ['Fresh staff response'])
})

test('scope disposal blocks unmount and session-change callbacks without cancelling the action', async () => {
  const { createViewScope } = await import('../src/services/viewScope.js')
  const scope = createViewScope()
  const token = {}
  scope.activate(token)
  const messages = []
  const publish = scope.guard(token, (value) => messages.push(value))
  let complete
  const operation = new Promise((resolve) => { complete = resolve }).then(publish)
  scope.deactivate(token)
  complete('Completed server operation')
  await operation
  assert.deepEqual(messages, [])
  assert.equal(scope.isCurrent(token), false)
  const newSession = {}
  scope.activate(newSession)
  publish('Old session result')
  scope.deactivate(token)
  assert.equal(scope.isCurrent(newSession), true)
})

test('scope supports effect setup-cleanup-setup and forwards active callback arguments', async () => {
  const { createViewScope } = await import('../src/services/viewScope.js')
  const scope = createViewScope()
  const token = {}
  const add = scope.guard(token, (a, b) => a + b)
  assert.equal(add(2, 3), undefined)
  scope.activate(token)
  assert.equal(add(2, 3), 5)
  scope.deactivate(token)
  assert.equal(add(2, 3), undefined)
  scope.activate(token)
  assert.equal(add(2, 3), 5)
  const hook = await readFile(new URL('../src/hooks/useViewScope.js', import.meta.url), 'utf8')
  assert.match(hook, /useLayoutEffect\([\s\S]*controller\.activate\(token\)/)
  assert.match(hook, /controller\.deactivate\(token\)/)
  assert.match(hook, /\[section, identity\]/)
})

test('workspace actions and loads cannot refresh an obsolete section', async () => {
  const page = await readFile(new URL('../src/pages/ClinicAdmin.jsx', import.meta.url), 'utf8')
  const load = page.slice(page.indexOf('async function loadAdminData()'), page.indexOf('function editFor('))
  assert.match(load, /if \(!viewScope\.isCurrent\(\)\) return/)
  assert.match(load, /viewScope\.isCurrent\(\) && generation === loadGeneration\.current/)
  for (const name of ['setAppointmentStatus', 'saveAppointmentSchedule', 'sendReply', 'handleScheduleSubmit', 'toggleAvailability', 'handleAppointmentArchive', 'handleScheduleArchive', 'handleDoctorSubmit', 'saveDoctor', 'handleDoctorArchive', 'handleRestore', 'confirmPermanentDelete']) {
    const start = page.indexOf(`async function ${name}(`)
    const end = page.indexOf('\n  }', start)
    assert.ok(page.slice(start, end).includes('if (!viewScope.isCurrent()) return'), `${name} must guard post-request UI changes`)
  }
})

test('rate-limited sign-in shows and enforces a visible retry countdown', async () => {
  const pageSource = await readFile(new URL('../src/pages/ClinicAdmin.jsx', import.meta.url), 'utf8')

  assert.match(pageSource, /loginRetrySeconds > 0/)
  assert.match(pageSource, /Try again in \$\{retryTimeLabel\(loginRetrySeconds\)\}/)
  assert.match(pageSource, /err\.status === 429/)
  assert.match(pageSource, /disabled=\{!authConfigured \|\| isAuthenticating \|\| loginRetrySeconds > 0\}/)
})
