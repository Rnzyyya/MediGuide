import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_initial_score_challenge.json' with { type: 'json' }
import guards from '../backend/data/chat_initial_score_guards.json' with { type: 'json' }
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
  assert.equal(row.kind, index <= 4 ? 'clarify' : index <= 6 ? 'correction' : 'control')
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(['wrist', 'elbow', 'shoulder', 'knee'].includes(row.part))
  assert.ok(['left', 'right'].includes(row.side))
  assert.ok(['acute', 'days', 'chronic'].includes(row.duration))
  assert.ok(typeof row.message === 'string' && row.message.trim() && row.message.length <= 320)
}

for (const row of challenge.cases) test(`${row.id} fixed initial all-in-one score dialogue`, () => {
  const input = { preferred_language: row.language }
  const saved = structuredClone(input)
  const result = reply(row.message, input)
  assert.deepEqual(input, saved)
  const clarify = row.kind === 'clarify'
  const failures = integrationFailures(result, { stage: clarify ? 'ASK_SEVERITY' : 'GUIDANCE',
    parts: [row.part], side: row.side, duration: row.duration, language: row.language,
    severity: clarify ? null : 'mild', urgent: false, emergency: false,
    assessment: !clarify, feedback: !clarify, navigation: false })
  if (result.newState.preferred_language !== row.language) failures.push('preference')
  if (result.newState.severity_uncertain !== undefined || result.newState.severity_clarifications !== undefined) failures.push('premature_attempt')
  if (row.kind !== 'control' && /5\/10|4-6|7\/10|not|hindi|around|about|mga|think|tingin/.test(result.newState.original_message)) failures.push('rejected_context')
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

test('initial candidate parsing is bounded by stage, type and whole suffix', () => {
  const message = 'My right wrist hurts today, around 5/10'
  for (const stage of [undefined, null, 'ASK_SYMPTOMS']) {
    assert.deepEqual(initialScore(message, stage), { facts: 'My right wrist hurts today', score: null })
  }
  for (const stage of [{}, 1, false, 'ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 'new']) assert.equal(initialScore(message, stage), null)
  for (const value of [undefined, null, {}, [], true, 5, ' '.repeat(321) + message, 'around 5/10', ', around 5/10']) assert.equal(initialScore(value), null)
})

test('unsupported suffixes are not extracted as pain scores', () => {
  for (const suffix of guards.unsupported_suffixes) assert.equal(initialScore(`My right wrist hurts today; ${suffix}`), null, suffix)
})

test('uncertain replacements and denied pairs retain only the clear complaint', () => {
  for (const suffix of guards.unclear_suffixes) {
    const result = reply(`My right wrist hurts today; ${suffix}`)
    assert.equal(result.newState.stage, 'ASK_SEVERITY', suffix)
    assert.equal(result.newState.severity, undefined, suffix)
    assert.equal(result.newState.original_message, 'my right wrist hurts today', suffix)
    assert.equal(result.newState.severity_clarifications, undefined, suffix)
    assert.equal(result.newState.side, 'right', suffix)
    assert.equal(result.newState.duration, 'acute', suffix)
  }
})

test('initial zero correction collects missing onset and high correction retains safety routing', () => {
  const zero = reply('My right wrist hurts; not 7/10, it is zero')
  assert.equal(zero.newState.stage, 'ASK_DURATION')
  assert.equal(zero.newState.severity, 'mild')
  assert.equal(zero.newState.duration, undefined)
  assert.doesNotMatch(zero.newState.original_message, /not|7\/10/)
  const completed = reply('today', zero.newState)
  assert.equal(completed.newState.stage, 'GUIDANCE')
  assert.equal(completed.newState.duration, 'acute')
  assert.doesNotMatch(completed.botReply, /has gone away|has resolved/)
  const high = reply('My right wrist hurts today; 9/10, not around three')
  assert.equal(high.newState.severity, 'severe')
  assert.equal(high.newState.stage, 'ASK_SAFETY')
  assert.doesNotMatch(high.newState.original_message, /not|around|three/)
})

test('first-message clarification does not consume a pending-answer attempt or loop indefinitely', () => {
  let state = reply('My right wrist hurts today; I think 5/10', { preferred_language: 'english' }).newState
  const original = state.original_message
  assert.equal(state.severity_clarifications, undefined)
  state = reply('not around 5/10', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.severity_clarifications, 1)
  const last = reply('sa tingin ko 5/10 po', state)
  assert.equal(last.newState.stage, 'GUIDANCE')
  assert.equal(last.newState.severity, undefined)
  assert.equal(last.newState.severity_uncertain, true)
  assert.equal(last.newState.severity_clarifications, undefined)
  assert.equal(last.newState.language, 'filipino')
  assert.equal(last.newState.original_message, original)
  assert.match(last.botReply, /May hindi tiyak na detalye/)
})

test('supported mixed follow-ups collect initial facts without storing the question', () => {
  for (const message of ['My right wrist hurts today, around 5/10; what can I do?',
    'Masakit ang kanang pulso ko ngayon, mga 5/10 po; ano ang pwede kong gawin?']) {
    const result = reply(message)
    assert.equal(result.newState.stage, 'ASK_SEVERITY')
    assert.equal(result.newState.severity, undefined)
    assert.equal(result.newState.side, 'right')
    assert.equal(result.newState.duration, 'acute')
    assert.doesNotMatch(result.newState.original_message, /5\/10|around|mga|what can|ano ang/)
  }
})

test('raw warnings, report scope, multiple-body focus and pending safety stay ahead of initial score collection', () => {
  for (const message of ['My right wrist hurts today, around 5/10; I cannot breathe',
    'Masakit ang kanang pulso ko ngayon, mga 5/10 po. Hindi ako makahinga']) {
    const result = reply(message)
    assert.equal(result.isEmergency, true)
    assert.match(result.botReply, /911/)
    assert.equal(result.newState.severity, undefined)
  }
  const focus = reply('My right knee hurts 7/10 today, my elbow is stiff 2/10 for three days; around 5/10')
  assert.equal(focus.newState.focus_required, true)
  assert.equal(focus.newState.severity, undefined)
  const sample = reply('What if my right wrist hurts today, around 5/10?')
  assert.equal(sample.newState.severity, undefined)
  assert.doesNotMatch(sample.botReply, /chat-assessment-summary|chat-guidance-details/)
  const safety = reply('My knee is swollen 4/10 for three days').newState
  const pending = reply('not around 5/10', safety)
  assert.equal(pending.newState.stage, 'ASK_SAFETY')
  assert.equal(pending.newState.safety_screen, safety.safety_screen)
})

test('clear abbreviated onset, caller state and the existing exact-score flow remain intact', () => {
  const input = { stage: 'ASK_SYMPTOMS', preferred_language: 'english' }
  const saved = structuredClone(input)
  const initial = reply('My left wrist hurts for 3 hrs; maybe 5/10', input)
  assert.deepEqual(input, saved)
  assert.equal(initial.newState.stage, 'ASK_SEVERITY')
  assert.equal(initial.newState.duration, 'acute')
  assert.equal(initial.newState.side, 'left')
  const done = reply('2 po', initial.newState)
  assert.equal(done.newState.stage, 'GUIDANCE')
  assert.equal(done.newState.severity, 'mild')
  assert.equal(done.newState.duration, 'acute')
  assert.equal(reply('My right wrist hurts 3/10 today').newState.severity, 'mild')
})

test('failed HTTP and cooldown preserve initial facts before recovery (mock HTTP)', async t => {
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
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?initial-score-transport')
  const failed = await sendMessageToAPI('My right wrist hurts today, around 5/10', { preferred_language: 'english' })
  assert.equal(failed.source, 'fallback')
  assert.equal(failed.newState.stage, 'ASK_SEVERITY')
  assert.equal(failed.newState.severity, undefined)
  assert.doesNotMatch(failed.newState.original_message, /5\/10|around/)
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
  assert.equal(recovered.newState.duration, 'acute')
})
