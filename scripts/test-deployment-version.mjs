import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyDeploymentVersion } from './verify-deployment-version.mjs'

const COMMIT = 'a'.repeat(40)
const frontend = { schema_version: 1, component: 'frontend', commit_sha: COMMIT, source: 'vercel', dirty: null }
const backend = { ...frontend, component: 'backend', source: 'render' }
const options = { apiUrl: 'https://api.example.invalid', frontendUrl: 'https://site.example.invalid', expectedCommit: COMMIT }

function response(body, headers = {}, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } })
}

function fixture(client = frontend, server = backend, change = (item) => item) {
  const calls = []
  return {
    calls,
    request: async (url, init) => {
      calls.push({ url, init })
      return change(response(calls.length === 1 ? client : { status: 'ok', release: server }))
    },
  }
}

test('matches expected full commit using only two credential-free uncached GETs', async () => {
  const mock = fixture()
  const result = await verifyDeploymentVersion({ ...options, request: mock.request, expectedCommit: COMMIT.toUpperCase() })
  assert.deepEqual(result, { commits: { frontend: COMMIT, backend: COMMIT }, components: ['frontend', 'backend'], reportedCommitMatch: true, sameCommit: true, requests: 2, clinicalValidation: false })
  assert.deepEqual(mock.calls.map(({ url }) => url), ['https://site.example.invalid/release.json', 'https://api.example.invalid/api/health'])
  for (const { init } of mock.calls) {
    assert.equal(init.method, 'GET')
    assert.equal(init.credentials, 'omit')
    assert.equal(init.cache, 'no-store')
    assert.equal(init.redirect, 'error')
    assert.equal(init.body, undefined)
    assert.equal(init.headers, undefined)
    assert.ok(init.signal instanceof AbortSignal)
  }
})

test('different monorepo commits pass only when each expected version is supplied explicitly', async () => {
  const apiCommit = 'b'.repeat(40)
  const result = await verifyDeploymentVersion({ ...options, expectedBackendCommit: apiCommit, request: fixture(frontend, { ...backend, commit_sha: apiCommit }).request })
  assert.deepEqual(result.commits, { frontend: COMMIT, backend: apiCommit })
  assert.equal(result.sameCommit, false)
  await assert.rejects(verifyDeploymentVersion({ ...options, request: fixture(frontend, { ...backend, commit_sha: apiCommit }).request }), /backend expected commit match/)
})

test('an invalid explicit backend version stops before either GET', async () => {
  const mock = fixture()
  for (const expectedBackendCommit of [null, '', 'short', `${COMMIT}\n`]) {
    await assert.rejects(verifyDeploymentVersion({ ...options, expectedBackendCommit, request: mock.request }))
  }
  assert.equal(mock.calls.length, 0)
})

test('accepts only clean local Git metadata, never dirty or unknown source', async () => {
  await verifyDeploymentVersion({ ...options, request: fixture({ ...frontend, source: 'git', dirty: false }).request })
  for (const update of [{ source: 'git', dirty: true }, { source: 'git', dirty: null }, { source: 'unknown' }, { source: 'render' }, { dirty: false }]) {
    const mock = fixture({ ...frontend, ...update })
    await assert.rejects(verifyDeploymentVersion({ ...options, request: mock.request }))
    assert.equal(mock.calls.length, 1)
  }
})

test('fails closed on unknown, stale, abbreviated, malformed or extra release fields', async () => {
  for (const update of [{ commit_sha: null }, { commit_sha: 'b'.repeat(40) }, { commit_sha: 'a'.repeat(7) }, { commit_sha: `${COMMIT}\n` }, { schema_version: 2 }, { component: 'backend' }, { secret: 'not-public' }]) {
    await assert.rejects(verifyDeploymentVersion({ ...options, request: fixture({ ...frontend, ...update }).request }))
  }
  const missing = { ...frontend }
  delete missing.dirty
  for (const value of [missing, [], null, 'metadata']) {
    await assert.rejects(verifyDeploymentVersion({ ...options, request: fixture(value).request }))
  }
})

test('backend mismatch, unknown identity or swapped component cannot pass', async () => {
  for (const update of [{ commit_sha: 'b'.repeat(40) }, { commit_sha: null, source: 'unknown' }, { source: 'git', dirty: false }, { component: 'frontend' }, { dirty: true }]) {
    const mock = fixture(frontend, { ...backend, ...update })
    await assert.rejects(verifyDeploymentVersion({ ...options, request: mock.request }))
    assert.equal(mock.calls.length, 2)
  }
})

test('backend health and cache requirements are checked separately from the manifest', async () => {
  for (const unhealthy of [true, false]) {
    let calls = 0
    await assert.rejects(verifyDeploymentVersion({ ...options, request: async () => {
      calls++
      if (calls === 1) return response(frontend)
      return response({ status: unhealthy ? 'degraded' : 'ok', release: backend }, unhealthy ? {} : { 'Cache-Control': 'max-age=60' })
    } }))
    assert.equal(calls, 2)
  }
})

test('requires server-side no-store and JSON rather than a cached shell rewrite', async () => {
  for (const headers of [{ 'Cache-Control': 'max-age=3600' }, { 'Cache-Control': 'private, no-storex' }, { 'Content-Type': 'text/html' }]) {
    const mock = fixture(frontend, backend, () => response(frontend, headers))
    await assert.rejects(verifyDeploymentVersion({ ...options, request: mock.request }))
    assert.equal(mock.calls.length, 1)
  }
})

test('invalid origin, credentials, path, hash or missing full SHA makes no request', async () => {
  const mock = fixture()
  const invalid = ['http://site.example.invalid', 'https://user:password@site.example.invalid', 'https://site.example.invalid/private', 'https://site.example.invalid/?key=secret', 'https://site.example.invalid/#token', 'not-a-url']
  for (const url of invalid) {
    for (const field of ['frontendUrl', 'apiUrl']) {
      await assert.rejects(verifyDeploymentVersion({ ...options, [field]: url, request: mock.request }))
    }
  }
  for (const sha of [undefined, 'short', `${COMMIT}\n`]) {
    await assert.rejects(verifyDeploymentVersion({ ...options, expectedCommit: sha, request: mock.request }))
  }
  for (const timeoutMs of [0, -1, 120001, 0.5, NaN]) {
    await assert.rejects(verifyDeploymentVersion({ ...options, timeoutMs, request: mock.request }))
  }
  assert.equal(mock.calls.length, 0)
})

test('loopback fixture origins are permitted without relaxing the remote HTTPS rule', async () => {
  const mock = fixture()
  await verifyDeploymentVersion({ ...options, apiUrl: 'http://127.0.0.1:5000', frontendUrl: 'http://localhost:4173', request: mock.request })
  assert.equal(mock.calls.length, 2)
})

test('network errors, errors, redirects and rate limits stop without retry or exposing response text', async () => {
  for (const status of [302, 401, 429, 503]) {
    const mock = fixture(frontend, backend, () => response({ private: 'hidden-details' }, {}, status))
    await assert.rejects(verifyDeploymentVersion({ ...options, request: mock.request }), (error) => !error.message.includes('hidden-details'))
    assert.equal(mock.calls.length, 1)
  }
  let calls = 0
  await assert.rejects(verifyDeploymentVersion({ ...options, request: async () => {
    calls++
    throw new Error('password-or-provider-diagnostics')
  } }), /Deployment GET failed; stopped without retry/)
  assert.equal(calls, 1)
})

test('rejects malformed or oversized response bodies without reflecting their contents', async () => {
  for (const body of ['hidden-invalid-json', JSON.stringify({ secret: 'x'.repeat(65537) })]) {
    let calls = 0
    await assert.rejects(verifyDeploymentVersion({ ...options, request: async () => {
      calls++
      return new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
    } }), /Invalid or oversized deployment JSON/)
    assert.equal(calls, 1)
  }
})
