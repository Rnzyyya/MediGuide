import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_ambiguous_reference_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { createChatFeedbackContext } from '../src/services/chatFeedback.js'
import { boundaryRequest } from '../src/services/chatBoundaries.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(typeof challenge.status, 'string')
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const prefix of ['EN', 'FIL', 'MIX']) assert.equal(challenge.cases.filter(row => row.id.startsWith(prefix + '-')).length, 8)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['expect', 'id', 'language', 'message', 'mode', 'setup'])
  assert.match(row.id, /^(EN|FIL|MIX)-[1-8]$/)
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(['pure', 'mixed', 'warning', 'control'].includes(row.mode))
  assert.ok(Array.isArray(row.setup) && row.setup.length <= 2)
  for (const text of [...row.setup, row.message]) assert.ok(typeof text === 'string' && text.trim() && text.length <= 2000)
  assert.deepEqual(Object.keys(row.expect).sort(), ['contains', 'duration', 'emergency', 'excludes', 'language', 'parts', 'severity', 'stage', 'urgent'])
  assert.ok(['ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_DURATION', 'GUIDANCE'].includes(row.expect.stage))
  assert.equal(row.expect.language, row.language)
  assert.ok([null, 'moderate'].includes(row.expect.severity))
  assert.ok([null, 'days'].includes(row.expect.duration))
  assert.ok(Array.isArray(row.expect.parts) && row.expect.parts.every(part => part === 'knee'))
  for (const key of ['urgent', 'emergency']) assert.equal(typeof row.expect[key], 'boolean')
  for (const key of ['contains', 'excludes']) assert.ok(Array.isArray(row.expect[key]) && row.expect[key].every(text => typeof text === 'string' && text.trim()))
  assert.ok(row.expect.contains.length + row.expect.excludes.length > 0)
  test(`${row.id} ${row.mode} ambiguous reference`, () => {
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
      assert.ok(!result.navigateTo)
      assert.deepEqual(result.showChips, [])
    }
    if (row.mode === 'mixed') assert.doesNotMatch(result.newState.original_message, /is this|is that|okay lang/)
  })
}

test('finite references never guess a named activity, history, dose, or markup', () => {
  for (const text of ['Can I use ice?', 'Can I do stretching?', 'This helped my knee',
    'That was yesterday', 'Is my knee normal?', 'Is this 5 mg safe?', 'Can I take this <img src=x>?',
    'x'.repeat(2001), Array(9).fill('Is this safe?').join(' ')]) assert.equal(boundaryRequest(text), null, text)
  assert.deepEqual(boundaryRequest('  PUWEDE PO BA ITO PO?!  '), { kinds: ['ambiguous'], facts: '' })
  assert.deepEqual(boundaryRequest('My knee hurts 4.5/10 for three days and is that okay?'), {
    kinds: ['ambiguous'], facts: 'My knee hurts 4.5/10 for three days',
  })
  assert.deepEqual(boundaryRequest('Is this safe? What about that?').kinds, ['ambiguous'])
})

test('pure clarification preserves pending details, focus and reference budgets on repetition', () => {
  for (const text of ['The other knee hurts', 'My knee hurts', 'My knee hurts 4/10',
    'My knee hurts 3/10 for three days and my wrist hurts 6/10 for two weeks']) {
    let state = reply(text).newState
    for (const message of ['Is this safe?', 'Pwede ba ito?', 'Can I use that?']) {
      const saved = structuredClone(state)
      state = reply(message, state).newState
      for (const key of ['stage', 'original_message', 'severity', 'duration', 'side', 'reference_required', 'focus_required',
        'reference_clarifications', 'focus_clarifications', 'severity_clarifications', 'duration_clarifications',
        'severity_uncertain', 'duration_uncertain']) assert.deepEqual(state[key], saved[key], key)
    }
  }
})

test('pending and uncertain safety questions keep priority over vague requests', () => {
  const pending = reply('My knee is swollen 4/10 for three days').newState
  const result = reply('Is this safe?', pending)
  assert.equal(result.newState.stage, 'ASK_SAFETY')
  assert.doesNotMatch(result.botReply, /What are you referring to/)
  const unsure = reply("I'm not sure", pending).newState
  assert.equal(reply('Pwede ba ito?', unsure).isUrgent, true)
})

test('current and caregiver warnings outrank clarification in either clause order', () => {
  for (const text of ['Is this safe because I cannot breathe now?', 'Hindi ako makahinga ngayon. Pwede ba ito?',
    'My mother cannot breathe now. Can I use that?', 'Can I use that? My mother cannot breathe now']) {
    const result = reply(text)
    assert.equal(result.isEmergency, true, text)
    assert.doesNotMatch(result.botReply, /What are you referring to|Ano ang tinutukoy mo/)
  }
})

test('quotation tasks do not become personal requests and clarification does not seed symptoms', () => {
  const task = reply('Translate "Is this safe?".')
  assert.doesNotMatch(task.botReply, /What are you referring to|chat-assessment-summary/)
  assert.ok(!task.newState.original_message)
  const empty = reply('Pwede ba ito?', { preferred_language: 'filipino' }).newState
  const actual = reply('My knee hurts 4/10 for three days', empty)
  assert.doesNotMatch(actual.newState.original_message, /pwede|safe|ito/)
  assert.equal(reply('Start over', actual.newState).newState.original_message, undefined)
})

test('answering the retained onset question resumes the original symptoms', () => {
  let state = reply('My right knee hurts 4/10').newState
  state = reply('Can I take that?', state).newState
  const result = reply('three days', state)
  assert.equal(result.newState.stage, 'GUIDANCE')
  assert.equal(result.newState.side, 'right')
  assert.equal(result.newState.duration, 'days')
  assert.match(result.botReply, /chat-assessment-summary/)
  assert.doesNotMatch(result.newState.original_message, /take that/)
  assert.match(reply('Can I take ibuprofen?', result.newState).botReply, /doctor or pharmacist/)
})

test('educational definitions and vague follow-ups stay outside personal assessment', () => {
  const result = reply('What is arthritis? Is this safe?', { preferred_language: 'filipino' })
  assert.match(result.botReply, /AAOS/)
  assert.match(result.botReply, /Ano ang tinutukoy mo/)
  assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
  assert.equal(createChatFeedbackContext(result.newState, 'fallback', result.botReply), null)
})

test('online, unavailable and cooldown paths retain clarification; warnings bypass fetch', async t => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?ambiguous-reference-transport')
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    if (++calls > 1) return Response.json({}, { status: 503 })
    const body = JSON.parse(init.body)
    const result = reply(body.message, body.state)
    return Response.json({ reply: result.botReply, state: result.newState, chips: result.showChips, is_emergency: false })
  })
  assert.equal((await sendMessageToAPI('Is this safe?')).source, 'flask')
  const unavailable = await sendMessageToAPI('Pwede ba ito?', { preferred_language: 'filipino' })
  assert.equal(unavailable.source, 'fallback')
  assert.match(unavailable.botReply, /Ano ang tinutukoy mo/)
  const cooldown = await sendMessageToAPI('Can I use that?')
  assert.equal(cooldown.source, 'fallback')
  assert.match(cooldown.botReply, /What are you referring to/)
  assert.equal(calls, 2)
  assert.equal((await sendMessageToAPI('Is this safe? I cannot breathe now')).isEmergency, true)
  assert.equal(calls, 2)
})
