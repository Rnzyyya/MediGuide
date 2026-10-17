import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_scope_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { scopedConcern as scope } from '../src/services/chatScope.js'

assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const language of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.input_language === language).length, 8)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['id', 'input_language', 'language', 'message', 'mode', 'parts', 'setup'])
  assert.ok(['focus', 'shared', 'warning'].includes(row.mode))
  test(`${row.id} ${row.input_language} ${row.mode}`, () => {
    let state = { preferred_language: row.language }
    for (const message of row.setup) state = reply(message, state).newState
    const saved = structuredClone(state)
    const result = reply(row.message, state)
    assert.deepEqual(state, saved)
    assert.equal(result.newState.language, row.language)
    assert.deepEqual([...(result.newState.affected_body_parts || [])].sort(), [...row.parts].sort())
    assert.notEqual(result.isEmergency, true)
    if (row.mode === 'focus') {
      assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
      assert.equal(result.newState.focus_required, true)
      for (const field of ['severity', 'duration', 'side', 'care_category', 'symptoms', 'safety_outcome']) assert.equal(result.newState[field], undefined, field)
      assert.match(result.botReply, /body part|bahagi ng katawan/)
      assert.doesNotMatch(result.botReply, /chat-assessment-summary/)
      assert.notEqual(result.isUrgent, true)
    } else if (row.mode === 'shared') {
      assert.equal(result.newState.stage, 'GUIDANCE')
      assert.equal(result.newState.focus_required, undefined)
      assert.equal(result.newState.severity, 'moderate')
      assert.equal(result.newState.duration, 'days')
    } else {
      assert.equal(result.isUrgent, true)
      assert.equal(result.newState.safety_outcome, 'uncertain')
      assert.match(result.botReply, /today|ngayong araw/)
      assert.doesNotMatch(result.botReply, /chat-assessment-summary/)
    }
  })
}

test('finite scope grammar rejects definitions, denials, one shared predicate and overlength messages', () => {
  for (const message of ['What if my knee hurts and my wrist is numb', 'My knee hurts and my wrist is numb?',
    'My knee hurts and my wrist is not numb', 'My knee hurts but my wrist is not stiff',
    'My knee and wrist hurt 4/10 for three days', 'My knee hurts and my knee is stiff',
    `${' '.repeat(2001)}My knee hurts and my wrist is numb`]) assert.equal(scope(message), null, message)
  assert.deepEqual(scope('My knee aches and my wrist is numb and my elbow is stiff').sort(), ['elbow', 'knee', 'wrist'])
})

test('choosing a location starts fresh symptom and detail collection without prior body leakage', () => {
  const old = reply('My right knee hurts 5/10 for three days').newState
  const saved = structuredClone(old)
  const focus = reply('It came back and my left wrist is numb', old).newState
  assert.deepEqual(old, saved)
  assert.equal(focus.scope_focus, true)
  const selected = reply('My left wrist is numb', focus).newState
  assert.equal(selected.stage, 'ASK_SEVERITY')
  assert.deepEqual(selected.affected_body_parts, ['wrist'])
  assert.equal(selected.side, 'left')
  assert.equal(selected.severity, undefined)
  assert.equal(selected.duration, undefined)
  assert.equal(selected.focus_required, undefined)
  assert.doesNotMatch(selected.original_message, /knee|5\/10|three days/)
  const score = reply('3', selected).newState
  assert.equal(score.stage, 'ASK_DURATION')
  const onset = reply('today', score).newState
  assert.equal(onset.stage, 'ASK_SAFETY')
  assert.equal(onset.safety_screen, 'nerve')
  assert.equal(onset.duration, 'acute')
})

test('opposite sides of the same body part can be clarified and do not inherit the other side', () => {
  const focus = reply('My right knee hurts 4/10 for three days and my left knee hurts 4/10 today').newState
  assert.deepEqual(focus.affected_body_parts, ['knee'])
  assert.equal(focus.scope_focus, true)
  const selected = reply('My left knee hurts', focus).newState
  assert.equal(selected.stage, 'ASK_SEVERITY')
  assert.equal(selected.side, 'left')
  assert.equal(selected.severity, undefined)
  assert.equal(selected.duration, undefined)
})

test('language changes do not consume the bounded focus clarification budget', () => {
  const focus = reply('It came back and my wrist is numb').newState
  const switched = reply('Filipino please', focus).newState
  assert.equal(switched.focus_required, true)
  assert.equal(switched.scope_focus, true)
  assert.equal(switched.focus_clarifications, undefined)
  const first = reply('hindi ko alam', switched).newState
  assert.equal(first.focus_clarifications, 1)
  const second = reply('hindi ko alam', first)
  assert.equal(second.newState.focus_required, undefined)
  assert.equal(second.newState.stage, 'ASK_SYMPTOMS')
  assert.match(second.botReply, /Hindi ko maaasahang/)
})

test('pending and affirmative safety warnings take precedence over a new scoped concern', () => {
  const pending = reply('My knee is swollen 5/10 for three days').newState
  assert.equal(reply('It came back and my wrist is numb', pending).newState.stage, 'ASK_SAFETY')
  const urgent = reply('yes', pending).newState
  const result = reply('It came back and my wrist is numb', urgent)
  assert.equal(result.isUrgent, true)
  assert.equal(result.newState.safety_outcome, 'urgent')
  assert.equal(result.newState.focus_required, undefined)
  assert.equal(reply('My knee hurts and my calf is swollen').isUrgent, true)
  assert.equal(reply('My knee hurts and I cannot breathe').isEmergency, true)
})

test('an explicit restatement may supply its own details without borrowing the multi-body message', () => {
  const focus = reply('My knee hurts 7/10 for two weeks and my wrist is stiff 2/10 today').newState
  const result = reply('My left elbow hurts 4/10 for three days', focus)
  assert.deepEqual(result.newState.affected_body_parts, ['elbow'])
  assert.equal(result.newState.severity, 'moderate')
  assert.equal(result.newState.duration, 'days')
  assert.equal(result.newState.side, 'left')
  assert.doesNotMatch(result.newState.original_message, /knee|wrist|7\/10|two weeks/)
})

test('restart clears scoped focus and malformed clarification booleans do not exhaust it', () => {
  const focus = reply('My knee aches and my wrist is numb').newState
  const malformed = reply('not sure', { ...focus, focus_clarifications: true }).newState
  assert.equal(malformed.focus_required, true)
  assert.equal(malformed.focus_clarifications, 1)
  const result = reply('Start over', focus)
  assert.equal(result.newState.focus_required, undefined)
  assert.equal(result.newState.scope_focus, undefined)
  assert.equal(result.newState.original_message, undefined)
})

test('warning bypass precedes network failure and outage focus/recovery do not reuse details', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(console, 'info', () => {})
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?scope-transport')
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 503 }))
  const warning = reply('not sure', reply('My knee is swollen 5/10 for three days').newState).newState
  assert.equal((await sendMessageToAPI('It came back and my wrist is numb', warning)).isUrgent, true)
  assert.equal(globalThis.fetch.mock.calls.length, 0)
  const focus = await sendMessageToAPI('My knee aches and my wrist is numb')
  assert.equal(focus.newState.focus_required, true)
  assert.equal(globalThis.fetch.mock.calls.length, 1)
  const selected = await sendMessageToAPI('My wrist is numb', focus.newState)
  assert.equal(selected.newState.stage, 'ASK_SEVERITY')
  assert.equal(selected.newState.duration, undefined)
  assert.deepEqual(selected.newState.affected_body_parts, ['wrist'])
})
