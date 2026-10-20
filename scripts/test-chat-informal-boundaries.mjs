import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_informal_boundary_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { createChatFeedbackContext } from '../src/services/chatFeedback.js'
import { createHash } from 'node:crypto'
import { boundaryRequest } from '../src/services/chatBoundaries.js'
import rules from '../backend/data/chat_boundary_rules.json' with { type: 'json' }

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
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
  assert.ok(['ASK_SYMPTOMS', 'ASK_DURATION', 'GUIDANCE'].includes(row.expect.stage))
  assert.equal(row.expect.language, row.language)
  assert.ok([null, 'moderate'].includes(row.expect.severity))
  assert.ok([null, 'days'].includes(row.expect.duration))
  assert.ok(Array.isArray(row.expect.parts) && row.expect.parts.every(part => part === 'knee'))
  for (const field of ['urgent', 'emergency']) assert.equal(typeof row.expect[field], 'boolean')
  for (const field of ['contains', 'excludes']) assert.ok(Array.isArray(row.expect[field]) && row.expect[field].every(text => typeof text === 'string' && text.trim()))
  assert.ok(row.expect.contains.length + row.expect.excludes.length > 0)
  test(`${row.id} ${row.mode} informal boundary`, () => {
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
    if (row.mode === 'mixed') assert.doesNotMatch(result.newState.original_message, /arthritis/)
  })
}

test('informal grammar excludes nonmedical questions, medication history and oversized inputs', () => {
  for (const text of ['Can I take the bus?', 'What can I take for my exam?', 'Ilang beses mag-stretch?',
    'Ilang beses uminom ng tubig?', 'I took ibuprofen yesterday', 'My doctor diagnosed arthritis',
    'What is arthritis?', 'Pwede ba akong uminom ng tubig?', 'x'.repeat(2001)]) assert.equal(boundaryRequest(text), null, text)
  assert.deepEqual(boundaryRequest('Ilang beses uminom ng gamot?')?.kinds, ['medicine'])
})

test('informal mixed requests preserve decimal facts and deduplicate limitations', () => {
  const result = boundaryRequest('My knee hurts 4.5/10 for three days and any meds para dito?')
  assert.deepEqual(result, { kinds: ['medicine'], facts: 'My knee hurts 4.5/10 for three days' })
  assert.deepEqual(boundaryRequest('Arthritis kaya ito? Baka arthritis na ito?')?.kinds, ['diagnosis'])
  const mixed = reply('My knee hurts 4/10 for three days at anong dosage pwede sakin?')
  assert.equal(mixed.newState.severity, 'moderate')
  assert.doesNotMatch(mixed.newState.original_message, /dosage|sakin/)
  assert.match(mixed.botReply, /doctor or pharmacist/)
})

test('current warning clauses and caregiver warnings outrank informal requests', () => {
  for (const text of ['Any meds because I cannot breathe now?', 'Baka arthritis na ito? Hindi ako makahinga',
    'My mother cannot breathe now. Can I stop my medication?', 'Can I stop my medication because I cannot breathe?']) {
    const result = reply(text)
    assert.equal(result.isEmergency, true, text)
    assert.doesNotMatch(result.botReply, /recommend a medicine or dose|confirm a diagnosis/)
  }
})

test('informal requests preserve pending safety and reference/focus budgets', () => {
  const pending = reply('My knee is swollen 4/10 for three days').newState
  assert.equal(reply('Any meds para dito?', pending).newState.stage, 'ASK_SAFETY')
  assert.equal(reply('Baka arthritis na ito?', reply("I'm not sure", pending).newState).isUrgent, true)
  for (const text of ['The other knee hurts', 'My knee hurts', 'My knee hurts 4/10',
    'My knee hurts 3/10 for three days and my wrist hurts 6/10 for two weeks']) {
    const state = reply(text).newState
    const next = reply('Anong dosage pwede sakin?', state).newState
    for (const key of ['stage', 'original_message', 'severity', 'duration', 'reference_required', 'focus_required',
      'reference_clarifications', 'focus_clarifications', 'severity_clarifications', 'duration_clarifications']) assert.deepEqual(next[key], state[key], key)
  }
})

test('explicit translation and hypothetical tasks retain their nonreport boundary', () => {
  for (const text of ['Translate "Any meds para sa knee pain?".', 'What if I have arthritis?']) {
    const result = reply(text)
    assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
    assert.doesNotMatch(result.botReply, /recommend a medicine or dose|confirm a diagnosis|chat-assessment-summary/)
    assert.ok(!result.newState.original_message)
  }
})

test('clinical limitation copy, prompts and source references are unchanged', () => {
  const hash = createHash('sha256').update(JSON.stringify({ copy: rules.copy, prompts: rules.prompts, sources: rules.sources })).digest('hex')
  assert.equal(hash, 'ed55dbd47e2b6911fb7218ac5d01649ce75cb57821be603fb10d2c4e4f7ca65e')
})

test('education plus informal medicine question stays separate from a fresh assessment', () => {
  const result = reply('What is arthritis? Any meds para dito?', { preferred_language: 'filipino' })
  assert.match(result.botReply, /AAOS/)
  assert.match(result.botReply, /doktor o pharmacist/)
  assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
  assert.equal(createChatFeedbackContext(result.newState, 'fallback', result.botReply), null)
  const actual = reply('My knee hurts 4/10 for three days', result.newState)
  assert.deepEqual(actual.newState.affected_body_parts, ['knee'])
  assert.doesNotMatch(actual.newState.original_message, /arthritis|meds/)
  assert.equal(reply('Start over', actual.newState).newState.original_message, undefined)
})

test('informal requests support online, unavailable and cooldown paths while warnings bypass fetch', async t => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?informal-boundary-transport')
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    if (++calls > 1) return Response.json({}, { status: 503 })
    const body = JSON.parse(init.body)
    const result = reply(body.message, body.state)
    return Response.json({ reply: result.botReply, state: result.newState, chips: result.showChips, is_emergency: false })
  })
  assert.equal((await sendMessageToAPI('Any meds para dito?')).source, 'flask')
  assert.equal((await sendMessageToAPI('Arthritis kaya ito?')).source, 'fallback')
  assert.equal((await sendMessageToAPI('How many mg is safe for me?')).source, 'fallback')
  assert.equal(calls, 2)
  assert.equal((await sendMessageToAPI('Any meds because I cannot breathe now?')).isEmergency, true)
  assert.equal(calls, 2)
})
