import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createMutationGate, guardMutation } from '../src/services/mutationGate.js'

test('mutation gate blocks same-tick duplicate submissions before React renders', async () => {
  const gate = createMutationGate()
  let finish
  let writes = 0
  const submit = guardMutation(gate, () => {
    writes += 1
    return new Promise((resolve) => { finish = resolve })
  })
  let prevented = 0
  const event = { preventDefault() { prevented += 1 } }
  const first = submit(event)
  await submit(event)
  assert.equal(writes, 1)
  assert.equal(prevented, 2)
  assert.equal(gate.getSnapshot(), true)
  finish('saved')
  assert.equal(await first, 'saved')
  assert.equal(gate.getSnapshot(), false)
})

test('mutation gate remains locked through both the write and its refresh', async () => {
  const gate = createMutationGate()
  let saved, refreshed
  const write = new Promise((resolve) => { saved = resolve })
  const refresh = new Promise((resolve) => { refreshed = resolve })
  const first = gate.run(async () => { await write; await refresh })
  saved()
  await Promise.resolve()
  assert.equal(gate.getSnapshot(), true)
  let secondCalls = 0
  await gate.run(() => { secondCalls += 1 })
  assert.equal(secondCalls, 0)
  refreshed()
  await first
  assert.equal(gate.getSnapshot(), false)
})

test('new section handlers cannot bypass the pending workspace action', async () => {
  const gate = createMutationGate()
  let finish
  const states = []
  const unsubscribe = gate.subscribe(() => states.push(gate.getSnapshot()))
  const first = guardMutation(gate, () => new Promise((resolve) => { finish = resolve }))()
  let otherCalls = 0
  const returnedSection = guardMutation(gate, () => { otherCalls += 1 })
  await returnedSection()
  assert.equal(otherCalls, 0)
  finish()
  await first
  await returnedSection()
  assert.equal(otherCalls, 1)
  assert.deepEqual(states, [true, false, true, false])
  unsubscribe()
  await returnedSection()
  assert.equal(states.length, 4)
})

test('failed writes and failed refreshes release the gate without retrying', async () => {
  for (const failAt of ['write', 'refresh']) {
    const gate = createMutationGate()
    let writes = 0
    let refreshes = 0
    await assert.rejects(gate.run(async () => {
      writes += 1
      if (failAt === 'write') throw new Error('uncertain write')
      refreshes += 1
      throw new Error('refresh failed')
    }), /uncertain write|refresh failed/)
    assert.equal(writes, 1)
    assert.equal(refreshes, failAt === 'write' ? 0 : 1)
    assert.equal(gate.getSnapshot(), false)
    assert.equal(await gate.run(() => 'next user action'), 'next user action')
  }
})

test('cancelled confirmation releases the gate without performing a mutation', async () => {
  const gate = createMutationGate()
  await gate.run(() => undefined)
  assert.equal(gate.getSnapshot(), false)
})

test('all clinic record mutation controls use the shared parent guard', async () => {
  const admin = await readFile(new URL('../src/pages/ClinicAdmin.jsx', import.meta.url), 'utf8')
  assert.match(admin, /useMutationGate\(\)/)
  assert.match(admin, /fieldset key=\{workspaceRevision\} className="staff-workspace-controls" disabled=\{mutationPending\} aria-busy=\{mutationPending\}/)
  assert.match(admin, /getWorkspaceFeedback\(\{ error, mutationPending, isLoading: isLoading && activeTab !== 'archive', statusMessage \}\)/)
  const feedback = await readFile(new URL('../src/services/workspaceFeedback.js', import.meta.url), 'utf8')
  assert.match(feedback, /Processing clinic request\. Please wait\./)
  for (const name of ['handleDoctorSubmit', 'handleScheduleSubmit', 'saveDoctor', 'handleDoctorArchive', 'handleScheduleArchive', 'toggleAvailability', 'handleAppointmentArchive', 'setAppointmentStatus', 'saveAppointmentSchedule', 'sendReply', 'handleRestore', 'confirmPermanentDelete', 'handleRetentionCleanup', 'handleRetentionPreview']) {
    assert.match(admin, new RegExp(`(?:onClick|onSubmit|onConfirm)=\\{guardStaffMutation\\((?:\\(\\) => )?${name}\\b`), `${name} is guarded`)
  }
  for (const [file, names] of [
    ['ClinicPatients', ['saveProfile', 'submitEncounter', 'submitAmendment', 'submitDocument', 'archiveRecord', 'restoreRecord']],
    ['ClinicStaff', ['saveStaff', 'archiveDoctorStaff', 'reviewRequest']],
    ['ArchivedStaff', ['restore']],
  ]) {
    const child = await readFile(new URL(`../src/pages/${file}.jsx`, import.meta.url), 'utf8')
    assert.match(admin, new RegExp(`<${file}\\b[^>]*guardMutation=\\{guardStaffMutation\\}`, 's'))
    for (const name of names) {
      assert.match(child, new RegExp(`(?:onClick|onSubmit)=\\{guardMutation\\((?:\\(\\) => )?${name}\\b`))
      assert.doesNotMatch(child, new RegExp(`(?:onClick|onSubmit)=\\{(?:\\(\\) => )?${name}\\b`))
    }
  }
  const hook = await readFile(new URL('../src/hooks/useMutationGate.js', import.meta.url), 'utf8')
  assert.match(hook, /useRef\(null\)/)
  assert.match(hook, /useSyncExternalStore\(gate\.subscribe, gate\.getSnapshot/)
  assert.doesNotMatch(hook, /activeTab|setTimeout|localStorage|sessionStorage/)
})

test('patient write results stop changing forms after their view unmounts', async () => {
  const page = await readFile(new URL('../src/pages/ClinicPatients.jsx', import.meta.url), 'utf8')
  for (const name of ['saveProfile', 'submitEncounter', 'submitAmendment', 'submitDocument', 'archiveRecord', 'restoreRecord']) {
    const start = page.indexOf(`async function ${name}(`)
    const end = page.indexOf('\n  }', start)
    assert.match(page.slice(start, end), /if \(!viewScope\.isCurrent\(\)\) return/)
  }
})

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
  assert.match(pageSource, /useViewScope\(workspaceView, adminSession\)/)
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
