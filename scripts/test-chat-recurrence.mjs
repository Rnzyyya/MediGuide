import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_recurrence_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { recurrenceRequest } from '../src/services/chatRecurrence.js'

assert.equal(challenge.cases.length, 18)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 18)
for (const language of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.input_language === language).length, 6)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['expected', 'id', 'input_language', 'language', 'message', 'setup'])
  assert.deepEqual(Object.keys(row.expected).sort(), ['duration', 'parts', 'severity', 'side', 'stage', 'urgent'])
  test(`${row.id} ${row.input_language}`, () => {
    let state = { preferred_language: row.language }
    for (const message of row.setup) state = reply(message, state).newState
    const saved = structuredClone(state)
    const result = reply(row.message, state)
    assert.deepEqual(state, saved, 'caller state is immutable')
    assert.equal(result.newState.language, row.language)
    assert.equal(result.newState.stage, row.expected.stage)
    assert.deepEqual(result.newState.affected_body_parts || [], row.expected.parts)
    for (const key of ['side', 'severity', 'duration']) assert.equal(result.newState[key] ?? null, row.expected[key], key)
    assert.equal(Boolean(result.isUrgent), row.expected.urgent)
    assert.notEqual(result.isEmergency, true)
    assert.doesNotMatch(result.botReply, /Conversation restarted|Na-restart/)
    if (!row.expected.parts.length) assert.match(result.botReply, row.language === 'filipino' ? /Aling bahagi/ : /Which body part/)
    if (row.expected.urgent) assert.match(result.botReply, /today|ngayong araw/)
    if (row.expected.stage === 'ASK_SEVERITY') assert.doesNotMatch(result.newState.original_message, /5\/10|three days|tatlong araw/)
  })
}

test('recurrence grammar is bounded and does not accept denials, hypothetical or question reports', () => {
  for (const message of ['It did not come back', 'Hindi masakit ulit', 'What if it came back', 'It came back?',
    'Maybe the pain is back', 'The pain is back but I cannot breathe', 'The pain is back 11/10',
    'It came back for my friend', 'Less painful now', 'Simula ulit', `${' '.repeat(2001)}Masakit ulit`]) {
    assert.equal(recurrenceRequest(message), null, message)
  }
})

test('explicit restart remains available but ulit within an unmatched complaint does not reset', () => {
  const state = reply('My knee hurts 5/10 for three days').newState
  for (const message of ['Ulit', 'Simula ulit', 'Start over']) {
    assert.match(reply(message, state).botReply, /restarted|Na-restart/)
  }
  assert.doesNotMatch(reply('Masakit ulit ang tuhod ko kapag tumatakbo', state).botReply, /restarted|Na-restart/)
})

test('fresh detail questions complete without resurrecting old onset, scores or clarification budgets', () => {
  const state = { ...reply('My right wrist hurts 7/10 for two weeks').newState,
    severity_uncertain: true, duration_uncertain: true, severity_clarifications: 1, duration_clarifications: 1 }
  const saved = structuredClone(state)
  const first = reply('It came back', state)
  assert.deepEqual(state, saved)
  assert.equal(first.newState.stage, 'ASK_SEVERITY')
  for (const key of ['severity_uncertain', 'duration_uncertain', 'severity_clarifications', 'duration_clarifications']) assert.equal(first.newState[key], undefined)
  const second = reply('2', first.newState)
  assert.equal(second.newState.stage, 'ASK_DURATION')
  assert.equal(second.newState.severity, 'mild')
  assert.equal(second.newState.duration, undefined)
  const third = reply('today', second.newState)
  assert.equal(third.newState.stage, 'GUIDANCE')
  assert.equal(third.newState.duration, 'acute')
  assert.equal(third.newState.side, 'right')
  assert.doesNotMatch(third.newState.original_message, /7\/10|two weeks/)
})

test('resolved or restarted location is not silently recovered; an explicit location can follow', () => {
  const state = reply('My right wrist hurts 7/10 for two weeks').newState
  for (const message of ['The pain is gone', 'Start over']) {
    const cleared = reply(message, state).newState
    const first = reply('It came back', cleared)
    assert.match(first.botReply, /Which body part/)
    assert.deepEqual(first.newState.affected_body_parts, [])
    const second = reply('my left elbow', first.newState)
    assert.deepEqual(second.newState.affected_body_parts, ['elbow'])
    assert.equal(second.newState.stage, 'ASK_SEVERITY')
    assert.equal(second.newState.side, 'left')
  }
})

test('pending, affirmative and uncertain safety screens outrank recurrence and medical warnings still win', () => {
  const pending = reply('My knee is swollen 5/10 for three days').newState
  assert.equal(reply('Masakit ulit', pending).newState.stage, 'ASK_SAFETY')
  for (const answer of ['yes', 'not sure']) {
    const state = reply(answer, pending).newState
    const result = reply('It came back', state)
    assert.equal(result.isUrgent, true)
    assert.equal(result.newState.safety_outcome, answer === 'yes' ? 'urgent' : 'uncertain')
    assert.match(result.botReply, /today/)
  }
  assert.equal(reply('Masakit ulit. Hindi ako makahinga', pending).isEmergency, true)
})

test('a prior negative spine screen does not count as clearance for a fresh episode', () => {
  const pending = reply('My lower back hurts 4/10 for three days').newState
  assert.equal(pending.stage, 'ASK_SAFETY')
  const cleared = reply('no', pending).newState
  assert.equal(cleared.safety_outcome, 'clear')
  const result = reply('It came back, 4/10 since yesterday', cleared)
  assert.equal(result.newState.stage, 'ASK_SAFETY')
  assert.equal(result.newState.safety_outcome, undefined)
  assert.equal(result.newState.safety_screened, undefined)
  assert.equal(result.newState.duration, 'acute')
})

test('relative continuous trend still preserves onset while explicit recurrence uses only fresh details', () => {
  const state = reply('My left knee hurts 5/10 for three days').newState
  const trend = reply('Less painful now', state)
  assert.equal(trend.newState.duration, 'days')
  assert.equal(trend.newState.stage, 'ASK_SEVERITY')
  const recurrence = reply('The pain came back today', state)
  assert.equal(recurrence.newState.duration, 'acute')
  assert.equal(recurrence.newState.severity, undefined)
  assert.equal(recurrence.newState.stage, 'ASK_SEVERITY')
})

test('API outage preserves fresh recurrence questions and retained warnings need no request', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(console, 'info', () => {})
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?recurrence-transport')
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 503 }))
  const state = reply('My right knee hurts 5/10 for three days', { preferred_language: 'filipino' }).newState
  const result = await sendMessageToAPI('Masakit ulit', state)
  assert.equal(result.newState.stage, 'ASK_SEVERITY')
  assert.equal(result.newState.duration, undefined)
  assert.equal(result.newState.side, 'right')
  assert.equal(globalThis.fetch.mock.calls.length, 1)
  const pending = reply('My knee is swollen 5/10 for three days').newState
  const warning = reply('not sure', pending).newState
  assert.equal((await sendMessageToAPI('The pain is back', warning)).isUrgent, true)
  assert.equal(globalThis.fetch.mock.calls.length, 1)
})
