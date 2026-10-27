import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_score_ambiguity_challenge.json' with { type: 'json' }
import guards from '../backend/data/chat_score_ambiguity_guards.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { scoreAmbiguity as ambiguity } from '../src/services/chatScoreAmbiguity.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const [prefix, cohort] of [['EN', 'english'], ['FIL', 'filipino'], ['MIX', 'taglish']]) {
  assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
  for (const row of challenge.cases.filter(row => row.cohort === cohort)) assert.ok(row.id.startsWith(`${prefix}-`))
}
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cohort', 'id', 'kind', 'language', 'message', 'setup'])
  assert.match(row.id, /^(EN|FIL|MIX)-[1-8]$/)
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(['clarify', 'control'].includes(row.kind))
  assert.equal(row.kind, Number(row.id.split('-')[1]) <= 6 ? 'clarify' : 'control')
  for (const value of [row.message, row.setup]) assert.ok(typeof value === 'string' && value.trim() && value.length <= 80)
}

for (const row of challenge.cases) test(`${row.id} fixed approximate/conflicting score`, () => {
  const initial = reply(row.setup, { preferred_language: row.language }).newState
  assert.equal(initial.stage, 'ASK_SEVERITY')
  const saved = structuredClone(initial)
  const result = reply(row.message, initial)
  assert.deepEqual(initial, saved)
  const clarify = row.kind === 'clarify'
  const expected = { stage: clarify ? 'ASK_SEVERITY' : 'GUIDANCE', parts: ['wrist'], side: 'right',
    severity: clarify ? null : 'moderate', duration: 'acute', language: row.language,
    urgent: false, emergency: false, assessment: !clarify, feedback: !clarify, navigation: false }
  if (clarify) {
    expected.preserves = ['original_message', 'side', 'duration', 'affected_body_parts', 'preferred_language']
    expected.contains = [row.language === 'filipino' ? 'Pumili ng isang score' : 'Choose one score']
  }
  const failures = integrationFailures(result, expected, saved)
  if ((result.newState.severity_clarifications ?? null) !== (clarify ? 1 : null)) failures.push('clarification_counter')
  if (result.newState.severity_uncertain !== undefined) failures.push('premature_uncertainty')
  assert.deepEqual(failures, [])
})

test('finite whole-answer grammar recognizes estimates and two-to-four distinct alternatives', () => {
  for (const message of guards.approximate) assert.equal(ambiguity(message, 'ASK_SEVERITY'), 'approximate', message)
  for (const message of guards.alternatives) assert.equal(ambiguity(message, 'ASK_SEVERITY'), 'alternatives', message)
  for (const message of [...guards.duplicates, ...guards.outside_grammar]) assert.equal(ambiguity(message, 'ASK_SEVERITY'), null, message)
})

test('ambiguity recognition is stage-, type- and length-bounded', () => {
  for (const stage of [null, undefined, {}, 'ASK_SYMPTOMS', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 'ask_severity']) {
    assert.equal(ambiguity('about 5/10', stage), null)
  }
  for (const message of [null, undefined, {}, [], true, 5, `${' '.repeat(81)}about 5/10`]) assert.equal(ambiguity(message, 'ASK_SEVERITY'), null)
})

test('repeated ambiguity stays bounded, language switches preserve the attempt, and no score is guessed', () => {
  let state = reply('My right wrist hurts today', { preferred_language: 'english' }).newState
  const original = state.original_message
  state = reply('about 5/10', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.severity_clarifications, 1)
  assert.equal(state.original_message, original)
  const final = reply('4-6/10', state)
  assert.equal(final.newState.stage, 'GUIDANCE')
  assert.equal(final.newState.language, 'filipino')
  assert.equal(final.newState.severity, undefined)
  assert.equal(final.newState.severity_uncertain, true)
  assert.equal(final.newState.severity_clarifications, undefined)
  assert.equal(final.newState.original_message, original)
  assert.equal(final.newState.duration, 'acute')
  assert.equal(final.newState.side, 'right')
  assert.match(final.botReply, /May hindi tiyak na detalye/)
  assert.doesNotMatch(final.botReply, /chat-assessment-summary|chat-guidance-details/)
  const corrected = reply('3/10', final.newState)
  assert.equal(corrected.newState.stage, 'GUIDANCE')
  assert.equal(corrected.newState.severity, 'mild')
  assert.equal(corrected.newState.severity_uncertain, undefined)
})

test('missing onset is still collected after bounded uncertainty rather than invented', () => {
  let state = reply('My right wrist hurts').newState
  state = reply('around five', state).newState
  state = reply('between two and eight', state).newState
  assert.equal(state.stage, 'ASK_DURATION')
  assert.equal(state.severity_uncertain, true)
  assert.equal(state.severity, undefined)
  assert.equal(state.duration, undefined)
  const final = reply('today', state)
  assert.equal(final.newState.stage, 'GUIDANCE')
  assert.equal(final.newState.severity, undefined)
  assert.equal(final.newState.duration, 'acute')
  assert.match(final.botReply, /Some details are uncertain/)
})

test('a clear polite answer recovers without old estimates or stale uncertainty in the summary', () => {
  const initial = reply('My right wrist hurts today').newState
  const pending = reply('about 8/10', initial).newState
  const recovered = reply('2 po', pending)
  assert.equal(recovered.newState.stage, 'GUIDANCE')
  assert.equal(recovered.newState.severity, 'mild')
  assert.equal(recovered.newState.severity_clarifications, undefined)
  assert.equal(recovered.newState.severity_uncertain, undefined)
  assert.doesNotMatch(recovered.newState.original_message, /8\/10|about/)
  assert.equal(recovered.newState.duration, 'acute')
  assert.equal(recovered.newState.side, 'right')
  const stale = reply('4-6/10', { ...initial, severity: 'severe' })
  assert.equal(stale.newState.stage, 'ASK_SEVERITY')
  assert.equal(stale.newState.severity, undefined)
})

test('supported follow-up facts clarify without treating the question as a new symptom', () => {
  for (const message of ['about 5/10; what can I do?', 'mga 5/10 po; ano ang pwede kong gawin?']) {
    const initial = reply('My right wrist hurts today').newState
    const result = reply(message, initial)
    assert.equal(result.newState.stage, 'ASK_SEVERITY')
    assert.equal(result.newState.severity, undefined)
    assert.equal(result.newState.original_message, initial.original_message)
    assert.match(result.botReply, /Choose one score|Pumili ng isang score/)
  }
})

test('warnings, pending safety and multi-body focus retain priority', () => {
  const initial = reply('My right wrist hurts today').newState
  for (const message of ['about 5/10; I cannot breathe', 'mga 5/10 po. Hindi ako makahinga']) {
    const result = reply(message, initial)
    assert.equal(result.isEmergency, true)
    assert.equal(result.newState.severity, undefined)
    assert.match(result.botReply, /911/)
  }
  const safety = reply('My knee is swollen 4/10 for three days').newState
  const result = reply('about 5/10', safety)
  assert.equal(result.newState.stage, 'ASK_SAFETY')
  assert.equal(result.newState.severity, 'moderate')
  const focus = reply('My right knee hurts 7/10 today, my elbow is stiff 2/10 for three days').newState
  const stillPending = reply('about 5/10', focus)
  assert.equal(stillPending.newState.focus_required, true)
  assert.equal(stillPending.newState.severity, undefined)
})

test('repeated equivalent explicit values and exact polite scores retain existing behavior', () => {
  for (const message of guards.duplicates) {
    const result = reply(message, reply('My right wrist hurts today').newState)
    assert.notEqual(result.newState.stage, 'ASK_SEVERITY')
    assert.equal(result.newState.severity, message.startsWith('zero') ? 'mild' : 'moderate')
    assert.doesNotMatch(result.botReply, /Choose one score/)
  }
})

test('failed HTTP and cooldown clarify, then recover with an explicit score (mock HTTP)', async t => {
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
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?ambiguous-score-transport')
  const initial = reply('My right wrist hurts today').newState
  const failed = await sendMessageToAPI('4-6/10', initial)
  assert.equal(failed.source, 'fallback')
  assert.equal(failed.newState.stage, 'ASK_SEVERITY')
  assert.equal(failed.newState.severity, undefined)
  const cooldown = await sendMessageToAPI('Filipino please', failed.newState)
  assert.equal(cooldown.source, 'fallback')
  assert.equal(cooldown.newState.severity_clarifications, 1)
  assert.equal(calls, 1)
  now += 31001
  const recovered = await sendMessageToAPI('2 po', cooldown.newState)
  assert.equal(recovered.source, 'flask')
  assert.equal(calls, 2)
  assert.equal(recovered.newState.stage, 'GUIDANCE')
  assert.equal(recovered.newState.language, 'filipino')
  assert.equal(recovered.newState.severity, 'mild')
  assert.equal(recovered.newState.side, 'right')
  assert.equal(recovered.newState.duration, 'acute')
})
