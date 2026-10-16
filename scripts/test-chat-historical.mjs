import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_historical_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { historicalResolution } from '../src/services/chatResolution.js'

assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
assert.equal(new Set(challenge.cases.map(row => row.message)).size, 24)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['expected', 'id', 'language', 'message'])
  assert.ok(['historical', 'active', 'urgent', 'emergency'].includes(row.expected))
  test(`${row.id} ${row.language} ${row.expected}`, () => {
    const language = row.language === 'filipino' ? 'filipino' : 'english'
    const result = reply(row.message, { preferred_language: language })
    if (row.expected === 'historical') {
      assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
      assert.match(result.botReply, language === 'filipino' ? /kasalukuyang sintomas/ : /symptoms.*now/)
      assert.match(result.botReply, /medical clearance/)
      for (const key of ['original_message', 'severity', 'duration', 'side', 'affected_body_parts', 'care_category']) {
        assert.equal(result.newState[key], undefined, key)
      }
      assert.notEqual(result.isEmergency, true)
      assert.notEqual(result.isUrgent, true)
      assert.doesNotMatch(result.botReply, /chat-guidance-details|0 to 10|0 hanggang 10/)
    } else if (row.expected === 'emergency') {
      assert.equal(result.isEmergency, true)
      assert.match(result.botReply, /911/)
    } else if (row.expected === 'urgent') {
      assert.equal(result.isUrgent, true)
    } else {
      assert.notEqual(result.newState.stage, 'ASK_SYMPTOMS')
      assert.doesNotMatch(result.botReply, /historical-only|past symptom report|nakaraang sintomas/)
    }
  })
}

test('bounded historical grammar requires an explicit remote report and affirmative resolution', () => {
  for (const text of [
    'What if my calf was swollen last year but it is normal now',
    'My calf was swollen last year but it is normal now?',
    'My calf was swollen yesterday but it is normal now',
    'My calf was swollen last year but maybe it is normal now',
    'My calf was swollen last year but it is not normal now',
    'My calf was swollen last year', 'I feel normal now',
    `${' '.repeat(2001)}My calf was swollen last year but it is normal now`,
  ]) assert.equal(historicalResolution(text), null, text)
})

test('a historical-only report clears old details without mutation and a new concern starts fresh', () => {
  const state = reply('My right wrist hurts 7/10 for two weeks', { preferred_language: 'filipino' }).newState
  const saved = structuredClone(state)
  const result = reply('My wrist hurt last year pero wala na ngayon', state)
  assert.deepEqual(result.newState, { schema_version: 1, stage: 'ASK_SYMPTOMS', language: 'filipino', preferred_language: 'filipino' })
  assert.deepEqual(state, saved)
  const next = reply('My left elbow hurts', result.newState)
  assert.equal(next.newState.stage, 'ASK_SEVERITY')
  assert.deepEqual(next.newState.affected_body_parts, ['elbow'])
  assert.equal(next.newState.side, 'left')
  assert.equal(next.newState.severity, undefined)
  assert.equal(next.newState.duration, undefined)
})

test('historical wording cannot dismiss a pending, urgent or uncertain safety screen', () => {
  const pending = reply('My knee is swollen 5/10 for three days').newState
  const history = 'My knee hurt a year ago but it is normal now'
  assert.equal(reply(history, pending).newState.stage, 'ASK_SAFETY')
  for (const answer of ['yes', 'not sure']) {
    const state = reply(answer, pending).newState
    const result = reply(history, state)
    assert.match(result.botReply, /today/)
    assert.equal(result.newState.safety_outcome, answer === 'yes' ? 'urgent' : 'uncertain')
  }
  const retained = reply('My calf might be swollen').newState
  assert.equal(reply('My calf was swollen last year but it is normal now', retained).newState.safety_outcome, 'uncertain')
})

test('a current remainder cannot inherit old body parts, scores or onset', () => {
  const state = reply('My right wrist hurts 7/10 for two weeks').newState
  const result = reply('My wrist hurt last year pero okay na ngayon and my left elbow hurts', state)
  assert.equal(result.newState.stage, 'ASK_SEVERITY')
  assert.deepEqual(result.newState.affected_body_parts, ['elbow'])
  assert.equal(result.newState.severity, undefined)
  assert.equal(result.newState.duration, undefined)
  assert.equal(result.newState.side, 'left')
  assert.doesNotMatch(result.newState.original_message, /wrist|last year|7\/10|two weeks/)
})

test('a resolution question and a new medical warning are never discarded as a cleared history', () => {
  assert.equal(historicalResolution('My calf was swollen last year but it is normal now. Is it safe?'), null)
  const result = reply('My wrist hurt last year but it is fine now. My calf is swollen')
  assert.equal(result.isUrgent, true)
  assert.equal(reply('My wrist hurt last year but it is fine now. I cannot breathe').isEmergency, true)
})

test('historical conversation still works after an API failure without reusing old details', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(console, 'info', () => {})
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?historical-transport')
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 503 }))
  const result = await sendMessageToAPI('Masakit ang tuhod ko dati pero normal na ngayon', { preferred_language: 'filipino' })
  assert.equal(result.source, 'fallback')
  assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
  assert.match(result.botReply, /kasalukuyang sintomas/)
  const next = await sendMessageToAPI('My elbow hurts', result.newState)
  assert.deepEqual(next.newState.affected_body_parts, ['elbow'])
  assert.equal(next.newState.severity, undefined)
  assert.equal(globalThis.fetch.mock.calls.length, 1)
})
