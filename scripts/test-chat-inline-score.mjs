import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_inline_score_challenge.json' with { type: 'json' }
import guards from '../backend/data/chat_inline_score_guards.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { initialScore } from '../src/services/chatInitialScore.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const [prefix, cohort] of [['EN', 'english'], ['FIL', 'filipino'], ['MIX', 'taglish']]) {
  assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
  for (const row of challenge.cases.filter(row => row.cohort === cohort)) assert.ok(row.id.startsWith(`${prefix}-`))
}
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cohort', 'duration', 'id', 'kind', 'language', 'message', 'part', 'side'])
  assert.match(row.id, /^(EN|FIL|MIX)-[1-8]$/)
  const index = Number(row.id.split('-')[1])
  assert.equal(row.kind, index <= 4 ? 'clarify' : index <= 6 ? 'correction' : index === 7 ? 'exact_control' : 'prior_control')
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(['wrist', 'elbow', 'shoulder', 'knee'].includes(row.part))
  assert.ok(['left', 'right'].includes(row.side))
  assert.ok(['acute', 'days', 'chronic'].includes(row.duration))
  assert.ok(typeof row.message === 'string' && row.message.trim() && row.message.length <= 320)
}

for (const row of challenge.cases) test(`${row.id} fixed sentence-internal score dialogue`, () => {
  const source = { preferred_language: row.language }
  const saved = structuredClone(source)
  const result = reply(row.message, source)
  assert.deepEqual(source, saved)
  const clarify = ['clarify', 'prior_control'].includes(row.kind)
  const failures = integrationFailures(result, { stage: clarify ? 'ASK_SEVERITY' : 'GUIDANCE',
    parts: [row.part], side: row.side, duration: row.duration, language: row.language,
    severity: clarify ? null : 'mild', urgent: false, emergency: false,
    assessment: !clarify, feedback: !clarify, navigation: false })
  if (result.newState.preferred_language !== row.language) failures.push('preference')
  if (result.newState.severity_uncertain !== undefined || result.newState.severity_clarifications !== undefined) failures.push('premature_attempt')
  if (row.kind !== 'exact_control' && /5\/10|4-6|7\/10|not|hindi|around|about|mga|think|tingin/.test(result.newState.original_message)) failures.push('rejected_context')
  assert.deepEqual(failures, [])
  if (clarify) {
    const recovered = reply('2 po', result.newState)
    assert.deepEqual(integrationFailures(recovered, { stage: 'GUIDANCE', parts: [row.part], side: row.side,
      duration: row.duration, language: row.language, severity: 'mild', urgent: false, emergency: false,
      assessment: true, feedback: true, navigation: false }), [])
    assert.equal(recovered.newState.severity_clarifications, undefined)
    assert.equal(recovered.newState.severity_uncertain, undefined)
    assert.doesNotMatch(recovered.newState.original_message, /5\/10|4-6|around|about|mga|think|tingin/)
  }
})

test('inline candidates move only a known trailing onset past the complete score clause', () => {
  assert.deepEqual(initialScore('My right wrist hurts around 5/10 today'), { facts: 'My right wrist hurts. today', score: null })
  assert.deepEqual(initialScore('My right wrist hurts not 7/10, I mean zero since yesterday'), { facts: 'My right wrist hurts. since yesterday', score: 0 })
  assert.deepEqual(initialScore('My right wrist hurts around five, for 3 hrs!'), { facts: 'My right wrist hurts. for 3 hrs', score: null })
})

test('inline candidate recognition retains stage, type, length and whole-clause bounds', () => {
  const message = 'My right wrist hurts around 5/10 today'
  for (const stage of [undefined, null, 'ASK_SYMPTOMS']) assert.ok(initialScore(message, stage))
  for (const stage of [{}, 1, false, 'ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 'new']) assert.equal(initialScore(message, stage), null)
  for (const value of [undefined, null, {}, [], true, 5, ' '.repeat(321) + message, ...guards.unsupported]) assert.equal(initialScore(value), null)
})

test('uncertain replacements and multiple denied values never become an affirmed score', () => {
  for (const row of guards.unclear) {
    const result = reply(row.message)
    assert.equal(result.newState.stage, 'ASK_SEVERITY', row.message)
    assert.equal(result.newState.severity, undefined, row.message)
    assert.equal(result.newState.duration, row.duration, row.message)
    assert.equal(result.newState.side, 'right', row.message)
    assert.deepEqual(result.newState.affected_body_parts, ['wrist'], row.message)
    assert.equal(result.newState.severity_clarifications, undefined, row.message)
    assert.doesNotMatch(result.newState.original_message, /7\/10|3\/10|4\/10|6\/10|about|around|siguro|not|hindi/)
  }
})

test('affirmed zero and high corrections retain the onset and existing medical routing', () => {
  const zero = reply('My right wrist hurts not 7/10, it is zero today')
  assert.equal(zero.newState.stage, 'GUIDANCE')
  assert.equal(zero.newState.severity, 'mild')
  assert.equal(zero.newState.duration, 'acute')
  assert.doesNotMatch(zero.newState.original_message, /not|7\/10/)
  assert.doesNotMatch(zero.botReply, /has gone away|has resolved/)
  for (const [onset, duration, stage] of [['today', 'acute', 'ASK_SAFETY'], ['for three days', 'days', 'GUIDANCE']]) {
    const high = reply(`My right wrist hurts 9/10, not around three ${onset}`)
    assert.equal(high.newState.stage, stage)
    assert.equal(high.newState.severity, 'severe')
    assert.equal(high.newState.duration, duration)
    assert.doesNotMatch(high.newState.original_message, /not|around/)
  }
})

test('initial clarification and language changes preserve the bounded answer budget', () => {
  let state = reply('My right wrist hurts around 5/10 today', { preferred_language: 'english' }).newState
  const original = state.original_message
  assert.equal(state.severity_clarifications, undefined)
  state = reply('Filipino please', state).newState
  assert.equal(state.severity_clarifications, undefined)
  state = reply('not around 5/10', state).newState
  assert.equal(state.severity_clarifications, 1)
  const last = reply('sa tingin ko 5/10 po', state)
  assert.equal(last.newState.stage, 'GUIDANCE')
  assert.equal(last.newState.severity, undefined)
  assert.equal(last.newState.severity_uncertain, true)
  assert.equal(last.newState.severity_clarifications, undefined)
  assert.equal(last.newState.original_message, original)
  assert.equal(last.newState.duration, 'acute')
  assert.equal(last.newState.language, 'filipino')
  assert.match(last.botReply, /May hindi tiyak na detalye/)
})

test('mixed self-care questions preserve initial facts rather than the qualifier or question', () => {
  for (const message of ['My right wrist hurts around 5/10 today; what can I do?',
    'Masakit ang kanang pulso ko mga 5/10 ngayon; ano ang pwede kong gawin?']) {
    const source = { preferred_language: 'filipino' }
    const saved = structuredClone(source)
    const result = reply(message, source)
    assert.deepEqual(source, saved)
    assert.equal(result.newState.stage, 'ASK_SEVERITY')
    assert.equal(result.newState.severity, undefined)
    assert.equal(result.newState.duration, 'acute')
    assert.equal(result.newState.side, 'right')
    assert.doesNotMatch(result.newState.original_message, /around|mga|5\/10|what can|ano ang/)
  }
})

test('raw warning and report/focus priority are not bypassed by moving onset text', () => {
  for (const message of ['My right wrist hurts, I cannot breathe, around 5/10 today',
    'Masakit ang kanang pulso ko, hindi ako makahinga, mga 5/10 ngayon']) {
    const result = reply(message)
    assert.equal(result.isEmergency, true)
    assert.match(result.botReply, /911/)
    assert.equal(result.newState.severity, undefined)
  }
  const focus = reply('My right knee hurts 7/10 today, my elbow is stiff 2/10 for three days, around 5/10 yesterday')
  assert.equal(focus.newState.focus_required, true)
  assert.equal(focus.newState.severity, undefined)
  const sample = reply('What if my right wrist hurts around 5/10 today?')
  assert.equal(sample.newState.severity, undefined)
  assert.doesNotMatch(sample.botReply, /chat-assessment-summary|chat-guidance-details/)
})

test('supported conjunctions and onset particles preserve clear facts and caller immutability', () => {
  for (const message of ['My left wrist hurts and around 5/10 for 3 hrs',
    'Masakit ang kaliwang pulso ko at mga 5/10 kanina po.']) {
    const source = { stage: 'ASK_SYMPTOMS', preferred_language: 'filipino' }
    const saved = structuredClone(source)
    const result = reply(message, source)
    assert.deepEqual(source, saved)
    assert.equal(result.newState.stage, 'ASK_SEVERITY')
    assert.equal(result.newState.side, 'left')
    assert.equal(result.newState.duration, 'acute')
    const completed = reply('2 po', result.newState)
    assert.equal(completed.newState.stage, 'GUIDANCE')
    assert.equal(completed.newState.severity, 'mild')
  }
})

test('failed HTTP and cooldown retain an inline onset before recovery (mock HTTP)', async t => {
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
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?inline-score-transport')
  const failed = await sendMessageToAPI('My right wrist hurts around 5/10 for three days', { preferred_language: 'english' })
  assert.equal(failed.source, 'fallback')
  assert.equal(failed.newState.stage, 'ASK_SEVERITY')
  assert.equal(failed.newState.severity, undefined)
  assert.equal(failed.newState.duration, 'days')
  const cooldown = await sendMessageToAPI('2 po', failed.newState)
  assert.equal(cooldown.source, 'fallback')
  assert.equal(calls, 1)
  assert.equal(cooldown.newState.stage, 'GUIDANCE')
  now += 31001
  const recovered = await sendMessageToAPI('what can I do?', cooldown.newState)
  assert.equal(recovered.source, 'flask')
  assert.equal(calls, 2)
  assert.equal(recovered.newState.severity, 'mild')
  assert.equal(recovered.newState.side, 'right')
  assert.equal(recovered.newState.duration, 'days')
  assert.doesNotMatch(recovered.newState.original_message, /around|5\/10/)
})
