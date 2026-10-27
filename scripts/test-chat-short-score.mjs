import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_short_score_challenge.json' with { type: 'json' }
import guards from '../backend/data/chat_short_score_guards.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { shortPainScore as score } from '../src/services/chatShortScore.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const [prefix, cohort] of [['EN', 'english'], ['FIL', 'filipino'], ['MIX', 'taglish']]) {
  assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
  for (const row of challenge.cases.filter(row => row.cohort === cohort)) assert.ok(row.id.startsWith(`${prefix}-`))
}
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cohort', 'id', 'language', 'message', 'setup', 'severity'])
  assert.match(row.id, /^(EN|FIL|MIX)-[1-8]$/)
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(['mild', 'moderate', 'severe'].includes(row.severity))
  for (const value of [row.message, row.setup]) assert.ok(typeof value === 'string' && value.trim() && value.length <= 80)
}

for (const row of challenge.cases) test(`${row.id} fixed polite short-score answer`, () => {
  const initial = reply(row.setup, { preferred_language: row.language }).newState
  assert.equal(initial.stage, 'ASK_SEVERITY')
  const saved = structuredClone(initial)
  const result = reply(row.message, initial)
  assert.deepEqual(initial, saved)
  const state = result.newState
  assert.equal(state.stage, 'ASK_DURATION')
  assert.equal(state.severity, row.severity)
  assert.equal(state.duration, undefined)
  assert.equal(state.side, 'right')
  assert.deepEqual(state.affected_body_parts, ['wrist'])
  assert.equal(state.language, row.language)
  assert.equal(state.preferred_language, row.language)
  assert.equal(state.severity_uncertain, undefined)
  assert.equal(state.severity_clarifications, undefined)
  assert.notEqual(result.isUrgent, true)
  assert.notEqual(result.isEmergency, true)
  assert.equal(result.navigateTo, undefined)
  assert.doesNotMatch(result.botReply, /chat-assessment-summary|chat-guidance-details/)
})

test('digits and finite English/Filipino words include zero through ten', () => {
  for (let value = 0; value <= 10; value++) {
    for (const token of [String(value), guards.english[value], guards.filipino[value]]) {
      for (const message of [token, `${token} po`, `opo ${token}`, `${token} please!`, `please ${token}.`, `opo ${token} po`]) {
        assert.equal(score(message, 'ASK_SEVERITY'), value, message)
      }
    }
    const initial = reply('My right wrist hurts').newState
    const result = reply(`${value} po`, initial)
    assert.equal(result.newState.stage, 'ASK_DURATION')
    assert.equal(result.newState.severity, value <= 3 ? 'mild' : value <= 6 ? 'moderate' : 'severe')
    assert.doesNotMatch(result.botReply, /resolved|has gone away/i)
  }
})

test('the short-answer parser does not run outside pending severity or accept non-string inputs', () => {
  for (const stage of [undefined, null, 'ASK_SYMPTOMS', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 'ask_severity', {}, 1]) {
    assert.equal(score('2 po', stage), null)
  }
  for (const message of [null, undefined, 2, true, {}, [], ' '.repeat(81) + '2 po']) assert.equal(score(message, 'ASK_SEVERITY'), null)
})

test('whole answers reject doses, ages, onset, negation, questions and ambiguous or invalid numbers', () => {
  for (const message of guards.invalid) {
    assert.equal(score(message, 'ASK_SEVERITY'), null, message)
    const initial = reply('My right wrist hurts').newState
    const result = reply(message, initial)
    assert.equal(result.newState.severity, undefined, message)
    assert.notEqual(result.newState.stage, 'GUIDANCE', message)
    assert.doesNotMatch(result.botReply, /chat-assessment-summary|chat-guidance-details/, message)
  }
})

test('a valid answer clears one failed clarification; language-only switches preserve that budget', () => {
  let state = reply('My right wrist hurts', { preferred_language: 'english' }).newState
  state = reply('2 mg po', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply('zero po', state).newState
  assert.equal(state.language, 'filipino')
  assert.equal(state.stage, 'ASK_DURATION')
  assert.equal(state.severity, 'mild')
  assert.equal(state.severity_clarifications, undefined)
  assert.equal(state.severity_uncertain, undefined)
})

test('known onset is preserved and standalone polite numbers cannot overwrite later stages', () => {
  const initial = reply('My right wrist hurts today').newState
  assert.equal(initial.duration, 'acute')
  const completed = reply('two po', initial)
  assert.equal(completed.newState.stage, 'GUIDANCE')
  assert.equal(completed.newState.duration, 'acute')
  assert.equal(completed.newState.side, 'right')
  assert.equal(completed.newState.severity, 'mild')
  for (const state of [reply('My wrist hurts 4/10').newState, reply('My wrist hurts 4/10 today').newState]) {
    assert.equal(reply('2 po', state).newState.severity, 'moderate')
  }
  assert.equal(reply('2 po').newState.severity, undefined)
})

test('a score alongside a supported follow-up question updates facts but does not skip onset', () => {
  for (const message of ['two po; what can I do?', 'dalawa po; ano ang pwede kong gawin?']) {
    const initial = reply('My right wrist hurts').newState
    const result = reply(message, initial)
    assert.equal(result.newState.stage, 'ASK_DURATION')
    assert.equal(result.newState.severity, 'mild')
    assert.equal(result.newState.duration, undefined)
    assert.doesNotMatch(result.botReply, /chat-assessment-summary|chat-guidance-details/)
  }
})

test('current warnings and pending safety screens take priority over short-score parsing', () => {
  const initial = reply('My right wrist hurts').newState
  for (const message of ['2 po; I cannot breathe', '2 po. Hindi ako makahinga']) {
    const result = reply(message, initial)
    assert.equal(result.isEmergency, true)
    assert.equal(result.newState.severity, undefined)
    assert.match(result.botReply, /911/)
  }
  const safety = reply('My knee is swollen 4/10 for three days').newState
  assert.equal(safety.stage, 'ASK_SAFETY')
  const result = reply('2 po', safety)
  assert.equal(result.newState.stage, 'ASK_SAFETY')
  assert.equal(result.newState.severity, 'moderate')
})

test('an outage and cooldown accept short scores, then recover without losing the concern', async t => {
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
    calls++
    if (calls === 1) return Response.json({}, { status: 503 })
    const data = JSON.parse(init.body)
    const result = reply(data.message, data.state)
    return Response.json({ reply: result.botReply, state: result.newState, chips: result.showChips,
      is_emergency: Boolean(result.isEmergency), is_urgent: Boolean(result.isUrgent) })
  })
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?short-score-transport')
  const initial = reply('My right wrist hurts', { preferred_language: 'filipino' }).newState
  const failed = await sendMessageToAPI('lima po', initial)
  assert.equal(failed.source, 'fallback')
  assert.equal(failed.newState.stage, 'ASK_DURATION')
  assert.equal(failed.newState.severity, 'moderate')
  const cooldown = await sendMessageToAPI('Filipino please', failed.newState)
  assert.equal(cooldown.source, 'fallback')
  assert.equal(calls, 1)
  now += 31001
  const recovered = await sendMessageToAPI('ngayon', cooldown.newState)
  assert.equal(recovered.source, 'flask')
  assert.equal(calls, 2)
  assert.equal(recovered.newState.stage, 'GUIDANCE')
  assert.equal(recovered.newState.severity, 'moderate')
  assert.equal(recovered.newState.duration, 'acute')
  assert.equal(recovered.newState.side, 'right')
  assert.deepEqual(recovered.newState.affected_body_parts, ['wrist'])
})
