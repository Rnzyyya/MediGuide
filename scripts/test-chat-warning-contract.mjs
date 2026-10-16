import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import matrix from '../backend/data/chat_warning_transport_cases.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'

assert.equal(matrix.cases.length, 24)
assert.equal(new Set(matrix.cases.map(row => row.id)).size, 24)
for (const row of matrix.cases) {
  test(`${row.id}: selected warning has immediate-handling metadata`, () => {
    let result = reply(row.message, { preferred_language: row.language })
    if (row.answer) result = reply(row.answer, result.newState)
    if (row.expected === 'emergency') {
      assert.equal(result.isEmergency, true)
      assert.match(result.botReply, /911/)
    } else {
      if (row.answer || row.expected === 'uncertain') assert.equal(result.newState.safety_outcome, row.expected)
      assert.equal(result.isEmergency, false)
      assert.equal(result.isUrgent, true)
      assert.match(result.botReply, /today|ngayong araw/)
    }
  })
}

test('warning reply content, state and controls retain the pre-fix fingerprint', () => {
  const rows = matrix.cases.map(row => {
    let result = reply(row.message, { preferred_language: row.language })
    if (row.answer) result = reply(row.answer, result.newState)
    return { reply: result.botReply, state: result.newState, chips: result.showChips || [], navigate: result.navigateTo || null }
  })
  assert.equal(createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
    'f7a3af7081e7c99c1fb0baa0b29a6e454f9205c79a1a13a2f9075ce7714d2d34')
})

test('all selected warnings and retained uncertain followups bypass requests and timeout timers', async (t) => {
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?warning-bypass')
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Warning must not reach the network') })
  t.mock.method(globalThis, 'setTimeout')
  for (const row of matrix.cases) {
    const state = row.answer ? reply(row.message, { preferred_language: row.language }).newState : { preferred_language: row.language }
    const result = await sendMessageToAPI(row.answer || row.message, state)
    assert.equal(result.source, 'fallback', row.id)
    assert.equal(result.isEmergency === true, row.expected === 'emergency', row.id)
    assert.equal(result.isUrgent === true, row.expected !== 'emergency', row.id)
    if (row.expected === 'uncertain') {
      for (const followup of [row.language === 'filipino' ? 'Ano ang dapat kong iwasan?' : 'What should I avoid?', 'English please', 'Filipino please']) {
        const next = await sendMessageToAPI(followup, result.newState)
        assert.equal(next.isUrgent, true)
        assert.equal(next.newState.safety_outcome, 'uncertain')
      }
    }
  }
  assert.equal(globalThis.fetch.mock.calls.length, 0)
  assert.equal(globalThis.setTimeout.mock.calls.length, 0)
})

test('a pending screen or a negative answer is not made urgent by metadata changes', async (t) => {
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?warning-controls')
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    const input = JSON.parse(init.body)
    const result = reply(input.message, input.state)
    return new Response(JSON.stringify({ reply: result.botReply, state: result.newState, chips: result.showChips,
      is_emergency: false, is_urgent: false }), { headers: { 'Content-Type': 'application/json' } })
  })
  const pending = await sendMessageToAPI('My knee is swollen 5/10 for three days')
  assert.equal(pending.newState.stage, 'ASK_SAFETY')
  assert.equal(pending.source, 'flask')
  assert.equal(pending.isUrgent, false)
  const result = await sendMessageToAPI('No', pending.newState)
  assert.equal(result.newState.safety_outcome, 'clear')
  assert.equal(result.isUrgent, false)
  assert.equal(globalThis.fetch.mock.calls.length, 2)
})

test('API urgency is preserved, older omission is compatible, and nonboolean urgency is rejected', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(console, 'info', () => {})
  for (const [index, flag] of [true, false, undefined, 'false', 1, null].entries()) {
    const { sendMessageToAPI } = await import(`../src/services/chatEngine.js?warning-payload=${index}`)
    const safe = reply('My wrist hurts 3/10 for three days')
    t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
      reply: 'Synthetic API contract response', state: safe.newState, chips: [], is_emergency: false,
      ...(flag === undefined ? {} : { is_urgent: flag }),
    }), { headers: { 'Content-Type': 'application/json' } }))
    const result = await sendMessageToAPI('My wrist hurts 3/10 for three days')
    const valid = flag === undefined || typeof flag === 'boolean'
    assert.equal(result.source, valid ? 'flask' : 'fallback')
    assert.equal(result.isUrgent === true, flag === true)
    assert.equal(result.botReply === 'Synthetic API contract response', valid)
  }
})

test('a canceled warning turn is still canceled without a request', async (t) => {
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?warning-aborted')
  t.mock.method(globalThis, 'fetch', () => { throw new Error('No request expected') })
  const controller = new AbortController()
  controller.abort()
  const state = reply('My back hurts 5/10 for three days').newState
  await assert.rejects(sendMessageToAPI("I'm not sure", state, { signal: controller.signal }), { name: 'AbortError' })
  assert.equal(globalThis.fetch.mock.calls.length, 0)
})

test('new emergency facts take precedence and a distinct routine concern starts fresh without source mutation', () => {
  const state = reply("I'm not sure", reply('My knee is swollen 5/10 for three days').newState).newState
  const saved = structuredClone(state)
  assert.equal(reply('I cannot breathe', state).isEmergency, true)
  const next = reply('My wrist hurts', state)
  assert.notEqual(next.isUrgent, true)
  assert.deepEqual(next.newState.affected_body_parts, ['wrist'])
  assert.equal(next.newState.severity, undefined)
  assert.equal(next.newState.duration, undefined)
  assert.deepEqual(state, saved)
})
