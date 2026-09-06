import assert from 'node:assert/strict'
import test from 'node:test'
import cases from '../backend/data/chat_conversation_cases.json' with { type: 'json' }
import { fallbackOrthopedicReply, sendMessageToAPI } from '../src/services/chatEngine.js'

for (const scenario of cases) {
  test(scenario.name, () => {
    let state = null
    for (const turn of scenario.turns) {
      const result = fallbackOrthopedicReply(turn.text, state)
      state = result.newState
      assert.equal(state.stage, turn.stage, turn.text)
      for (const field of ['side', 'severity', 'duration', 'language', 'severity_uncertain', 'duration_uncertain']) {
        if (turn[field]) assert.equal(state[field], turn[field], turn.text)
      }
      if (turn.body) assert.ok(state.affected_body_parts.includes(turn.body), turn.text)
      if (turn.category) assert.equal(state.care_category, turn.category, turn.text)
      if ('emergency' in turn) assert.equal(Boolean(result.isEmergency), turn.emergency)
    }
  })
}

test('backend state can finish locally', () => {
  const result = fallbackOrthopedicReply('3 days', { stage: 'ASK_DURATION', original_message: 'My knee hurts', severity: 'moderate', symptoms: ['knee pain'], care_category: 'joint' })
  assert.equal(result.newState.stage, 'GUIDANCE')
  assert.ok(result.newState.affected_body_parts.includes('knee'))
})

test('emergency does not wait for the network', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = () => { throw new Error('Must not contact network') }
  try {
    const result = await sendMessageToAPI('I cannot breathe')
    assert.equal(result.isEmergency, true)
  } finally { globalThis.fetch = originalFetch }
})
