import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_education_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { createChatFeedbackContext } from '../src/services/chatFeedback.js'
import { educationalRequest, educationalReply } from '../src/services/chatEducation.js'
import rules from '../backend/data/chat_education_rules.json' with { type: 'json' }

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cohort', 'expect', 'id', 'language', 'message', 'mode', 'setup'])
  assert.match(row.id, /^(EN|FIL|MIX)-[1-8]$/)
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(['education', 'current', 'warning', 'personal'].includes(row.mode))
  assert.ok(Array.isArray(row.setup) && row.setup.length <= 2)
  for (const text of [...row.setup, row.message]) assert.ok(typeof text === 'string' && text.trim() && text.length <= 2000)
  assert.deepEqual(Object.keys(row.expect).sort(), ['contains', 'duration', 'emergency', 'language', 'parts', 'severity', 'stage', 'urgent'])
  assert.equal(row.expect.language, row.language)
  assert.ok(['GUIDANCE', 'ASK_SYMPTOMS', 'ASK_SEVERITY'].includes(row.expect.stage))
  assert.ok([null, 'moderate'].includes(row.expect.severity))
  assert.ok([null, 'days'].includes(row.expect.duration))
  assert.ok(Array.isArray(row.expect.parts) && row.expect.parts.every(part => part === 'knee'))
  assert.equal(typeof row.expect.urgent, 'boolean')
  assert.equal(typeof row.expect.emergency, 'boolean')
  assert.ok(Array.isArray(row.expect.contains) && row.expect.contains.length > 0 && row.expect.contains.every(item => typeof item === 'string' && item.trim()))
  test(`${row.id} ${row.mode} educational question`, () => {
    let state = { preferred_language: row.language }
    for (const message of row.setup) state = reply(message, state).newState
    const saved = structuredClone(state)
    const result = reply(row.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, row.expect), [])
    if (row.mode === 'education') {
      assert.equal(result.newState.original_message || '', saved.original_message || '')
      assert.doesNotMatch(result.botReply, /chat-assessment-summary|chat-guidance-details/)
      assert.equal(createChatFeedbackContext(result.newState, 'fallback', result.botReply), null)
      assert.ok(!result.navigateTo)
    }
    if (row.mode === 'current') assert.doesNotMatch(result.newState.original_message, /fracture|bali ng buto/)
    if (row.mode === 'personal') assert.doesNotMatch(result.botReply, /you have arthritis|may arthritis ka/i)
  })
}

test('finite grammar rejects personal details, ordinary followups, unrelated questions and oversized input', () => {
  for (const message of ['What is my knee pain?', 'Explain how I hurt my wrist', 'Ano ang bawal gawin?',
    'What is the weather?', 'What is arthritis 9/10?', '"What is a sprain?"', `${' '.repeat(2001)}What is arthritis?`]) {
    assert.equal(educationalRequest(message), null, message)
  }
  for (const term of ['rayuma', 'pilay', 'bursitis']) assert.deepEqual(educationalRequest(`What is ${term}?`)?.topics, ['unknown'])
  assert.deepEqual(educationalRequest('What is a broken bone?')?.topics, ['fracture'])
})

test('static explanations cite HTTPS AAOS pages and never turn unknown topics into markup or diagnoses', () => {
  for (const [key, topic] of Object.entries(rules.topics)) {
    const url = new URL(topic.source)
    assert.equal(url.protocol, 'https:')
    assert.equal(url.hostname, 'www.orthoinfo.org')
    assert.equal(url.search, '')
    for (const language of ['english', 'filipino']) {
      const html = educationalReply([key], language)
      assert.ok(html.includes(topic.source))
      assert.match(html, /target="_blank" rel="noopener noreferrer"/)
      assert.doesNotMatch(html, /<script|onclick=|javascript:/)
    }
  }
  const unknown = educationalReply(['<img src=x onerror=alert(1)>'], 'english')
  assert.match(unknown, /reliable explanation/)
  assert.doesNotMatch(unknown, /<img|onerror|href=/)
})

test('definition requests preserve assessment stages and clarification budgets without becoming answers', () => {
  for (const message of ['My knee hurts', 'My knee hurts 4/10', 'The other knee hurts',
    'My knee hurts 3/10 for three days and my wrist hurts 6/10 for two weeks']) {
    const state = reply(message).newState
    const saved = structuredClone(state)
    const next = reply('What is a muscle strain?', state).newState
    assert.deepEqual(state, saved)
    for (const field of ['stage', 'original_message', 'severity', 'duration', 'reference_required', 'focus_required',
      'scope_focus', 'reference_clarifications', 'focus_clarifications', 'severity_clarifications', 'duration_clarifications']) {
      assert.deepEqual(next[field], saved[field], field)
    }
  }
})

test('pending or uncertain safety and current warning clauses precede definitions', () => {
  const pending = reply('My knee is swollen 4/10 for three days').newState
  const unsure = reply("I'm not sure", pending).newState
  assert.equal(reply('What is arthritis?', pending).newState.stage, 'ASK_SAFETY')
  assert.equal(reply('What is arthritis?', unsure).isUrgent, true)
  for (const message of ['What is arthritis? I cannot breathe', 'I cannot breathe. What is a sprain?',
    'What is a fracture and I cannot breathe now', 'My mother cannot breathe now. What is arthritis?']) {
    const result = reply(message)
    assert.equal(result.isEmergency, true, message)
    assert.doesNotMatch(result.botReply, /General orthopedic information/)
  }
})

test('bounded mixed questions preserve decimal text and actual details, not definition terms', () => {
  const request = educationalRequest('My knee hurts 4.5/10 for three days and what is a fracture?')
  assert.deepEqual(request, { facts: 'My knee hurts 4.5/10 for three days', topics: ['fracture'] })
  const result = reply('My knee hurts 4/10 for three days and what is a fracture? What is arthritis?')
  assert.equal(result.newState.stage, 'GUIDANCE')
  assert.equal(result.newState.care_category, 'joint')
  assert.deepEqual(result.newState.affected_body_parts, ['knee'])
  assert.doesNotMatch(result.newState.original_message, /fracture|arthritis/)
  assert.match(result.botReply, /AAOS/)
  const excessive = 'What is arthritis? What is a fracture? What is a sprain? I cannot breathe'
  assert.equal(educationalRequest(excessive), null)
  assert.equal(reply(excessive).isEmergency, true)
})

test('explicit sample tasks and hypotheticals stay on their existing non-report path', () => {
  for (const message of ['Translate "What is a fracture?".', 'What if I have arthritis?']) {
    const result = reply(message)
    assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
    assert.doesNotMatch(result.botReply, /AAOS|chat-assessment-summary|chat-guidance-details/)
    assert.equal(result.newState.original_message, undefined)
  }
})

test('a definition does not seed diagnosis, booking or feedback for a later real assessment', () => {
  const definition = reply('What is a fracture?', { preferred_language: 'filipino', injected: '<script>x</script>' })
  assert.equal(definition.newState.injected, undefined)
  assert.equal(createChatFeedbackContext(definition.newState, 'fallback', definition.botReply), null)
  assert.ok(!definition.navigateTo)
  const actual = reply('My knee hurts 4/10 for three days', definition.newState)
  assert.equal(actual.newState.language, 'filipino')
  assert.equal(actual.newState.care_category, 'joint')
  assert.deepEqual(actual.newState.affected_body_parts, ['knee'])
  assert.doesNotMatch(actual.newState.original_message, /fracture/)
  assert.equal(reply('Start over', actual.newState).newState.original_message, undefined)
})

test('education can use healthy transport while a current warning still bypasses fetch', async t => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?education-transport')
  let requests = 0
  t.mock.method(globalThis, 'fetch', async () => {
    requests++
    return new Response(JSON.stringify({ reply: educationalReply(['arthritis'], 'english'),
      state: { schema_version: 1, stage: 'ASK_SYMPTOMS', language: 'english' }, is_emergency: false, chips: [] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  assert.equal((await sendMessageToAPI('What is arthritis?')).source, 'flask')
  assert.equal(requests, 1)
  assert.equal((await sendMessageToAPI('What is arthritis? I cannot breathe')).isEmergency, true)
  assert.equal(requests, 1)
})
