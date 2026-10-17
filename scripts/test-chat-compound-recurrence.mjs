import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_compound_recurrence_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { affirmedText } from '../src/services/chatText.js'
import { compoundRecurrenceRequest as parse } from '../src/services/chatCompoundRecurrence.js'

assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const language of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.input_language === language).length, 8)
const symptoms = { swelling: /swelling|swollen|namamaga|pamamaga/, stiffness: /stiff|naninigas|paninigas/, numbness: /numb|namamanhid|pamamanhid/ }

for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['expected', 'id', 'input_language', 'language', 'message', 'setup'])
  assert.deepEqual(Object.keys(row.expected).sort(), ['duration', 'emergency', 'parts', 'severity', 'side', 'stage', 'symptom', 'urgent'])
  test(`${row.id} ${row.input_language}`, () => {
    let state = { preferred_language: row.language }
    for (const message of row.setup) state = reply(message, state).newState
    const saved = structuredClone(state)
    const result = reply(row.message, state)
    assert.deepEqual(state, saved)
    assert.equal(result.newState.language, row.language)
    assert.equal(result.newState.stage, row.expected.stage)
    assert.deepEqual(result.newState.affected_body_parts || [], row.expected.parts)
    for (const key of ['side', 'severity', 'duration']) assert.equal(result.newState[key] ?? null, row.expected[key], key)
    assert.equal(Boolean(result.isUrgent), row.expected.urgent)
    assert.equal(Boolean(result.isEmergency), row.expected.emergency)
    assert.doesNotMatch(result.botReply, /Conversation restarted|Na-restart/)
    const current = affirmedText(result.newState.original_message)
    if (row.expected.symptom === 'no_swelling') assert.doesNotMatch(current, symptoms.swelling)
    else if (row.expected.symptom) assert.match(current, symptoms[row.expected.symptom])
    if (!row.expected.urgent && !row.expected.emergency) {
      assert.doesNotMatch(result.newState.original_message || '', /5\/10|three days|tatlong araw/)
      if (!row.expected.parts.length) assert.match(result.botReply, row.language === 'filipino' ? /Aling bahagi/ : /Which body part/)
    }
    if (row.expected.urgent) assert.match(result.botReply, /today|ngayong araw/)
    if (row.expected.emergency) assert.match(result.botReply, /911/)
  })
}

test('bounded compound grammar rejects questions, hypothetical reports, cross-body clauses and duplicate detail clauses', () => {
  for (const message of [
    'What if it came back and it is swollen', 'It did not come back and it is stiff',
    'Maybe it came back and it is numb', 'It came back and it is swollen?',
    'It came back and it might be swollen', 'It came back and it is not not swollen',
    'It came back and my elbow is numb', 'My wrist hurts again and my knee is stiff',
    'It came back and it is swollen and it is numb', 'It came back, 2/10 and it is stiff, 8/10',
    'Actually it came back and it is stiff', 'The pain is gone but it is swollen',
    'It came back and I cannot breathe', `${' '.repeat(2001)}Masakit ulit at namamaga`,
  ]) assert.equal(parse(message), null, message)
})

test('selected symptom denials remain negative and now in a symptom clause is not an onset', () => {
  const state = reply('My right wrist hurts 7/10 for two weeks').newState
  for (const [text, symptom] of [['not swollen', 'swelling'], ['not stiff', 'stiffness'], ['not numb', 'numbness']]) {
    assert.equal(parse(`It came back but it is ${text}`).symptom, `no ${symptom}`)
    const result = reply(`It came back but it is ${text}`, state)
    assert.equal(result.newState.stage, 'ASK_SEVERITY')
    assert.equal(result.newState.severity, undefined)
    assert.equal(result.newState.duration, undefined)
    assert.doesNotMatch(affirmedText(result.newState.original_message), symptoms[symptom])
  }
  assert.equal(reply('It came back and now it is stiff', state).newState.duration, undefined)
})

test('fresh swelling detail collection reaches a new safety question rather than using the old score and onset', () => {
  const start = reply('My right knee hurts 5/10 for three days').newState
  const first = reply('It came back and now it is swollen', start).newState
  assert.equal(first.stage, 'ASK_SEVERITY')
  assert.equal(reply('4', first).newState.stage, 'ASK_DURATION')
  const second = reply('4', first).newState
  const third = reply('yesterday', second).newState
  assert.equal(third.stage, 'ASK_SAFETY')
  assert.equal(third.safety_screen, 'joint_infection')
  assert.equal(third.duration, 'acute')
  assert.equal(third.severity, 'moderate')
  assert.deepEqual(third.affected_body_parts, ['knee'])
  assert.equal(third.side, 'right')
})

test('cleared and multi-part locations are clarified without silently choosing a body part', () => {
  const start = reply('My wrist hurts 7/10 for two weeks').newState
  for (const state of [reply('Start over', start).newState, reply('The pain is gone', start).newState,
    reply('My knee and elbow hurt').newState]) {
    const result = reply('It came back and it is stiff', state)
    assert.deepEqual(result.newState.affected_body_parts, [])
    assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
    assert.match(result.botReply, /Which body part/)
    assert.equal(result.newState.severity, undefined)
    assert.equal(result.newState.duration, undefined)
  }
})

test('pending and retained warnings outrank a new recurrence denial or explicit correction', () => {
  const pending = reply('My knee is swollen 5/10 for three days').newState
  assert.equal(reply('It came back but not swollen', pending).newState.stage, 'ASK_SAFETY')
  for (const answer of ['yes', 'not sure']) {
    const state = reply(answer, pending).newState
    const result = reply('Actually my left elbow hurts again but not swollen', state)
    assert.equal(result.isUrgent, true)
    assert.equal(result.newState.safety_outcome, answer === 'yes' ? 'urgent' : 'uncertain')
    assert.match(result.botReply, /today/)
  }
})

test('curly apostrophe is normalized and explicit output language and source state remain intact', () => {
  const state = reply('My right wrist hurts 7/10 for two weeks', { preferred_language: 'filipino' }).newState
  const saved = structuredClone(state)
  const result = reply('My left elbow hurts again and now it\u2019s stiff', state)
  assert.deepEqual(state, saved)
  assert.equal(result.newState.preferred_language, 'filipino')
  assert.equal(result.newState.language, 'filipino')
  assert.deepEqual(result.newState.affected_body_parts, ['elbow'])
  assert.equal(result.newState.side, 'left')
  assert.equal(result.newState.stage, 'ASK_SEVERITY')
  assert.match(result.botReply, /Apektadong bahagi/)
})

test('a fresh recurrence after a prior negative spine screen is screened again', () => {
  const pending = reply('My lower back hurts 4/10 for three days').newState
  const cleared = reply('no', pending).newState
  const result = reply('It came back and it is stiff, 4/10 since yesterday', cleared)
  assert.equal(result.newState.stage, 'ASK_SAFETY')
  assert.equal(result.newState.safety_screen, 'spine')
  assert.equal(result.newState.safety_outcome, undefined)
  assert.equal(result.newState.duration, 'acute')
})

test('outage fallback retains compound details and a warning makes no network request', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(console, 'info', () => {})
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?compound-recurrence-transport')
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 503 }))
  const start = reply('My right knee hurts 5/10 for three days', { preferred_language: 'filipino' }).newState
  const result = await sendMessageToAPI('Masakit ulit at ngayon namamaga', start)
  assert.equal(result.newState.stage, 'ASK_SEVERITY')
  assert.equal(result.newState.duration, undefined)
  assert.equal(result.newState.side, 'right')
  assert.match(result.newState.original_message, /swelling/)
  assert.equal(globalThis.fetch.mock.calls.length, 1)
  const pending = reply('My knee is swollen 5/10 for three days').newState
  const warning = reply('not sure', pending).newState
  assert.equal((await sendMessageToAPI('The pain is back but it is not swollen', warning)).isUrgent, true)
  assert.equal(globalThis.fetch.mock.calls.length, 1)
})
