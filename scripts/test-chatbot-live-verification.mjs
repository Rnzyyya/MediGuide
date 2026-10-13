import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackOrthopedicReply } from '../src/services/chatEngine.js'
import { verifyChatbotLive } from './verify-chatbot-live.mjs'

function fixture(change = () => {}) {
  const calls = []
  const frontendUrl = 'https://synthetic.example.invalid'
  const request = async (url, init) => {
    calls.push({ url, ...init })
    const data = { status: 200, headers: { 'access-control-allow-origin': frontendUrl }, body: { status: 'ok', nlp_trained: true } }
    if (init.method === 'POST') {
      const input = JSON.parse(init.body)
      const result = fallbackOrthopedicReply(input.message, input.state)
      data.body = { reply: result.botReply, state: result.newState, is_emergency: Boolean(result.isEmergency) }
      data.headers['x-ratelimit-remaining'] = String(31 - calls.length)
    }
    change(data, { url, ...init })
    return new Response(JSON.stringify(data.body), data)
  }
  return { calls, run: (options = {}) => verifyChatbotLive({ apiUrl: 'https://api.example.invalid', frontendUrl, allowSynthetic: true, request, ...options }) }
}

test('hosted smoke is capped, credential-free, synthetic and only calls health/chat', async () => {
  const { run, calls } = fixture()
  const result = await run()
  assert.equal(result.turns, 15)
  assert.equal(result.cases.length, 6)
  assert.equal(result.clinicalValidation, false)
  assert.equal(result.exactDeploymentCommitVerified, false)
  assert.equal(result.hostedForcedFallbackVerified, false)
  assert.equal(calls.length, 16)
  assert.equal(calls[0].method, 'GET')
  for (const call of calls) {
    assert.equal(call.credentials, 'omit')
    assert.equal(call.redirect, 'error')
    assert.equal(call.cache, 'no-store')
    assert.equal(call.headers.Authorization, undefined)
    assert.ok(call.signal instanceof AbortSignal)
    assert.ok(['/api/health', '/api/chat'].includes(new URL(call.url).pathname))
    if (call.body) assert.deepEqual(Object.keys(JSON.parse(call.body)).sort(), ['message', 'state'])
  }
})

test('synthetic opt-in, safe origins and bounded timeouts are checked before traffic', async () => {
  for (const options of [{ allowSynthetic: false }, { allowSynthetic: 'true' }, { apiUrl: 'https://user:secret@example.invalid' },
    { apiUrl: 'https://api.example.invalid/path' }, { apiUrl: 'http://remote.example.invalid' },
    { frontendUrl: 'https://example.invalid/?secret=test' }, { timeoutMs: 0 }, { timeoutMs: 120001 }]) {
    const { run, calls } = fixture()
    await assert.rejects(run(options))
    assert.equal(calls.length, 0)
  }
})

test('an exhausted budget stops the remaining cases rather than waiting or retrying', async () => {
  const { run, calls } = fixture((data, call) => {
    if (call.method === 'POST') data.headers['x-ratelimit-remaining'] = '2'
  })
  await assert.rejects(run(), /budget/)
  assert.equal(calls.length, 2)
})

test('HTTP 429 or unavailable service stops without retry', async () => {
  for (const status of [429, 503]) {
    const { run, calls } = fixture((data, call) => { if (call.method === 'POST') data.status = status })
    await assert.rejects(run(), new RegExp(`HTTP ${status}`))
    assert.equal(calls.length, 2)
  }
})

test('wrong CORS, stale behavior and malformed response shapes fail closed', async () => {
  for (const change of [
    (data) => { data.headers['access-control-allow-origin'] = '*' },
    (data) => { data.body.state.stage = 'STALE' },
    (data) => { delete data.body.is_emergency },
    (data) => { data.body.state = null },
    (data) => { data.body.state.affected_body_parts = false },
    (data) => { data.headers['x-ratelimit-remaining'] = 'bad' },
    (data) => { data.headers['x-ratelimit-remaining'] = '9007199254740992' },
  ]) {
    const { run, calls } = fixture((data, call) => { if (call.method === 'POST') change(data) })
    await assert.rejects(run())
    assert.equal(calls.length, 2)
  }
})

test('untrained API stops before synthetic chat calls', async () => {
  const { run, calls } = fixture((data, call) => { if (call.method === 'GET') data.body.nlp_trained = false })
  await assert.rejects(run(), /health/)
  assert.equal(calls.length, 1)
})

test('transport and malformed JSON errors are sanitized and never retried', async () => {
  let calls = 0
  const options = { apiUrl: 'https://api.example.invalid', frontendUrl: 'https://synthetic.example.invalid', allowSynthetic: true }
  await assert.rejects(verifyChatbotLive({ ...options, request: async () => { calls++; throw new Error('private secret') } }),
    (error) => !error.message.includes('secret') && /without retry/.test(error.message))
  assert.equal(calls, 1)
  await assert.rejects(verifyChatbotLive({ ...options, request: async () => new Response('not JSON', {
    headers: { 'access-control-allow-origin': options.frontendUrl },
  }) }), /Malformed/)
})
