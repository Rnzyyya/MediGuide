import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { verifyReplyRecovery } from './verify-reply-recovery.mjs'

const frontendUrl = 'https://synthetic.example.invalid'

function fixture(change = () => {}) {
  const calls = []
  const request = async (url, init) => {
    calls.push({ url, ...init })
    const health = url.endsWith('/api/health')
    const trusted = init.headers.Origin === frontendUrl
    const data = {
      status: health || init.method === 'OPTIONS' ? 200 : 401,
      headers: health ? {} : { 'cache-control': 'no-store' },
      body: health ? { status: 'ok', clinic_reply_atomic: true, clinic_reply_retry_enabled: true } : {},
    }
    if (trusted) Object.assign(data.headers, {
      'access-control-allow-origin': frontendUrl,
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'Authorization, Idempotency-Key',
    })
    change(data, { url, ...init })
    return new Response(JSON.stringify(data.body), data)
  }
  return { calls, run: (options = {}) => verifyReplyRecovery({ apiUrl: 'https://api.example.invalid', frontendUrl, request, ...options }) }
}

test('public verifier makes only four bounded, credential-free reads and never claims authenticated recovery', async () => {
  const { run, calls } = fixture()
  const result = await run()
  assert.equal(result.authenticatedRecoveryVerified, false)
  assert.equal(result.checks.length, 4)
  assert.deepEqual(calls.map(({ method }) => method), ['GET', 'GET', 'OPTIONS', 'OPTIONS'])
  for (const call of calls) {
    assert.equal(call.credentials, 'omit')
    assert.equal(call.redirect, 'error')
    assert.equal(call.cache, 'no-store')
    assert.equal(call.body, undefined)
    assert.equal(call.headers.Authorization, undefined)
    assert.equal(call.headers['Idempotency-Key'], undefined)
    assert.ok(call.signal instanceof AbortSignal)
  }
})

for (const value of [false, 'true', undefined]) {
  test(`recovery capability must be literal true: ${value}`, async () => {
    const state = fixture((data) => { data.body.clinic_reply_retry_enabled = value })
    await assert.rejects(state.run(), /capabilities/)
    assert.equal(state.calls.length, 1)
  })
}

for (const [name, change] of [
  ['receipt allows unauthenticated access', (data) => { data.status = 200 }],
  ['receipt is unavailable', (data) => { data.status = 503 }],
  ['receipt lacks no-store', (data) => { data.headers = {} }],
  ['receipt only has no-cache', (data) => { data.headers = { 'cache-control': 'no-cache' } }],
]) {
  test(name, async () => {
    const state = fixture((data, call) => { if (call.url.endsWith('/receipt') && call.method === 'GET') change(data) })
    await assert.rejects(state.run())
    assert.equal(state.calls.length, 2)
  })
}

for (const [name, field, value] of [
  ['wildcard origin', 'access-control-allow-origin', '*'],
  ['different origin', 'access-control-allow-origin', 'https://other.example.invalid'],
  ['missing GET method', 'access-control-allow-methods', 'POST, OPTIONS'],
  ['missing key header', 'access-control-allow-headers', 'Authorization'],
]) {
  test(name, async () => {
    const state = fixture((data, call) => {
      if (call.headers.Origin === frontendUrl) data.headers[field] = value
    })
    await assert.rejects(state.run())
    assert.equal(state.calls.length, 3)
  })
}

test('unrelated origin must not be allowed', async () => {
  const state = fixture((data, call) => {
    if (call.headers.Origin?.includes('unrelated')) data.headers['access-control-allow-origin'] = call.headers.Origin
  })
  await assert.rejects(state.run(), /Untrusted/)
})

test('malformed health JSON fails before receipt checks', async () => {
  let calls = 0
  await assert.rejects(verifyReplyRecovery({ apiUrl: 'https://api.example.invalid', frontendUrl,
    request: async () => { calls++; return new Response('not JSON', { status: 200 }) },
  }), /health JSON/)
  assert.equal(calls, 1)
})

test('non-200 health status and missing atomic capability fail closed', async () => {
  await assert.rejects(fixture((data) => { data.status = 503 }).run(), /health/)
  await assert.rejects(fixture((data) => { data.body.clinic_reply_atomic = 'true' }).run(), /capabilities/)
})

test('invalid frontend and timeout are rejected before requests', async () => {
  for (const options of [{ frontendUrl: 'https://user:secret@example.invalid' },
    { timeoutMs: 0 }, { timeoutMs: 60001 }, { timeoutMs: Infinity }]) {
    const state = fixture()
    await assert.rejects(state.run(options))
    assert.equal(state.calls.length, 0)
  }
})

for (const apiUrl of ['http://remote.example.invalid', 'https://user:secret@example.invalid',
  'https://example.invalid/api', 'https://example.invalid/?token=secret', 'https://example.invalid/#secret', 'file:///tmp/test']) {
  test('unsafe target rejected before requests: ' + apiUrl.split(/[?#]/)[0].replace('user:secret@', ''), async () => {
    const state = fixture()
    await assert.rejects(state.run({ apiUrl }))
    assert.equal(state.calls.length, 0)
  })
}

test('request errors are sanitized and never automatically retried', async () => {
  let calls = 0
  await assert.rejects(verifyReplyRecovery({ apiUrl: 'https://api.example.invalid', frontendUrl,
    request: async () => { calls++; throw new Error('private body secret') },
  }), (error) => !error.message.includes('secret') && /no write/.test(error.message))
  assert.equal(calls, 1)
})

test('real loopback HTTP fixture verifies the deployed protocol without mutations', async (t) => {
  const calls = []
  const server = createServer((req, res) => {
    calls.push({ method: req.method, authorization: req.headers.authorization, key: req.headers['idempotency-key'] })
    if (req.url === '/api/health') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ status: 'ok', clinic_reply_atomic: true, clinic_reply_retry_enabled: true }))
    } else if (req.method === 'GET') {
      res.writeHead(401, { 'cache-control': 'no-store' }); res.end('{}')
    } else {
      res.writeHead(200, req.headers.origin === frontendUrl ? {
        'access-control-allow-origin': frontendUrl,
        'access-control-allow-methods': 'GET, OPTIONS',
        'access-control-allow-headers': 'authorization, idempotency-key',
      } : {})
      res.end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections() }))
  const result = await verifyReplyRecovery({ apiUrl: `http://127.0.0.1:${server.address().port}`, frontendUrl })
  assert.equal(result.checks.length, 4)
  assert.deepEqual(calls.map(({ method }) => method), ['GET', 'GET', 'OPTIONS', 'OPTIONS'])
  assert.ok(calls.every((call) => !call.authorization && !call.key))
})

test('real HTTP redirect is not followed and never retried', async (t) => {
  let calls = 0
  const server = createServer((req, res) => {
    calls++
    res.writeHead(302, { location: '/redirect-target' }); res.end()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections() }))
  await assert.rejects(verifyReplyRecovery({ apiUrl: `http://127.0.0.1:${server.address().port}`, frontendUrl }), /no write/)
  assert.equal(calls, 1)
})
