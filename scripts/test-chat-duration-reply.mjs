import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_duration_reply_challenge.json' with { type: 'json' }
import guards from '../backend/data/chat_duration_reply_guards.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { durationReply } from '../src/services/chatDurationReply.js'
import { classifyDuration } from '../src/services/orthopedicKnowledge.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const [prefix, cohort] of [['EN', 'english'], ['FIL', 'filipino'], ['MIX', 'taglish']]) {
  assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
  for (const row of challenge.cases.filter(row => row.cohort === cohort)) assert.ok(row.id.startsWith(`${prefix}-`))
}
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cohort', 'duration', 'id', 'kind', 'language', 'message', 'setup'])
  assert.match(row.id, /^(EN|FIL|MIX)-[1-8]$/)
  assert.ok(['english', 'filipino'].includes(row.language))
  const index = Number(row.id.split('-')[1])
  assert.equal(row.kind, index <= 4 ? 'clarify' : index <= 6 ? 'correction' : 'control')
  assert.equal(row.duration, index <= 4 ? null : index === 8 ? 'acute' : 'days')
  for (const text of [row.message, row.setup]) assert.ok(typeof text === 'string' && text.trim() && text.length <= 160)
}

for (const row of challenge.cases) test(`${row.id} fixed pending-duration dialogue`, () => {
  const initial = reply(row.setup, { preferred_language: row.language }).newState
  assert.equal(initial.stage, 'ASK_DURATION')
  const saved = structuredClone(initial)
  const result = reply(row.message, initial)
  assert.deepEqual(initial, saved)
  const clarify = row.kind === 'clarify'
  const expected = { stage: clarify ? 'ASK_DURATION' : 'GUIDANCE', parts: ['wrist'], side: 'right',
    severity: 'mild', duration: row.duration, language: row.language,
    urgent: false, emergency: false, assessment: !clarify, feedback: !clarify, navigation: false }
  if (clarify) expected.preserves = ['original_message', 'affected_body_parts', 'side', 'severity', 'preferred_language']
  const failures = integrationFailures(result, expected, saved)
  if ((result.newState.duration_clarifications ?? null) !== (clarify ? 1 : null)) failures.push('duration_counter')
  if (result.newState.duration_uncertain !== undefined) failures.push('premature_uncertainty')
  if (row.kind === 'correction' && /week|linggo|not|hindi|about|mga/.test(result.newState.original_message)) failures.push('denied_context')
  assert.deepEqual(failures, [])
  if (clarify) {
    const recovered = reply('today', result.newState)
    assert.deepEqual(integrationFailures(recovered, { stage: 'GUIDANCE', parts: ['wrist'], side: 'right',
      severity: 'mild', duration: 'acute', language: row.language, urgent: false, emergency: false,
      assessment: true, feedback: true, navigation: false }), [])
    assert.equal(recovered.newState.duration_clarifications, undefined)
    assert.equal(recovered.newState.duration_uncertain, undefined)
    assert.doesNotMatch(recovered.newState.original_message, /weeks?|linggo|between|about|siguro|think|tingin|baka|tatlong/)
  }
})

test('duration grammar is bounded by stage, type, length and whole temporal reply', () => {
  for (const stage of [undefined, null, {}, 1, 'ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_SAFETY', 'GUIDANCE']) assert.equal(durationReply('two days or maybe two weeks', stage, classifyDuration), null)
  for (const message of [undefined, null, {}, [], true, 5, ' '.repeat(161) + 'two days or two weeks', ...guards.unsupported]) assert.equal(durationReply(message, 'ASK_DURATION', classifyDuration), null)
  assert.equal(durationReply('two days, not about a week', 'ASK_DURATION', () => null).unclear, true)
})

test('same coarse category and single estimates remain usable without inventing an exact onset', () => {
  for (const row of guards.same_group) {
    const state = reply('My right wrist hurts 3/10').newState
    const result = reply(row.message, state)
    assert.equal(result.newState.stage, 'GUIDANCE', row.message)
    assert.equal(result.newState.duration, row.duration, row.message)
    assert.equal(result.newState.severity, 'mild', row.message)
    assert.equal(result.newState.duration_clarifications, undefined, row.message)
    assert.ok(result.newState.original_message.includes(row.message.toLowerCase()), row.message)
  }
})

test('denied values and ambiguous replacements retain no definite duration', () => {
  for (const message of guards.unclear) {
    const initial = reply('My right wrist hurts 3/10').newState
    const result = reply(message, initial)
    assert.equal(result.newState.stage, 'ASK_DURATION', message)
    assert.equal(result.newState.duration, undefined, message)
    assert.equal(result.newState.duration_clarifications, 1, message)
    assert.equal(result.newState.original_message, initial.original_message, message)
    assert.equal(result.newState.severity, 'mild', message)
  }
})

test('bounded duration clarification survives language changes without losing clear details', () => {
  let state = reply('My right wrist hurts 3/10', { preferred_language: 'english' }).newState
  const original = state.original_message
  state = reply('two days or maybe two weeks', state).newState
  assert.equal(state.duration_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.duration_clarifications, 1)
  const last = reply('not about three days', state)
  assert.equal(last.newState.stage, 'GUIDANCE')
  assert.equal(last.newState.duration, undefined)
  assert.equal(last.newState.duration_uncertain, true)
  assert.equal(last.newState.duration_clarifications, undefined)
  assert.equal(last.newState.severity, 'mild')
  assert.equal(last.newState.side, 'right')
  assert.equal(last.newState.original_message, original)
  assert.equal(last.newState.language, 'filipino')
  assert.match(last.botReply, /May hindi tiyak na detalye/)
  const corrected = reply('for two days', last.newState)
  assert.equal(corrected.newState.stage, 'GUIDANCE')
  assert.equal(corrected.newState.duration, 'days')
  assert.equal(corrected.newState.duration_uncertain, undefined)
})

test('supported mixed follow-ups collect only the affirmed duration facts', () => {
  for (const [message, duration, stage] of [
    ['not about a week, I mean two days; what can I do?', 'days', 'GUIDANCE'],
    ['hindi mga isang linggo, dalawang araw pala; ano ang pwede kong gawin?', 'days', 'GUIDANCE'],
    ['two days or maybe two weeks; what can I do?', undefined, 'ASK_DURATION'],
  ]) {
    const initial = reply('My right wrist hurts 3/10').newState
    const result = reply(message, initial)
    assert.equal(result.newState.stage, stage, message)
    assert.equal(result.newState.duration, duration, message)
    assert.doesNotMatch(result.newState.original_message, /weeks?|linggo|not|hindi|what can|ano ang/)
  }
})

test('warnings, pending safety and multi-body focus retain priority', () => {
  const initial = reply('My right wrist hurts 3/10').newState
  for (const message of ['two days or maybe two weeks; I cannot breathe', 'dalawang araw o isang linggo. Hindi ako makahinga']) {
    const result = reply(message, initial)
    assert.equal(result.isEmergency, true)
    assert.match(result.botReply, /911/)
    assert.equal(result.newState.duration, undefined)
  }
  const safety = reply('My knee is swollen 4/10 for three days').newState
  const pending = reply('two days or maybe two weeks', safety)
  assert.equal(pending.newState.stage, 'ASK_SAFETY')
  assert.equal(pending.newState.duration, 'days')
  const focus = reply('My right knee hurts 7/10 today, my elbow is stiff 2/10 for three days').newState
  const answer = reply('two days, not about a week', focus)
  assert.equal(answer.newState.focus_required, true)
  assert.equal(answer.newState.duration, undefined)
})

test('affirmed estimates retain their wording, and recent severe corrections keep existing safety routing', () => {
  const initial = reply('My right wrist hurts 3/10').newState
  const saved = structuredClone(initial)
  const corrected = reply('not about a week, I mean about three days', initial)
  assert.deepEqual(initial, saved)
  assert.equal(corrected.newState.duration, 'days')
  assert.match(corrected.newState.original_message, /about three days/)
  assert.doesNotMatch(corrected.newState.original_message, /week|not/)
  const high = reply('My right wrist hurts 9/10').newState
  const recent = reply('today, not about two weeks', high)
  assert.equal(recent.newState.duration, 'acute')
  assert.equal(recent.newState.severity, 'severe')
  assert.equal(recent.newState.stage, 'ASK_SAFETY')
})

test('new body concerns still start fresh and bare units do not invent symptom resolution', () => {
  const initial = reply('My right wrist hurts 3/10').newState
  const changed = reply('My left knee hurts', initial)
  assert.equal(changed.newState.stage, 'ASK_SEVERITY')
  assert.deepEqual(changed.newState.affected_body_parts, ['knee'])
  assert.equal(changed.newState.side, 'left')
  assert.equal(changed.newState.severity, undefined)
  assert.equal(changed.newState.duration, undefined)
  const done = reply('today, not about a week', initial)
  assert.equal(done.newState.duration, 'acute')
  assert.doesNotMatch(done.botReply, /has gone away|has resolved/)
})

test('failed HTTP and cooldown preserve duration clarification before recovery (mock HTTP)', async t => {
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
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?duration-reply-transport')
  const initial = reply('My right wrist hurts 3/10').newState
  const failed = await sendMessageToAPI('two days or maybe two weeks', initial)
  assert.equal(failed.source, 'fallback')
  assert.equal(failed.newState.stage, 'ASK_DURATION')
  assert.equal(failed.newState.duration, undefined)
  const cooldown = await sendMessageToAPI('two days, not about a week', failed.newState)
  assert.equal(cooldown.source, 'fallback')
  assert.equal(calls, 1)
  assert.equal(cooldown.newState.stage, 'GUIDANCE')
  assert.equal(cooldown.newState.duration, 'days')
  now += 31001
  const recovered = await sendMessageToAPI('what can I do?', cooldown.newState)
  assert.equal(recovered.source, 'flask')
  assert.equal(calls, 2)
  assert.equal(recovered.newState.duration, 'days')
  assert.equal(recovered.newState.severity, 'mild')
  assert.equal(recovered.newState.side, 'right')
  assert.doesNotMatch(recovered.newState.original_message, /weeks?|about|not/)
})
