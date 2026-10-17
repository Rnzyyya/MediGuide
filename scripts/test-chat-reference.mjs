import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_reference_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { partialReference } from '../src/services/chatReference.js'

assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const language of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.input_language === language).length, 8)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['id', 'input_language', 'language', 'message', 'mode', 'parts', 'setup'])
  assert.ok(['reference', 'explicit', 'warning'].includes(row.mode))
  test(`${row.id} ${row.input_language} ${row.mode}`, () => {
    let state = { preferred_language: row.language }
    for (const message of row.setup) state = reply(message, state).newState
    const saved = structuredClone(state)
    const result = reply(row.message, state)
    assert.deepEqual(state, saved)
    assert.equal(result.newState.language, row.language)
    assert.deepEqual([...(result.newState.affected_body_parts || [])].sort(), [...row.parts].sort())
    assert.notEqual(result.isEmergency, true)
    if (row.mode === 'reference') {
      assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
      assert.equal(result.newState.reference_required, true)
      for (const field of ['severity', 'duration', 'side', 'symptoms', 'care_category', 'safety_outcome']) assert.equal(result.newState[field], undefined, field)
      assert.match(result.botReply, /left|kaliwa/)
      assert.doesNotMatch(result.botReply, /chat-assessment-summary/)
      assert.notEqual(result.isUrgent, true)
    } else if (row.mode === 'explicit') {
      assert.equal(result.newState.stage, 'GUIDANCE')
      assert.equal(result.newState.side, 'left')
      assert.equal(result.newState.severity, 'moderate')
      assert.equal(result.newState.duration, 'days')
      assert.equal(result.newState.reference_required, undefined)
    } else {
      assert.equal(result.isUrgent, true)
      assert.equal(result.newState.safety_outcome, 'uncertain')
      assert.equal(result.newState.reference_required, undefined)
      assert.match(result.botReply, /today|ngayong araw/)
    }
  })
}

test('finite reference grammar excludes selected idioms, denials, unrelated other words and oversized inputs', () => {
  for (const message of ['On the other hand, my knee hurts', 'Sa kabilang banda masakit ang tuhod',
    'not the other knee', 'hindi ang kabilang tuhod', 'my other appointment is tomorrow',
    'another question', `${' '.repeat(2001)}the other knee hurts`]) assert.equal(partialReference(message), false, message)
  for (const message of ['my opposite wrist hurts', 'yung kabila', 'the other side']) assert.equal(partialReference(message), true, message)
})

test('explicit body and side selection asks fresh symptoms, intensity and onset', () => {
  const old = reply('My right knee hurts 5/10 for three days').newState
  const saved = structuredClone(old)
  const question = reply('The other one hurts', old)
  assert.deepEqual(old, saved)
  assert.deepEqual(question.showChips, ['Left Knee', 'Right Knee'])
  const named = reply('Left knee', question.newState).newState
  assert.equal(named.stage, 'ASK_SYMPTOMS')
  assert.equal(named.reference_required, undefined)
  assert.equal(named.side, 'left')
  assert.deepEqual(named.affected_body_parts, ['knee'])
  assert.doesNotMatch(named.original_message, /right|5\/10|three days/)
  const symptom = reply('Pain', named).newState
  assert.equal(symptom.stage, 'ASK_SEVERITY')
  assert.equal(symptom.duration, undefined)
  const score = reply('3', symptom).newState
  assert.equal(score.stage, 'ASK_DURATION')
  assert.equal(score.duration, undefined)
})

test('language changes preserve reference budget and a side-only answer cannot confirm a body', () => {
  const initial = reply('Yung kabila').newState
  const switched = reply('English please', initial).newState
  assert.equal(switched.reference_required, true)
  assert.equal(switched.reference_clarifications, undefined)
  const partial = reply('left', switched).newState
  assert.equal(partial.reference_required, true)
  assert.equal(partial.reference_clarifications, 1)
  assert.equal(partial.side, undefined)
  const switchedBack = reply('Filipino please', partial).newState
  assert.equal(switchedBack.reference_clarifications, 1)
  const stopped = reply('hindi ko alam', switchedBack)
  assert.equal(stopped.newState.reference_required, undefined)
  assert.match(stopped.botReply, /Hindi ko matukoy/)
})

test('repeated references are bounded, booleans do not exhaust the counter, and restart clears hints', () => {
  const initial = reply('The other knee hurts').newState
  const first = reply('the other one', { ...initial, reference_clarifications: true }).newState
  assert.equal(first.reference_required, true)
  assert.equal(first.reference_clarifications, 1)
  assert.equal(reply('the other one', first).newState.reference_required, undefined)
  const reset = reply('Start over', initial).newState
  for (const field of ['reference_required', 'reference_clarifications', 'original_message']) assert.equal(reset[field], undefined)
})

test('recurrence, trend and resolution cannot substitute for explicit reference confirmation', () => {
  const initial = reply('The other knee hurts', reply('My right knee hurts 5/10 for three days').newState).newState
  for (const message of ['It came back', 'It is getting worse', 'It is gone now']) {
    const result = reply(message, initial)
    assert.equal(result.newState.reference_required, true, message)
    assert.equal(result.newState.severity, undefined)
    assert.equal(result.newState.duration, undefined)
  }
})

test('pending, urgent, current medical and leg warnings precede reference clarification', () => {
  const pending = reply('My knee is swollen 5/10 for three days').newState
  assert.equal(reply('The other knee hurts', pending).newState.stage, 'ASK_SAFETY')
  const urgent = reply('yes', pending).newState
  assert.equal(reply('The other knee hurts', urgent).isUrgent, true)
  const initial = reply('The other knee hurts').newState
  assert.equal(reply('I cannot breathe', initial).isEmergency, true)
  assert.equal(reply('My calf is swollen', initial).isUrgent, true)
})

test('fresh explicit details are accepted but alternative sides do not silently select the last match', () => {
  const initial = reply('The other knee hurts', reply('My right knee hurts 7/10 for two weeks').newState).newState
  const result = reply('My left wrist hurts 4/10 for three days', initial).newState
  assert.deepEqual(result.affected_body_parts, ['wrist'])
  assert.equal(result.side, 'left')
  assert.equal(result.severity, 'moderate')
  assert.equal(result.duration, 'days')
  assert.doesNotMatch(result.original_message, /knee|7\/10|two weeks/)
  const ambiguous = reply('My left or right knee hurts', initial).newState
  assert.equal(ambiguous.reference_required, true)
  assert.equal(ambiguous.side, undefined)
  assert.equal(reply('Both knees hurt', initial).newState.side, 'both')
})

test('retained warning skips fetch before the first outage and fallback reference recovery starts fresh', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(console, 'info', () => {})
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?reference-transport')
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 503 }))
  const warning = reply('not sure', reply('My knee is swollen 5/10 for three days').newState).newState
  assert.equal((await sendMessageToAPI('The other knee hurts', warning)).isUrgent, true)
  assert.equal(globalThis.fetch.mock.calls.length, 0)
  const focus = await sendMessageToAPI('The other knee hurts')
  assert.equal(focus.newState.reference_required, true)
  assert.equal(globalThis.fetch.mock.calls.length, 1)
  const selected = await sendMessageToAPI('My left knee hurts', focus.newState)
  assert.equal(selected.newState.stage, 'ASK_SEVERITY')
  assert.equal(selected.newState.duration, undefined)
  assert.equal(selected.newState.severity, undefined)
})
