import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_score_statement_challenge.json' with { type: 'json' }
import guards from '../backend/data/chat_score_statement_guards.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { scoreStatement as statement } from '../src/services/chatScoreStatement.js'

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
  const index = Number(row.id.split('-')[1])
  assert.equal(row.kind, index <= 4 ? 'clarify' : index <= 6 ? 'correction' : 'control')
  for (const value of [row.message, row.setup]) assert.ok(typeof value === 'string' && value.trim() && value.length <= 160)
}

for (const row of challenge.cases) test(`${row.id} fixed negated/qualified score dialogue`, () => {
  const initial = reply(row.setup, { preferred_language: row.language }).newState
  assert.equal(initial.stage, 'ASK_SEVERITY')
  const saved = structuredClone(initial)
  const result = reply(row.message, initial)
  assert.deepEqual(initial, saved)
  const clarify = row.kind === 'clarify'
  const expected = { stage: clarify ? 'ASK_SEVERITY' : 'GUIDANCE', parts: ['wrist'], side: 'right',
    severity: clarify ? null : 'mild', duration: 'acute', language: row.language,
    urgent: false, emergency: false, assessment: !clarify, feedback: !clarify, navigation: false }
  if (clarify) expected.preserves = ['original_message', 'side', 'duration', 'affected_body_parts', 'preferred_language']
  const failures = integrationFailures(result, expected, saved)
  if ((result.newState.severity_clarifications ?? null) !== (clarify ? 1 : null)) failures.push('clarification_counter')
  if (result.newState.severity_uncertain !== undefined) failures.push('premature_uncertainty')
  if (row.kind === 'correction' && /7\/10|not|hindi|about|mga|around/.test(result.newState.original_message)) failures.push('denied_context')
  assert.deepEqual(failures, [])
  if (clarify) {
    const recovered = reply('2 po', result.newState)
    assert.equal(recovered.newState.stage, 'GUIDANCE')
    assert.equal(recovered.newState.severity, 'mild')
    assert.equal(recovered.newState.duration, 'acute')
    assert.equal(recovered.newState.side, 'right')
    assert.equal(recovered.newState.language, row.language)
    assert.equal(recovered.newState.severity_uncertain, undefined)
    assert.equal(recovered.newState.severity_clarifications, undefined)
    assert.doesNotMatch(recovered.newState.original_message, /5\/10|4-6|think|tingin|about|around/)
  }
})

test('finite statement grammar keeps uncertain replacements unclear and extracts only affirmed corrections', () => {
  for (const message of guards.unclear) assert.deepEqual(statement(message, 'ASK_SEVERITY'), { kind: 'unclear', score: null }, message)
  for (const row of guards.corrections) assert.deepEqual(statement(row.message, 'ASK_SEVERITY'), { kind: 'correction', score: row.score }, row.message)
})

test('whole-statement parsing is bounded by stage, type, length and finite syntax', () => {
  for (const stage of [undefined, null, {}, 1, 'ASK_SYMPTOMS', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 'ask_severity']) {
    assert.equal(statement('not around 5/10', stage), null)
  }
  for (const message of [undefined, null, {}, [], true, 5, ' '.repeat(161) + 'not around 5/10', ...guards.outside_grammar]) {
    assert.equal(statement(message, 'ASK_SEVERITY'), null)
  }
})

test('uncertain or doubly denied corrections preserve the complaint without assigning a score', () => {
  for (const message of guards.unclear) {
    const initial = reply('My right wrist hurts today').newState
    const result = reply(message, initial)
    assert.equal(result.newState.stage, 'ASK_SEVERITY', message)
    assert.equal(result.newState.severity, undefined, message)
    assert.equal(result.newState.original_message, initial.original_message, message)
    assert.equal(result.newState.severity_clarifications, 1, message)
    assert.doesNotMatch(result.botReply, /chat-assessment-summary|chat-guidance-details/)
  }
})

test('bounded clarification survives language changes and records uncertainty instead of looping', () => {
  let state = reply('My right wrist hurts today', { preferred_language: 'english' }).newState
  const original = state.original_message
  state = reply('not around 5/10', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.severity_clarifications, 1)
  const result = reply('sa tingin ko 5/10 po', state)
  assert.equal(result.newState.stage, 'GUIDANCE')
  assert.equal(result.newState.severity, undefined)
  assert.equal(result.newState.severity_uncertain, true)
  assert.equal(result.newState.severity_clarifications, undefined)
  assert.equal(result.newState.original_message, original)
  assert.equal(result.newState.side, 'right')
  assert.equal(result.newState.duration, 'acute')
  assert.equal(result.newState.language, 'filipino')
  assert.match(result.botReply, /May hindi tiyak na detalye/)
  assert.doesNotMatch(result.botReply, /chat-assessment-summary|chat-guidance-details/)
})

test('zero is an affirmed correction, not proof of resolution, and missing onset is collected', () => {
  let state = reply('My right wrist hurts').newState
  state = reply('not 4-6/10', state).newState
  const corrected = reply('not 7/10, it is zero', state)
  assert.equal(corrected.newState.stage, 'ASK_DURATION')
  assert.equal(corrected.newState.severity, 'mild')
  assert.equal(corrected.newState.duration, undefined)
  assert.equal(corrected.newState.severity_clarifications, undefined)
  assert.doesNotMatch(corrected.newState.original_message, /7\/10|4-6|not/)
  const completed = reply('today', corrected.newState)
  assert.equal(completed.newState.stage, 'GUIDANCE')
  assert.equal(completed.newState.duration, 'acute')
  assert.equal(completed.newState.severity, 'mild')
  assert.doesNotMatch(completed.botReply, /has gone away|has resolved/i)
})

test('supported follow-up questions use the corrected fact without storing the denied clause', () => {
  for (const [message, severity, stage] of [
    ['not about 7/10, I mean 3/10; what can I do?', 'mild', 'GUIDANCE'],
    ['hindi mga 7/10, 3/10 pala; ano ang pwede kong gawin?', 'mild', 'GUIDANCE'],
    ['I think 5/10; what can I do?', undefined, 'ASK_SEVERITY'],
  ]) {
    const initial = reply('My right wrist hurts today').newState
    const result = reply(message, initial)
    assert.equal(result.newState.stage, stage, message)
    assert.equal(result.newState.severity, severity, message)
    assert.doesNotMatch(result.newState.original_message, /7\/10|think|about|mga|what can|ano ang/)
  }
})

test('safety warnings, pending safety and body focus precede statement collection', () => {
  const initial = reply('My right wrist hurts today').newState
  for (const message of ['not around 5/10; I cannot breathe', 'hindi mga 5/10 po. Hindi ako makahinga']) {
    const result = reply(message, initial)
    assert.equal(result.isEmergency, true)
    assert.equal(result.newState.severity, undefined)
    assert.match(result.botReply, /911/)
  }
  const safety = reply('My knee is swollen 4/10 for three days').newState
  const result = reply('not around 5/10', safety)
  assert.equal(result.newState.stage, 'ASK_SAFETY')
  assert.equal(result.newState.severity, 'moderate')
  const focus = reply('My right knee hurts 7/10 today, my elbow is stiff 2/10 for three days').newState
  const pending = reply('not about 7/10, I mean 3/10', focus)
  assert.equal(pending.newState.focus_required, true)
  assert.equal(pending.newState.severity, undefined)
})

test('affirmed high corrections retain existing safety routing and do not mutate caller state', () => {
  const initial = reply('My right wrist hurts today').newState
  const saved = structuredClone(initial)
  const result = reply('9/10, not around three', initial)
  assert.deepEqual(initial, saved)
  assert.equal(result.newState.severity, 'severe')
  assert.equal(result.newState.stage, 'ASK_SAFETY')
  assert.equal(result.newState.side, 'right')
  assert.equal(result.newState.duration, 'acute')
  assert.doesNotMatch(result.newState.original_message, /not|around|three/)
})

test('failed HTTP and cooldown retain a safe correction before recovery (mock HTTP)', async t => {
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
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?score-statement-transport')
  const initial = reply('My right wrist hurts today').newState
  const failed = await sendMessageToAPI('not around 5/10', initial)
  assert.equal(failed.source, 'fallback')
  assert.equal(failed.newState.stage, 'ASK_SEVERITY')
  assert.equal(failed.newState.severity, undefined)
  const cooldown = await sendMessageToAPI('2 po, not around 7/10', failed.newState)
  assert.equal(cooldown.source, 'fallback')
  assert.equal(calls, 1)
  assert.equal(cooldown.newState.stage, 'GUIDANCE')
  assert.equal(cooldown.newState.severity, 'mild')
  assert.doesNotMatch(cooldown.newState.original_message, /7\/10|5\/10|not|around/)
  now += 31001
  const recovered = await sendMessageToAPI('what can I do?', cooldown.newState)
  assert.equal(recovered.source, 'flask')
  assert.equal(calls, 2)
  assert.equal(recovered.newState.severity, 'mild')
  assert.equal(recovered.newState.side, 'right')
  assert.equal(recovered.newState.duration, 'acute')
})
