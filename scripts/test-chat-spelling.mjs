import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_spelling_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { affirmedText, assessmentText, retractSymptoms } from '../src/services/chatText.js'
import { classifyDuration, classifySeverity } from '../src/services/orthopedicKnowledge.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cohort', 'expect', 'id', 'language', 'message'])
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.match(row.id, /^(EN|FIL|MIX)-[1-8]$/)
  assert.ok(typeof row.message === 'string' && row.message.trim() && row.message.length <= 2000)
  assert.deepEqual(Object.keys(row.expect).sort(), ['duration', 'emergency', 'language', 'parts', 'severity', 'stage', 'urgent'])
  assert.equal(row.expect.language, row.language)
  assert.ok(['GUIDANCE', 'ASK_SYMPTOMS', 'ASK_DURATION'].includes(row.expect.stage))
  assert.ok([null, 'moderate'].includes(row.expect.severity))
  assert.ok([null, 'acute', 'days'].includes(row.expect.duration))
  assert.equal(typeof row.expect.urgent, 'boolean')
  assert.equal(typeof row.expect.emergency, 'boolean')
  assert.ok(Array.isArray(row.expect.parts) && row.expect.parts.every(part => ['elbow', 'knee'].includes(part)))
  test(`${row.id} ${row.cohort} spelling`, () => {
    const state = { preferred_language: row.language }
    const saved = structuredClone(state)
    const result = reply(row.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, row.expect), [])
  })
}

test('finite aliases use whole tokens and are idempotent, not fuzzy corrections', () => {
  assert.equal(affirmedText('ELBO HERTS TUHD MSAKIT MODRATE KATAMTAMN'), 'elbow hurts tuhod masakit moderate katamtaman')
  const unknown = 'elbox hertsx tuhdx msakitx blarg 3m q'
  assert.equal(affirmedText(unknown), unknown)
  const once = affirmedText('My elbo herts modrate for 3hrs')
  assert.equal(affirmedText(once), once)
})

test('duration abbreviation expansion requires selected positive integer and unit', () => {
  for (const [message, expected] of [['3hrs', '3 hours'], ['1 hr', '1 hours'], ['2wks', '2 weeks'], ['999 wk', '999 weeks']]) {
    assert.equal(affirmedText(message), expected)
  }
  for (const message of ['hrs', 'wks', '3m', '3h', '0hrs', '03hrs', '-3hrs', '+3hrs', '1.5hrs', '1/3hrs', '1000hrs', 'x3hrs', '3hrsx']) {
    assert.equal(affirmedText(message), message)
  }
})

test('normalization runs before denial removal for selected symptoms and details', () => {
  assert.doesNotMatch(affirmedText('no sweling and numbness'), /swelling|numbness/)
  assert.doesNotMatch(affirmedText('hindi namamga'), /namamaga/)
  assert.equal(classifySeverity('not modrate'), null)
  assert.equal(classifyDuration('not 3hrs'), null)
  assert.doesNotMatch(assessmentText('not 3hrs'), /hours/)
  assert.doesNotMatch(retractSymptoms('knee swelling', 'actually no sweling'), /swelling/)
})

test('new affirmative symptom spellings retain safety screening and warnings', () => {
  for (const message of ['My knee has sweling 4/10 for three days', 'Namamga ang tuhod ko 4/10 tatlong araw na']) {
    assert.equal(reply(message).newState.stage, 'ASK_SAFETY')
    assert.equal(reply(message).newState.safety_screen, 'joint_infection')
  }
  assert.equal(reply('My calf has sweling').isUrgent, true)
  assert.equal(reply('My elbo herts and I cannot breathe').isEmergency, true)
})

test('short spelling answers complete an assessment without losing context', () => {
  let state = reply('My knee', { preferred_language: 'filipino' }).newState
  assert.equal(state.stage, 'ASK_SYMPTOMS')
  state = reply('Msakit', state).newState
  assert.equal(state.stage, 'ASK_SEVERITY')
  state = reply('Katamtamn', state).newState
  assert.equal(state.stage, 'ASK_DURATION')
  state = reply('3hrs', state).newState
  assert.equal(state.stage, 'GUIDANCE')
  assert.equal(state.severity, 'moderate')
  assert.equal(state.duration, 'acute')
  assert.deepEqual(state.affected_body_parts, ['knee'])
  assert.equal(state.language, 'filipino')
})

test('a newly named misspelled body starts fresh details', () => {
  const old = reply('My right knee hurts 7/10 for two weeks').newState
  const next = reply('My elbo herts', old).newState
  assert.equal(next.stage, 'ASK_SEVERITY')
  assert.deepEqual(next.affected_body_parts, ['elbow'])
  assert.equal(next.severity, undefined)
  assert.equal(next.duration, undefined)
  assert.equal(next.side, undefined)
})

test('known body with ambiguous time asks for onset instead of inferring minutes or months', () => {
  const initial = reply('My knee hurts 4/10 for 3m').newState
  assert.equal(initial.stage, 'ASK_DURATION')
  assert.equal(initial.duration, undefined)
  const clarified = reply('3 hrs', initial).newState
  assert.equal(clarified.stage, 'GUIDANCE')
  assert.equal(clarified.duration, 'acute')
})

test('Taglish possessive does not introduce arbitrary bodies or cross a denied predicate', () => {
  const good = reply('Yung elbow ko hurts 4/10 for three days').newState
  assert.equal(good.stage, 'GUIDANCE')
  assert.deepEqual(good.affected_body_parts, ['elbow'])
  assert.notEqual(reply('Yung blarg ko hurts 4/10 for three days').newState.stage, 'GUIDANCE')
  for (const denial of ['does not hurt', "doesn't hurt"]) {
    assert.notEqual(reply(`Yung elbow ko ${denial} 4/10 for three days`).newState.stage, 'GUIDANCE')
  }
})
