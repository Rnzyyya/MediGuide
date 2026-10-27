import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_initial_duration_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import guards from '../backend/data/chat_initial_duration_guards.json' with { type: 'json' }
import { initialDuration } from '../src/services/chatInitialDuration.js'
import { classifyDuration } from '../src/services/orthopedicKnowledge.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
for (const row of challenge.cases) {
  assert.match(row.id, /^(EN|FIL|MIX)-[1-8]$/)
  assert.equal(row.cohort, { EN: 'english', FIL: 'filipino', MIX: 'taglish' }[row.id.split('-')[0]])
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(typeof row.message === 'string' && row.message.length <= 320 && row.message.startsWith(row.facts))
  const group = Number(row.id.split('-')[1])
  assert.equal(row.kind, group <= 4 ? 'clarify' : group <= 6 ? 'correction' : group === 7 ? 'estimate' : 'same_group')
  assert.equal(row.duration, group <= 4 ? null : 'days')
}

for (const row of challenge.cases) test(`${row.id} fixed initial-duration dialogue`, () => {
  const source = { preferred_language: row.language }
  const saved = structuredClone(source)
  const result = reply(row.message, source)
  assert.deepEqual(source, saved)
  const state = result.newState
  const clarify = row.kind === 'clarify'
  const expected = { stage: clarify ? 'ASK_DURATION' : 'GUIDANCE', affected_body_parts: ['wrist'], side: 'right', severity: 'mild',
    duration: row.duration, language: row.language, preferred_language: row.language,
    duration_clarifications: null, duration_uncertain: null, urgent: false, emergency: false, assessment: !clarify, navigation: false }
  const actual = { ...state, urgent: result.isUrgent === true, emergency: result.isEmergency === true,
    assessment: /chat-assessment-summary|chat-guidance-details/.test(result.botReply), navigation: Boolean(result.navigateTo) }
  const failures = Object.entries(expected).filter(([key, value]) => JSON.stringify(actual[key] ?? null) !== JSON.stringify(value)).map(([key]) => key)
  if (clarify && state.original_message !== row.facts.toLowerCase()) failures.push('uncertain_history')
  if (!clarify && !state.original_message.includes(row.affirmed)) failures.push('affirmed_history')
  if (row.kind === 'correction' && /weeks?|linggo|not|hindi|about|mga/.test(state.original_message)) failures.push('denied_history')
  assert.deepEqual(failures, [])
  if (clarify) {
    const recovered = reply('today', state)
    assert.equal(recovered.newState.stage, 'GUIDANCE')
    assert.equal(recovered.newState.duration, 'acute')
    assert.equal(recovered.newState.severity, 'mild')
    assert.equal(recovered.newState.side, 'right')
    assert.equal(recovered.newState.language, row.language)
    assert.equal(recovered.newState.duration_clarifications, undefined)
    assert.equal(recovered.newState.duration_uncertain, undefined)
    assert.doesNotMatch(recovered.newState.original_message, /weeks?|linggo|about|mga|siguro|not|hindi/)
    assert.match(recovered.botReply, /chat-assessment-summary|chat-guidance-details/)
  }
})

test('initial-duration helper has finite stage, type, length and score-clause bounds', () => {
  const message = challenge.cases[0].message
  for (const stage of ['ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 1, {}]) assert.equal(initialDuration(message, stage, classifyDuration), null)
  for (const text of [null, {}, [], true, 1, ' '.repeat(321) + message, ...guards.unsupported]) assert.equal(initialDuration(text, null, classifyDuration), null)
  assert.equal(initialDuration(message, 'ASK_SYMPTOMS', classifyDuration).answer.unclear, true)
})

test('a fresh complaint needs an affirmed specific body concern before splitting', () => {
  const unknown = reply('I have pain 3/10 for two days or maybe two weeks')
  assert.equal(unknown.newState.stage, 'ASK_SYMPTOMS')
  assert.deepEqual(unknown.newState.affected_body_parts, [])
  const focused = reply('My right knee hurts 3/10, my left elbow hurts 6/10 for two days or maybe two weeks')
  assert.equal(focused.newState.focus_required, true)
  assert.notEqual(focused.newState.stage, 'GUIDANCE')
})

test('affirmed corrections and same-category alternatives preserve only their selected wording', () => {
  for (const row of guards.clear) {
    const result = reply(row.message)
    assert.equal(result.newState.stage, 'GUIDANCE')
    assert.equal(result.newState.duration, 'days')
    assert.equal(result.newState.severity, 'mild')
    assert.ok(result.newState.original_message.includes(row.text))
    assert.doesNotMatch(result.newState.original_message, /weeks?|linggo|not|hindi|about|mga/)
  }
})

test('duration attempts remain bounded across a language change and later correction', () => {
  let state = reply(challenge.cases[0].message, { preferred_language: 'english' }).newState
  const original = state.original_message
  assert.equal(state.duration_clarifications, undefined)
  state = reply('not about three days', state).newState
  assert.equal(state.duration_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.duration_clarifications, 1)
  const uncertain = reply('two days or maybe two weeks', state)
  state = uncertain.newState
  assert.equal(state.stage, 'GUIDANCE')
  assert.equal(state.duration, undefined)
  assert.equal(state.duration_uncertain, true)
  assert.equal(state.original_message, original)
  assert.equal(state.severity, 'mild')
  assert.match(uncertain.botReply, /May hindi tiyak na detalye/)
  const corrected = reply('for two days', state)
  assert.equal(corrected.newState.duration, 'days')
  assert.equal(corrected.newState.duration_uncertain, undefined)
  assert.equal(corrected.newState.language, 'filipino')
})

test('raw warnings and severe recent safety screening keep priority', () => {
  for (const message of [challenge.cases[0].message + '; I cannot breathe', challenge.cases[8].message + '; Hindi ako makahinga']) {
    const warning = reply(message)
    assert.equal(warning.isEmergency, true)
    assert.match(warning.botReply, /911/)
    assert.equal(warning.newState.duration, undefined)
  }
  const severe = reply('My right wrist hurts 9/10 not about a week, I mean today')
  assert.equal(severe.newState.stage, 'ASK_SAFETY')
  assert.equal(severe.newState.safety_screen, 'joint_infection')
  assert.equal(severe.newState.severity, 'severe')
  assert.equal(severe.newState.duration, 'acute')
  const urgent = reply("I'm not sure", severe.newState)
  assert.equal(urgent.isUrgent, true)
  assert.equal(urgent.newState.safety_outcome, 'uncertain')
})

test('missing intensity is still collected first and clear verbal intensity survives', () => {
  const missing = reply('My right wrist hurts for two days or maybe two weeks')
  assert.equal(missing.newState.stage, 'ASK_SEVERITY')
  assert.equal(missing.newState.severity, undefined)
  assert.equal(missing.newState.duration, undefined)
  const next = reply('3/10', missing.newState)
  assert.equal(next.newState.stage, 'ASK_DURATION')
  assert.equal(next.newState.severity, 'mild')
  const verbal = reply('My right wrist has moderate pain for two days or maybe two weeks')
  assert.equal(verbal.newState.stage, 'ASK_DURATION')
  assert.equal(verbal.newState.severity, 'moderate')
})

test('supported mixed self-care questions use initial-duration parsing without storing the question', () => {
  for (const [message, stage, duration] of [
    [challenge.cases[0].message + '; what can I do?', 'ASK_DURATION', undefined],
    [guards.clear[0].message + '; what can I do?', 'GUIDANCE', 'days'],
  ]) {
    const result = reply(message)
    assert.equal(result.newState.stage, stage)
    assert.equal(result.newState.duration, duration)
    assert.equal(result.newState.severity, 'mild')
    assert.doesNotMatch(result.newState.original_message, /what can|weeks?|about|not/)
  }
})

test('reset starts a fresh initial-duration assessment without carrying old details', () => {
  const previous = reply('My left knee hurts 6/10 for two weeks').newState
  const snapshot = structuredClone(previous)
  const reset = reply('new symptoms', previous).newState
  assert.deepEqual(previous, snapshot)
  const next = reply(challenge.cases[0].message, reset)
  assert.equal(next.newState.stage, 'ASK_DURATION')
  assert.equal(next.newState.side, 'right')
  assert.equal(next.newState.severity, 'mild')
  assert.equal(next.newState.duration, undefined)
  assert.doesNotMatch(next.newState.original_message, /knee|6\/10|weeks?/)
})

test('initial-duration uncertainty survives a failed API and cooldown before recovery (mock HTTP)', async t => {
  t.mock.method(console, 'info', () => {})
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor)
    else delete globalThis.navigator
  })
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(new URL(url).pathname, '/api/chat')
    if (++calls === 1) return Response.json({}, { status: 503 })
    const data = JSON.parse(init.body)
    const result = reply(data.message, data.state)
    return Response.json({ reply: result.botReply, state: result.newState, chips: result.showChips,
      is_emergency: Boolean(result.isEmergency), is_urgent: Boolean(result.isUrgent) })
  })
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?initial-duration-transport')
  const failed = await sendMessageToAPI(challenge.cases[0].message, { preferred_language: 'english' })
  assert.equal(failed.source, 'fallback')
  assert.equal(failed.newState.stage, 'ASK_DURATION')
  const cooldown = await sendMessageToAPI('two days, not about a week', failed.newState)
  assert.equal(cooldown.source, 'fallback')
  assert.equal(calls, 1)
  assert.equal(cooldown.newState.duration, 'days')
  now += 31001
  const recovered = await sendMessageToAPI('what can I do?', cooldown.newState)
  assert.equal(recovered.source, 'flask')
  assert.equal(calls, 2)
  assert.equal(recovered.newState.severity, 'mild')
  assert.equal(recovered.newState.duration, 'days')
  assert.doesNotMatch(recovered.newState.original_message, /weeks?|about|not/)
})
