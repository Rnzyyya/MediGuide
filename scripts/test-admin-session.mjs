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
