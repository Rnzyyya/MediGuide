import assert from 'node:assert/strict'
import test from 'node:test'

let sequence = 0
async function engine(t) {
  t.mock.method(console, 'info', () => {})
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  return import(`../src/services/chatEngine.js?transport=${++sequence}`)
}

function apiReply(result) {
  return { reply: result.botReply, state: result.newState, chips: result.showChips || [], navigate_to: result.navigateTo || null, is_emergency: Boolean(result.isEmergency) }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
}

test('English API failure preserves severity/onset through cooldown and recovery', async (t) => {
  const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls++
    assert.equal(new URL(url).pathname, '/api/chat')
    const input = JSON.parse(init.body)
    if (calls === 2) return json({}, 503)
    return json(apiReply(fallbackOrthopedicReply(input.message, input.state)))
  })
  let result = await sendMessageToAPI('My left knee hurts 5/10 for five days.')
  assert.equal(result.source, 'flask')
  result = await sendMessageToAPI('Less painful now', result.newState)
  assert.equal(result.source, 'fallback')
  assert.equal(result.newState.stage, 'ASK_SEVERITY')
  assert.equal(result.newState.duration, 'days')
  result = await sendMessageToAPI('2', result.newState)
  assert.equal(result.source, 'fallback')
  assert.equal(result.newState.severity, 'mild')
  assert.equal(result.newState.side, 'left')
  assert.deepEqual(result.newState.affected_body_parts, ['knee'])
  assert.equal(calls, 2)
  t.mock.timers.tick(30001)
  result = await sendMessageToAPI('What should I avoid?', result.newState)
  assert.equal(result.source, 'flask')
  assert.equal(result.newState.duration, 'days')
  assert.equal(result.newState.severity, 'mild')
  assert.equal(calls, 3)
})

test('Filipino network loss preserves preference, body, side and original onset', async (t) => {
  const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    if (++calls === 2) throw new TypeError('Synthetic disconnected network')
    const input = JSON.parse(init.body)
    return json(apiReply(fallbackOrthopedicReply(input.message, input.state)))
  })
  let result = await sendMessageToAPI('Masakit kaliwang tuhod ko 5/10 limang araw na.', { preferred_language: 'filipino' })
  assert.equal(result.source, 'flask')
  result = await sendMessageToAPI('Mas mahina ang sakit ngayon', result.newState)
  assert.equal(result.source, 'fallback')
  assert.equal(result.newState.stage, 'ASK_SEVERITY')
  result = await sendMessageToAPI('dalawa', result.newState)
  assert.equal(result.newState.severity, 'mild')
  assert.equal(result.newState.duration, 'days')
  assert.equal(result.newState.side, 'left')
  assert.equal(result.newState.language, 'filipino')
  assert.equal(result.newState.preferred_language, 'filipino')
  assert.deepEqual(result.newState.affected_body_parts, ['knee'])
  assert.equal(calls, 2)
})

test('timeout aborts once then uses local guidance without an automatic resend', async (t) => {
  const { sendMessageToAPI } = await engine(t)
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  let calls = 0
  let signal
  t.mock.method(globalThis, 'fetch', (_, init) => {
    calls++
    signal = init.signal
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true }))
  })
  const pending = sendMessageToAPI('My right shoulder hurts 5/10 for six days.')
  t.mock.timers.tick(3500)
  const result = await pending
  assert.equal(signal.aborted, true)
  assert.equal(result.source, 'fallback')
  assert.equal(result.newState.stage, 'GUIDANCE')
  await sendMessageToAPI('What should I avoid?', result.newState)
  assert.equal(calls, 1)
})

test('a response body that finishes after the deadline cannot replace local state', async (t) => {
  const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  const message = 'My right shoulder hurts 5/10 for six days.'
  const safe = fallbackOrthopedicReply(message)
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: () => new Promise((resolve) => setTimeout(() => resolve({ ...apiReply(safe), reply: 'Late response should not be used' }), 5000)),
  }))
  const pending = sendMessageToAPI(message)
  await Promise.resolve()
  t.mock.timers.tick(5000)
  const result = await pending
  assert.equal(result.source, 'fallback')
  assert.equal(result.botReply, safe.botReply)
})

test('fallback diagnostics do not echo malformed responses or transport details', async (t) => {
  const { sendMessageToAPI } = await engine(t)
  const messages = []
  t.mock.method(console, 'info', (...args) => messages.push(args.join(' ')))
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('synthetic-password-private-transcript') })
  assert.equal((await sendMessageToAPI('My knee hurts 5/10 for five days.')).source, 'fallback')
  assert.equal(messages.length, 1)
  assert.doesNotMatch(messages.join(' '), /synthetic-password|private-transcript/)
})

test('browser-offline flow never requests the API', async (t) => {
  const { sendMessageToAPI } = await engine(t)
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: false } })
  t.after(() => descriptor ? Object.defineProperty(globalThis, 'navigator', descriptor) : delete globalThis.navigator)
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; throw new Error('No network expected') })
  const result = await sendMessageToAPI('Masakit kanang balikat ko 5/10 limang araw na.')
  assert.equal(result.source, 'fallback')
  assert.equal(result.newState.language, 'filipino')
  assert.equal(calls, 0)
})

test('English and Filipino raw warning signs bypass even an apparently healthy API', async (t) => {
  const { sendMessageToAPI } = await engine(t)
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; return json({}) })
  for (const text of ['My chest hurts and I cannot breathe', 'Masakit ang dibdib ko at hirap akong huminga']) {
    const result = await sendMessageToAPI(text)
    assert.equal(result.source, 'fallback')
    assert.equal(result.isEmergency, true)
  }
  assert.equal(calls, 0)
})

test('retained urgent screens cannot be downgraded by failure or apparent recovery', async (t) => {
  const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; throw new Error('Must not wait for network') })
  for (const [description, yes, update] of [
    ['My right knee has pain and swelling 5/10 for five days.', 'Yes', 'The pain is less now, 2/10'],
    ['May sakit at pamamaga sa kanang tuhod ko 5/10 limang araw na.', 'Oo', 'Mas mahina ang sakit ngayon 2/10'],
  ]) {
    const pending = fallbackOrthopedicReply(description).newState
    const urgent = await sendMessageToAPI(yes, pending)
    assert.equal(urgent.newState.safety_outcome, 'urgent')
    const result = await sendMessageToAPI(update, urgent.newState)
    assert.equal(result.newState.safety_outcome, 'urgent')
    assert.equal(result.source, 'fallback')
    assert.equal(result.isUrgent, true)
  }
  assert.equal(calls, 0)
})

test('pending warning-screen context survives a failed API request', async (t) => {
  const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
  t.mock.method(globalThis, 'fetch', async () => json({}, 503))
  const state = fallbackOrthopedicReply('My right knee is swollen 5/10 for five days.').newState
  const result = await sendMessageToAPI('Less painful now', state)
  assert.equal(result.source, 'fallback')
  assert.equal(result.newState.stage, 'ASK_SAFETY')
  assert.equal(result.newState.safety_screen, 'joint_infection')
})

test('invalid JSON and server errors each enter cooldown without losing the user turn', async (t) => {
  for (const mode of ['json', 429, 503]) {
    const { sendMessageToAPI } = await engine(t)
    let calls = 0
    t.mock.method(globalThis, 'fetch', async () => {
      calls++
      return mode === 'json' ? new Response('not JSON') : json({}, mode)
    })
    const result = await sendMessageToAPI('My left elbow hurts 5/10 for five days.')
    assert.equal(result.source, 'fallback')
    assert.equal(result.newState.stage, 'GUIDANCE')
    assert.equal(result.newState.side, 'left')
    await sendMessageToAPI('What can I do?', result.newState)
    assert.equal(calls, 1)
    t.mock.restoreAll()
  }
})

const invalidPayloads = {
  'missing reply and state': {},
  'null state': { state: null },
  'array state': { state: [] },
  'unknown stage': { state: { schema_version: 1, stage: 'BROKEN', language: 'english' } },
  'unknown schema': { state: { schema_version: 99, stage: 'GUIDANCE', language: 'english' } },
  'missing language': { state: { schema_version: 1, stage: 'GUIDANCE' } },
  'blank reply': { reply: '   ' },
  'non-string reply': { reply: 123 },
  'nonboolean warning': { is_emergency: 'false' },
  'non-array chips': { chips: 'click this' },
  'unsafe navigation': { navigate_to: 'https://example.invalid/secret' },
}

for (const [name, update] of Object.entries(invalidPayloads)) {
  test(`malformed successful response uses local state: ${name}`, async (t) => {
    const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
    const message = 'My left knee hurts 5/10 for five days.'
    const safe = fallbackOrthopedicReply(message)
    const payload = name === 'missing reply and state' ? {} : { ...apiReply(safe), ...update }
    let calls = 0
    t.mock.method(globalThis, 'fetch', async () => { calls++; return json(payload) })
    const result = await sendMessageToAPI(message)
    assert.equal(result.source, 'fallback')
    assert.deepEqual(result.newState, safe.newState)
    assert.equal(result.botReply, safe.botReply)
    await sendMessageToAPI('What should I avoid?', result.newState)
    assert.equal(calls, 1)
  })
}
