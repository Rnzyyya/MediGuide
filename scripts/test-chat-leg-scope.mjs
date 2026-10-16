import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_leg_scope_challenge.json' with { type: 'json' }
import { legWarning } from '../src/services/chatLegWarning.js'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'

assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
assert.equal(new Set(challenge.cases.map(row => row.message)).size, 24)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cohort', 'expected', 'id', 'language', 'message'])
  assert.ok(['urgent', 'uncertain', 'emergency', null].includes(row.expected))
  test(`${row.id} ${row.cohort} ${row.language}`, () => {
    assert.equal(legWarning(row.message)?.outcome ?? null, row.expected)
    const result = reply(row.message, { preferred_language: row.language === 'filipino' ? 'filipino' : 'english' })
    if (row.expected === 'emergency') {
      assert.equal(result.isEmergency, true)
      assert.match(result.botReply, /911/)
    } else if (row.expected) {
      assert.equal(result.newState.safety_outcome, row.expected)
      assert.equal(result.isUrgent, true)
      assert.doesNotMatch(result.botReply, /chat-guidance-details/)
    } else {
      assert.notEqual(result.newState.safety_screened, 'leg_swelling')
      assert.notEqual(result.isEmergency, true)
    }
  })
}

test('uncertainty is retained through followups and language change without mutating the source', () => {
  const state = reply('My calf might be swollen').newState
  const saved = structuredClone(state)
  for (const message of ['What should I avoid?', 'When should I see a doctor?', 'Filipino please']) {
    const result = reply(message, state)
    assert.equal(result.newState.safety_outcome, 'uncertain')
    assert.equal(result.isUrgent, true)
    assert.match(result.botReply, /uncertain|Hindi tiyak/)
    assert.doesNotMatch(result.botReply, /chat-guidance-details/)
  }
  assert.deepEqual(state, saved)
})

test('hypothetical coordinated symptoms do not become facts, and cannot erase a preceding fact', () => {
  for (const message of ['What if my calf and wrist are swollen?', 'What if my wrist and calf are swollen?']) {
    assert.equal(legWarning(message), null)
  }
  assert.equal(legWarning('My calf is swollen and what if I get chest pain?')?.outcome, 'urgent')
  assert.equal(legWarning('My calf and wrist are swollen and what if I get chest pain?')?.outcome, 'urgent')
})

test('unresolved past symptoms stay conservative; new current facts are not masked by old resolution', () => {
  assert.equal(legWarning('My calf was swollen last year')?.outcome, 'urgent')
  assert.equal(legWarning('My calf was swollen last year but it is normal now and my thigh is swollen now')?.outcome, 'urgent')
  const state = reply('My calf might be swollen').newState
  assert.equal(reply('My calf is swollen now', state).newState.safety_outcome, 'urgent')
})

test('possible leg signs plus chest pain keep emergency precedence without waiting for fetch', async (t) => {
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?leg-scope-transport')
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected request') })
  const uncertain = await sendMessageToAPI('Hindi ko alam kung namamaga ang binti ko', { preferred_language: 'filipino' })
  assert.equal(uncertain.newState.safety_outcome, 'uncertain')
  const result = await sendMessageToAPI('Masakit ang dibdib ko', uncertain.newState)
  assert.equal(result.isEmergency, true)
  assert.equal(globalThis.fetch.mock.calls.length, 0)
})
