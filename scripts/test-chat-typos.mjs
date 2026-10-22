import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_typo_challenge.json' with { type: 'json' }
import typoRules from '../backend/data/chat_typo_rules.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { affirmedText, assessmentText, retractSymptoms } from '../src/services/chatText.js'
import { classifySeverity } from '../src/services/orthopedicKnowledge.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 36)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 36)
for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 12)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cohort', 'expect', 'id', 'language', 'message'])
  assert.match(row.id, /^(EN|FIL|MIX)-(?:[1-9]|1[0-2])$/)
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(typeof row.message === 'string' && row.message.trim() && row.message.length <= 2000)
  assert.deepEqual(Object.keys(row.expect).sort(), ['duration', 'emergency', 'language', 'parts', 'severity', 'stage', 'urgent'])
  assert.ok(['GUIDANCE', 'ASK_SYMPTOMS', 'ASK_DURATION', 'ASK_SAFETY'].includes(row.expect.stage))
  assert.ok([null, 'moderate'].includes(row.expect.severity))
  assert.ok([null, 'days'].includes(row.expect.duration))
  assert.equal(row.expect.language, row.language)
  for (const field of ['urgent', 'emergency']) assert.equal(typeof row.expect[field], 'boolean')
  assert.ok(Array.isArray(row.expect.parts) && row.expect.parts.every(part => ['wrist', 'elbow', 'shoulder', 'ankle', 'knee'].includes(part)))
  test(`${row.id} finite typo challenge`, () => {
    const state = { preferred_language: row.language }
    const saved = structuredClone(state)
    const result = reply(row.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, row.expect), [])
  })
}

test('typo policy is finite, whole-token and idempotent for every selected alias', () => {
  assert.deepEqual(Object.keys(typoRules).sort(), ['aliases', 'scope', 'version'])
  assert.equal(typoRules.version, 1)
  assert.equal(Object.keys(typoRules.aliases).length, 19)
  for (const [alias, canonical] of Object.entries(typoRules.aliases)) {
    assert.match(alias, /^[a-z]{4,20}$/)
    assert.match(canonical, /^[a-z]{4,20}$/)
    assert.ok(!Object.hasOwn(typoRules.aliases, canonical))
    assert.equal(affirmedText(alias.toUpperCase()), canonical)
    assert.equal(affirmedText(canonical), canonical)
    for (const token of [`x${alias}`, `${alias}x`, `${alias}_id`, `3${alias}`, `\u00e9${alias}`]) {
      assert.equal(affirmedText(token), token)
    }
  }
  assert.equal(affirmedText('(WIRST), tuohd!'), '(wrist), tuhod!')
})

test('unknown spellings, negation, medicine names and numbers are not guessed', () => {
  const text = 'leg leeg leeeeg paa pa nooo hindiii cant cannot not blarg ibuprofne paracetmol 5mg 4.5/10 -3hrs 3m right left'
  assert.equal(affirmedText(text), text)
})

test('new symptom aliases obey denial and explicit correction rules', () => {
  assert.doesNotMatch(affirmedText('no swellling or numbness'), /swelling|numbness/)
  assert.doesNotMatch(affirmedText('hindi namamagaa'), /namamaga/)
  assert.equal(classifySeverity('not moerate'), null)
  assert.equal(classifySeverity('hindi katamtamann'), null)
  for (const term of ['banayad', 'katamtaman', 'malubha']) assert.equal(classifySeverity(`hindi ${term}`), null)
  assert.equal(classifySeverity('not moerate, mild'), 'mild')
  assert.doesNotMatch(retractSymptoms('knee swelling', 'actually no swellling'), /swelling/)
  assert.equal(assessmentText('not moerate'), assessmentText('not moderate'))
})

test('misspelled short answers complete the same pending assessment', () => {
  let state = { preferred_language: 'filipino' }
  for (const [message, stage] of [['My wirst', 'ASK_SYMPTOMS'], ['Masakt', 'ASK_SEVERITY'], ['Moerate', 'ASK_DURATION'], ['three days', 'GUIDANCE']]) {
    state = reply(message, state).newState
    assert.equal(state.stage, stage)
    assert.deepEqual(state.affected_body_parts, ['wrist'])
    assert.equal(state.language, 'filipino')
  }
  assert.equal(state.severity, 'moderate')
  assert.equal(state.duration, 'days')
})

test('a misspelled different body cannot inherit earlier side, score or onset', () => {
  const before = reply('My right knee hurts 7/10 for two weeks').newState
  const after = reply('My elbwo huurts', before).newState
  assert.equal(after.stage, 'ASK_SEVERITY')
  assert.deepEqual(after.affected_body_parts, ['elbow'])
  for (const field of ['side', 'severity', 'duration']) assert.equal(after[field], undefined)
})

test('selected breathing typos keep warning priority and hypothetical scope', () => {
  for (const message of ['No swellling, but I cannot brethe', 'Hindi namamagaa pero hindi ako makahnga']) {
    const result = reply(message)
    assert.equal(result.isEmergency, true)
    assert.doesNotMatch(result.botReply, /chat-assessment-summary/)
  }
  for (const message of ['What if I cannot brethe?', 'Paano kung hindi ako makahnga?']) {
    const result = reply(message)
    assert.notEqual(result.isEmergency, true)
    assert.notEqual(result.isUrgent, true)
    assert.equal(result.newState.original_message || '', '')
  }
})

test('leg, leeg and paa remain different recognized locations', () => {
  for (const [message, part] of [['My leg hurts 4/10 for three days', 'leg'], ['Masakit leeg ko 4/10 tatlong araw na', 'neck'], ['Masakit paa ko 4/10 tatlong araw na', 'foot']]) {
    assert.deepEqual(reply(message).newState.affected_body_parts, [part])
  }
})

test('typo repair never supplies a missing severity or an ambiguous duration', () => {
  const missing = reply('My wirst huurts').newState
  assert.equal(missing.stage, 'ASK_SEVERITY')
  assert.equal(missing.severity, undefined)
  const time = reply('My wirst huurts 4/10 for 3m').newState
  assert.equal(time.stage, 'ASK_DURATION')
  assert.equal(time.duration, undefined)
})

test('typo follow-ups survive failed HTTP and cooldown; emergency stays local', async t => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(console, 'info', () => {})
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    return new Response('{}', { status: 503, headers: { 'Content-Type': 'application/json' } })
  })
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?finite-typo-transport')
  let state = { preferred_language: 'filipino' }
  for (const [message, stage] of [['My wirst', 'ASK_SYMPTOMS'], ['Masakt', 'ASK_SEVERITY'], ['Moerate', 'ASK_DURATION'], ['three days', 'GUIDANCE']]) {
    const result = await sendMessageToAPI(message, state)
    assert.equal(result.source, 'fallback')
    assert.equal(result.newState.stage, stage)
    assert.deepEqual(result.newState.affected_body_parts, ['wrist'])
    state = result.newState
  }
  assert.equal(calls, 1)
  assert.equal((await sendMessageToAPI('I cannot brethe', state)).isEmergency, true)
  assert.equal(calls, 1)
})
