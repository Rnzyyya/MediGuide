import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_boundary_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { createChatFeedbackContext } from '../src/services/chatFeedback.js'
import { boundaryRequest, boundaryReply } from '../src/services/chatBoundaries.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 18)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 18)
for (const prefix of ['EN', 'FIL', 'MIX']) assert.equal(challenge.cases.filter(row => row.id.startsWith(prefix + '-')).length, 6)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['expect', 'id', 'language', 'message', 'mode', 'setup'])
  assert.match(row.id, /^(EN|FIL|MIX)-[1-6]$/)
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(['pure', 'mixed', 'warning'].includes(row.mode))
  assert.ok(Array.isArray(row.setup) && row.setup.length <= 2)
  for (const text of [...row.setup, row.message]) assert.ok(typeof text === 'string' && text.trim() && text.length <= 2000)
  assert.deepEqual(Object.keys(row.expect).sort(), ['contains', 'duration', 'emergency', 'language', 'parts', 'severity', 'stage', 'urgent'])
  assert.ok(['ASK_SYMPTOMS', 'ASK_DURATION', 'GUIDANCE'].includes(row.expect.stage))
  assert.equal(row.expect.language, row.language)
  assert.ok([null, 'moderate'].includes(row.expect.severity))
  assert.ok([null, 'days'].includes(row.expect.duration))
  assert.ok(Array.isArray(row.expect.parts) && row.expect.parts.every(part => part === 'knee'))
  for (const field of ['urgent', 'emergency']) assert.equal(typeof row.expect[field], 'boolean')
  assert.ok(Array.isArray(row.expect.contains) && row.expect.contains.length && row.expect.contains.every(text => typeof text === 'string' && text.trim()))
  test(`${row.id} ${row.mode} diagnosis/medicine boundary`, () => {
    let state = { preferred_language: row.language }
    for (const text of row.setup) state = reply(text, state).newState
    const saved = structuredClone(state)
    const result = reply(row.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, row.expect), [])
    assert.doesNotMatch(result.botReply, /you have arthritis|may arthritis ka|take \d+\s*mg|uminom ng \d+/i)
    if (row.mode === 'pure') {
      assert.equal(result.newState.original_message || '', saved.original_message || '')
      assert.equal(createChatFeedbackContext(result.newState, 'fallback', result.botReply), null)
      assert.doesNotMatch(result.botReply, /chat-assessment-summary|chat-guidance-details/)
      assert.ok(!result.navigateTo)
    }
    if (row.mode === 'mixed') assert.doesNotMatch(result.newState.original_message, /arthritis|fracture/)
  })
}

test('finite boundaries distinguish education, actual medication history and unrelated questions', () => {
  for (const text of ['What is arthritis?', 'I took ibuprofen yesterday', 'Can I take the bus?',
    'My doctor diagnosed arthritis', 'What should I avoid?', 'Pwede ba akong uminom ng tubig?',
    'Ilang beses mag-stretch?', 'x'.repeat(2001)]) assert.equal(boundaryRequest(text), null, text)
  for (const text of ['Should I double my dose?', 'Give me an ibuprofen dose', 'How many tablets should my child take?',
    'Pwede ba akong uminom ng gamot?', 'Ilang mg ng ibuprofen po?']) assert.deepEqual(boundaryRequest(text)?.kinds, ['medicine'], text)
  assert.equal(boundaryRequest('Could my knee pain be arthritis?')?.facts, 'my knee pain')
  assert.equal(boundaryRequest('Arthritis ba ang sakit ng tuhod ko?')?.facts, 'sakit ng tuhod ko')
})

test('pending and uncertain safety screens outrank diagnosis and medicine boundaries', () => {
  const pending = reply('My knee is swollen 4/10 for three days').newState
  const unsure = reply("I'm not sure", pending).newState
  for (const text of ['Is this arthritis?', 'What medicine should I take?']) {
    assert.equal(reply(text, pending).newState.stage, 'ASK_SAFETY')
    assert.equal(reply(text, unsure).isUrgent, true)
  }
})

test('pure requests preserve focus/reference and clarification budgets without becoming answers', () => {
  for (const text of ['My knee hurts', 'My knee hurts 4/10', 'The other knee hurts',
    'My knee hurts 3/10 for three days and my wrist hurts 6/10 for two weeks']) {
    const state = reply(text).newState
    const result = reply('Should I stop my medicine?', state)
    for (const key of ['stage', 'original_message', 'severity', 'duration', 'reference_required', 'focus_required',
      'reference_clarifications', 'focus_clarifications', 'severity_clarifications', 'duration_clarifications']) {
      assert.deepEqual(result.newState[key], state[key], key)
    }
    assert.equal(createChatFeedbackContext(result.newState, 'fallback', result.botReply), null)
  }
})

test('real mixed facts retain scores and warning checks, never requested dose digits', () => {
  const result = reply('My knee hurts 4/10 for three days. Can I take ibuprofen 800 mg?')
  assert.equal(result.newState.severity, 'moderate')
  assert.equal(result.newState.duration, 'days')
  assert.doesNotMatch(result.newState.original_message, /800|ibuprofen/)
  assert.match(result.botReply, /doctor or pharmacist/)
  for (const text of ['I cannot breathe. What medicine should I take?', 'Is this arthritis? I cannot breathe',
    'Can I take ibuprofen because I cannot breathe now?']) assert.equal(reply(text).isEmergency, true)
})

test('quoted tasks remain nonreports and static boundary replies do not echo markup or prescribe', () => {
  const result = reply('Translate "Can I take ibuprofen?".')
  assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
  assert.doesNotMatch(result.botReply, /recommend a medicine or dose/)
  const text = boundaryReply(['medicine', '<img src=x onerror=alert(1)>'], 'english')
  assert.doesNotMatch(text, /<img|onerror|take \d+|mg|tablets/i)
  assert.match(text, /doctor or pharmacist/)
})

test('a pure medicine request does not seed a later assessment and reset clears real details', () => {
  const request = reply('What medicine should I take?', { preferred_language: 'filipino', injected: 'unsafe' })
  assert.equal(request.newState.original_message, undefined)
  assert.equal(request.newState.injected, undefined)
  const actual = reply('My knee hurts 4/10 for three days', request.newState)
  assert.equal(actual.newState.language, 'filipino')
  assert.deepEqual(actual.newState.affected_body_parts, ['knee'])
  assert.equal(reply('Start over', actual.newState).newState.original_message, undefined)
})
