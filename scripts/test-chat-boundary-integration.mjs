import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_boundary_integration.json' with { type: 'json' }
import { validateIntegrationChallenge, integrationFailures } from './chat-integration-checks.mjs'
import { fallbackOrthopedicReply } from '../src/services/chatEngine.js'
import { verifyChatIntegration } from './verify-chat-integration.mjs'

validateIntegrationChallenge(challenge)
for (const row of challenge.cases) test(`${row.id} definition/diagnosis/medicine conversation`, () => {
  let state = { preferred_language: row.language }
  for (const [index, turn] of row.turns.entries()) {
    const saved = structuredClone(state)
    const result = fallbackOrthopedicReply(turn.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, turn.expect), [], `turn ${index + 1}`)
    state = result.newState
  }
})

test('boundary suite rejects arbitrary suite names before HTTP', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected HTTP') })
  await assert.rejects(verifyChatIntegration('http://127.0.0.1:5202', 'english', '../../live'), /declared synthetic suite/)
})

test('new challenge keeps required expectations and known transports', () => {
  for (const edit of [data => { data.cases[0].turns[0].expect = {} },
    data => { data.cases[0].turns[0].expect.diagnsois = 'arthritis' },
    data => { data.cases[0].turns[0].transport = 'production' },
    data => { data.cases[1].id = data.cases[0].id }]) {
    const invalid = structuredClone(challenge)
    edit(invalid)
    assert.throws(() => validateIntegrationChallenge(invalid))
  }
})
