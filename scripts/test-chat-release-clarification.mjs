import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_release_clarification_cases.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { locationReferenceTurn } from '../src/services/chatLocationReference.js'

assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 12)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 12)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cue', 'id', 'language', 'report', 'seed'])
  test(`${row.id} complex prior symptoms request current facts without transferring them`, () => {
    let state = reply(row.seed, { preferred_language: row.language }).newState
    const saved = structuredClone(state), question = reply(row.cue, state)
    assert.deepEqual(state, saved)
    assert.equal(question.newState.stage, 'ASK_SYMPTOMS')
    assert.equal(question.newState.reference_required, true)
    assert.equal(question.newState.original_message, 'knee')
    assert.deepEqual(question.newState.affected_body_parts, ['knee'])
    assert.equal(question.newState.language, row.language)
    for (const field of ['severity', 'duration', 'side', 'symptoms', 'care_category', 'area_reports', 'area_flow', 'location_reference']) {
      assert.equal(question.newState[field], undefined)
    }
    assert.equal(Boolean(question.isUrgent || question.isEmergency || question.navigateTo), false)
    assert.doesNotMatch(question.botReply, /chat-assessment-summary|chat-guidance-details/)
    assert.match(question.botReply, /current symptom|kasalukuyang sintomas/)
    state = reply(row.report, question.newState).newState
    assert.equal(state.stage, 'GUIDANCE')
    assert.equal(state.severity, 'moderate')
    assert.equal(state.duration, 'acute')
    assert.equal(state.side, 'left')
    assert.deepEqual(state.affected_body_parts, ['knee'])
    assert.doesNotMatch(state.original_message, /stiff|naninigas|wrist|pulso|3\/10|6\/10|week|linggo/)
    assert.equal(state.reference_required, undefined)
  })
}

const source = () => reply(challenge.cases[0].seed, { preferred_language: 'english' }).newState
const question = () => reply(challenge.cases[0].cue, source()).newState

test('release clarification keeps strict history bounds and does not consume unsupported contexts', () => {
  for (const original_message of [null, {}, '', 'x'.repeat(201), 'my wrist is ordinary',
    'what if my wrist hurts', 'my wrist and ankle hurt', 'my left knee hurts and is stiff']) {
    assert.equal(locationReferenceTurn(challenge.cases[0].cue, { ...source(), original_message }), null)
  }
  for (const patch of [{ focus_required: true }, { reference_required: true }, { area_reports: { reports: [] } },
    { area_flow: { phase: 'active' } }, { stage: 'DONE' }]) {
    assert.equal(locationReferenceTurn(challenge.cases[0].cue, { ...source(), ...patch }), null)
  }
})

test('raw, candidate and retained safety precede release clarification', () => {
  const swollen = reply('My right wrist is swollen 4/10 for two days').newState
  for (const cue of challenge.cases.map(row => row.cue)) {
    assert.equal(reply(cue + '; I cannot breathe', source()).isEmergency, true)
    assert.equal(reply(cue, swollen).newState.stage, 'ASK_SAFETY')
    assert.equal(reply(cue, reply('not sure', swollen).newState).isUrgent, true)
  }
  const candidate = reply('It moved to my left knee and is numb 4/10 today', source())
  assert.equal(candidate.newState.stage, 'ASK_SAFETY')
  assert.doesNotMatch(candidate.newState.original_message, /wrist|stiff/)
})

test('release clarification reuses bounded language and retry handling without adopting supplied state fields', () => {
  const pending = { ...question(), severity: 'mild', duration: 'days', side: 'right' }
  let state = reply('Filipino please', pending).newState
  assert.equal(state.language, 'filipino')
  assert.equal(state.reference_required, true)
  for (const field of ['severity', 'duration', 'side']) assert.equal(state[field], undefined)
  state = reply('4/10', state).newState
  assert.equal(state.reference_clarifications, 1)
  state = reply('5/10', state).newState
  assert.equal(state.stage, 'ASK_SYMPTOMS')
  assert.equal(state.reference_required, undefined)
  assert.equal(state.original_message, undefined)
})

test('release clarification works on an API outage and does not resend during cooldown', async t => {
  t.mock.method(console, 'info', () => {})
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  let requests = 0
  t.mock.method(globalThis, 'fetch', async () => { requests++; throw new Error('Synthetic outage') })
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?release-clarification-outage')
  let result = await sendMessageToAPI(challenge.cases[0].cue, source())
  assert.equal(result.source, 'fallback')
  assert.equal(result.newState.reference_required, true)
  result = await sendMessageToAPI(challenge.cases[0].report, result.newState)
  assert.equal(result.newState.stage, 'GUIDANCE')
  assert.equal(result.newState.severity, 'moderate')
  assert.equal(result.newState.duration, 'acute')
  assert.equal(requests, 1)
})
