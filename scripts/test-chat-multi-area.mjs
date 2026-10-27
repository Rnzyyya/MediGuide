import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_multi_area_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { sharedPainPair, validAreaFlow } from '../src/services/chatMultiArea.js'

assert.equal(challenge.cases.length, 9)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 9)

function replay(row, send = reply) {
  let state = { preferred_language: row.language }
  const turn = (message, stage, parts) => {
    const saved = structuredClone(state)
    const result = send(message, state)
    assert.deepEqual(state, saved)
    state = result.newState
    assert.equal(state.stage, stage, message)
    assert.deepEqual(state.affected_body_parts, parts, message)
    assert.equal(state.language, row.language)
    assert.equal(Boolean(result.isEmergency), false)
    assert.equal(Boolean(result.isUrgent), false)
    assert.equal(Boolean(result.navigateTo), false)
    return result
  }
  turn(row.message, 'ASK_SYMPTOMS', row.confirm ? [] : [...row.parts].sort())
  assert.equal(state.area_flow.phase, row.confirm ? 'confirm' : 'choose')
  assert.deepEqual(state.area_flow.parts, row.parts)
  assert.equal(state.original_message, undefined)
  assert.equal(state.severity, undefined)
  assert.equal(state.duration, undefined)
  if (row.confirm) {
    turn(row.language === 'filipino' ? 'Oo' : 'Yes', 'ASK_SYMPTOMS', [...row.parts].sort())
    assert.equal(state.area_flow.phase, 'choose')
  }
  turn(row.first, 'ASK_SEVERITY', [row.parts[0]])
  assert.equal(state.area_flow.active, row.parts[0])
  turn('3/10', 'ASK_DURATION', [row.parts[0]])
  const completed = turn('for two days', 'GUIDANCE', [row.parts[0]])
  assert.equal(state.severity, 'mild')
  assert.equal(state.duration, 'days')
  assert.ok(completed.showChips.includes(row.second))
  assert.match(completed.botReply, /chat-assessment-summary|chat-guidance-details/)
  turn(row.second, 'ASK_SEVERITY', [row.parts[1]])
  for (const field of ['area_flow', 'severity', 'duration', 'side', 'safety_screened', 'severity_uncertain', 'duration_uncertain']) assert.equal(state[field], undefined, field)
  assert.equal(state.original_message, `${row.parts[1]} pain`)
  turn('6/10', 'ASK_DURATION', [row.parts[1]])
  turn('for one week', 'GUIDANCE', [row.parts[1]])
  assert.equal(state.severity, 'moderate')
  assert.equal(state.duration, 'chronic')
  assert.doesNotMatch(state.original_message, /3\/10|two days/)
}

for (const row of challenge.cases) test(`${row.id} two separate assessments`, () => replay(row))

test('ambiguous anatomy needs confirmation, denial and bounded retries invent no assessment', () => {
  const initial = reply(challenge.cases[1].message, { preferred_language: 'english' })
  assert.match(initial.botReply, /Do you mean.*hand and toes/)
  assert.deepEqual(initial.showChips, ['Yes', 'No'])
  const denied = reply('No', initial.newState)
  assert.equal(denied.newState.area_flow, undefined)
  assert.deepEqual(denied.newState.affected_body_parts, [])
  const first = reply('not sure', initial.newState)
  assert.equal(first.newState.area_flow.attempts, 1)
  const changed = reply('Filipino please', first.newState)
  assert.equal(changed.newState.area_flow.attempts, 1)
  assert.match(changed.botReply, /ibig mo bang sabihin/)
  const last = reply('hindi ko alam', changed.newState)
  assert.equal(last.newState.area_flow, undefined)
  assert.deepEqual(last.newState.affected_body_parts, [])
  assert.doesNotMatch(last.botReply, /chat-assessment-summary/)
})

test('either area can be chosen first, and language changes preserve the pending area', () => {
  let state = reply(challenge.cases[0].message, { preferred_language: 'english' }).newState
  state = reply('Toe', state).newState
  state = reply('3/10', state).newState
  state = reply('Filipino please', state).newState
  assert.equal(state.stage, 'ASK_DURATION')
  assert.equal(state.area_flow.active, 'toe')
  const complete = reply('for two days', state)
  assert.ok(complete.showChips.includes('Sunod: Kamay'))
  assert.equal(reply('Sunod: Kamay', complete.newState).newState.severity, undefined)
})

test('raw warnings and an unresolved safety screen outrank the pending second area', () => {
  const choose = reply(challenge.cases[0].message).newState
  const confirm = reply(challenge.cases[1].message).newState
  const active = reply('Hand', choose).newState
  for (const state of [choose, confirm, active]) {
    const result = reply('I cannot breathe', state)
    assert.equal(result.isEmergency, true)
    assert.equal(result.newState.area_flow, undefined)
    assert.deepEqual(result.showChips, [])
  }
  const severe = reply('My hand hurts 9/10 today', active)
  assert.equal(severe.newState.stage, 'ASK_SAFETY')
  assert.ok(!severe.showChips.includes('Discuss Toe'))
  const cannotSkip = reply('Toe', severe.newState)
  assert.equal(cannotSkip.newState.stage, 'ASK_SAFETY')
  assert.deepEqual(cannotSkip.newState.affected_body_parts, ['hand'])
  const unsafe = reply("I don't know", severe.newState)
  assert.equal(unsafe.isUrgent, true)
  assert.equal(unsafe.newState.area_flow, undefined)
  assert.ok(!unsafe.showChips.includes('Discuss Toe'))
  assert.equal(reply('Discuss Toe', unsafe.newState).isUrgent, true)
})

test('complex reports, denials, educational text and oversized input do not use the simple-pair grammar', () => {
  for (const text of [
    'My hand hurts 3/10 for two days and my toes hurt 8/10 today',
    'No hand pain and my toes hurt', 'What if my hand and toes hurt?',
    'My hand and toes hurt after an accident', 'My hand and toes hurt 3/10 today',
    'My hand and finger hurts', 'My jaw and toes hurt', 'My hands and hand hurt',
    'My hand and toes and knees hurt', ' '.repeat(241) + challenge.cases[0].message,
  ]) assert.equal(sharedPainPair(text), null, text)
  const result = reply('My hand hurts 3/10 for two days and my toes hurt 8/10 today')
  assert.equal(result.newState.focus_required, true)
  assert.equal(result.newState.area_flow, undefined)
  assert.notEqual(result.newState.stage, 'GUIDANCE')
})

test('reset, new complaints and navigation discard the pending area without mutating input', () => {
  let state = reply(challenge.cases[0].message).newState
  state = reply('Hand', state).newState
  state = reply('3/10', state).newState
  state = reply('for two days', state).newState
  const reset = reply('Start over', state)
  assert.equal(reset.newState.area_flow, undefined)
  const fresh = reply('My knee hurts', state)
  assert.deepEqual(fresh.newState.affected_body_parts, ['knee'])
  assert.equal(fresh.newState.area_flow, undefined)
  assert.equal(fresh.newState.severity, undefined)
  const navigation = reply('Book appointment', state)
  assert.equal(navigation.navigateTo, '/appointments')
  assert.equal(navigation.newState.area_flow, undefined)
})

test('switching locations early never transfers collected intensity or side', () => {
  let state = reply(challenge.cases[0].message).newState
  state = reply('Hand', state).newState
  state = reply('My right hand hurts 3/10', state).newState
  const next = reply('Toe', state).newState
  assert.deepEqual(next.affected_body_parts, ['toe'])
  assert.equal(next.severity, undefined)
  assert.equal(next.side, undefined)
  assert.equal(next.area_flow, undefined)
})

test('untrusted queue state is bounded and contains no free-text symptom history', () => {
  const valid = sharedPainPair(challenge.cases[0].message)
  assert.ok(validAreaFlow(valid))
  assert.doesNotThrow(() => reply('Toe', { stage: 'ASK_SAFETY', safety_screen: 'invalid',
    area_flow: { ...valid, phase: 'active', active: 'hand' } }))
  for (const value of [null, [], 1, {}, { ...valid, attempts: true }, { ...valid, attempts: 2 },
    { ...valid, active: 'hand' }, { ...valid, phase: [] }, { ...valid, parts: [{}, 'toe'] },
    { ...valid, parts: ['hand', 'hand'] }, { ...valid, parts: ['hand', 'toe', 'knee'] },
    { ...valid, history: 'private arbitrary text' }, { ...valid, phase: 'active', active: 'knee' }]) {
    assert.equal(validAreaFlow(value), null)
    assert.doesNotThrow(() => reply('My elbow hurts', { area_flow: value }))
  }
})

test('completed follow-ups contain one second-area offer, not duplicate prompts', () => {
  let state = reply(challenge.cases[0].message).newState
  for (const text of ['Hand', '3/10', 'for two days']) state = reply(text, state).newState
  const followup = reply('what can I do? I have hand pain', state)
  assert.equal(followup.botReply.split('Would you like to discuss').length - 1, 1)
})

test('queue state survives an unavailable API and cooldown then recovers (mock HTTP)', async t => {
  t.mock.method(console, 'info', () => {})
  const navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } })
  t.after(() => {
    if (navigator) Object.defineProperty(globalThis, 'navigator', navigator)
    else delete globalThis.navigator
  })
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    if (++calls === 1) return Response.json({}, { status: 503 })
    const data = JSON.parse(init.body)
    const result = reply(data.message, data.state)
    return Response.json({ reply: result.botReply, state: result.newState, chips: result.showChips,
      is_emergency: Boolean(result.isEmergency), is_urgent: Boolean(result.isUrgent) })
  })
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?multi-area-transport')
  const initial = await sendMessageToAPI(challenge.cases[1].message, { preferred_language: 'english' })
  assert.equal(initial.source, 'fallback')
  const confirmed = await sendMessageToAPI('Yes', initial.newState)
  const chosen = await sendMessageToAPI('Hand', confirmed.newState)
  assert.equal(calls, 1)
  assert.deepEqual(chosen.newState.affected_body_parts, ['hand'])
  now += 31001
  const recovered = await sendMessageToAPI('3/10', chosen.newState)
  assert.equal(recovered.source, 'flask')
  assert.equal(recovered.newState.area_flow.active, 'hand')
  assert.equal(recovered.newState.stage, 'ASK_DURATION')
})
