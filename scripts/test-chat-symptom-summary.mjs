import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import challenge from '../backend/data/chat_symptom_summary_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { reportedSymptoms, symptomSummaryHtml } from '../src/services/chatSymptomSummary.js'

const labels = {
  english: { pain: /\bpain\b/, swelling: /\bswelling\b/, stiffness: /\bstiffness\b/, numbness: /\bnumbness\b/, tingling: /\btingling\b/, weakness: /\bweakness\b/ },
  filipino: { pain: /\bsakit\b/, swelling: /\bpamamaga\b/, stiffness: /\bpaninigas\b/, numbness: /\bpamamanhid\b/, tingling: /\bpangingilig\b/, weakness: /\bpanghihina\b/ },
}
const states = []
const ordered = value => Array.isArray(value) ? value.map(ordered) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])])) : value
function run(row) {
  let result = { newState: { preferred_language: row.language } }
  for (const message of row.messages) {
    result = reply(message, result.newState)
    states.push(result.newState)
    if (result.newState.stage === 'ASK_SAFETY') {
      result = reply('no', result.newState)
      states.push(result.newState)
    }
  }
  return result
}
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const language of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.input_language === language).length, 8)
const results = challenge.cases.map(run)
console.log('Display challenge state fingerprint:', createHash('sha256').update(JSON.stringify(ordered(states))).digest('hex'))
for (const [index, row] of challenge.cases.entries()) {
  assert.deepEqual(Object.keys(row).sort(), ['absent', 'id', 'input_language', 'language', 'messages', 'present'])
  assert.ok(row.present.length)
  for (const key of [...row.present, ...row.absent]) assert.ok(Object.hasOwn(labels.english, key))
  test(`${row.id} rendered ${row.input_language}`, () => {
    const result = results[index]
    assert.equal(result.newState.stage, 'GUIDANCE')
    assert.equal(result.newState.language, row.language)
    assert.notEqual(result.isUrgent, true)
    assert.notEqual(result.isEmergency, true)
    const cell = result.botReply.match(/<dt>(?:Your symptoms|Mga sintomas)<\/dt><dd>([^<]*)<\/dd>/)?.[1]
    assert.ok(cell, 'visible symptom row')
    for (const key of row.present) assert.match(cell, labels[row.language][key], key)
    for (const key of row.absent) assert.doesNotMatch(cell, labels[row.language][key], key)
  })
}

test('fixed challenge states retain their pre-display-edit fingerprint', () => {
  assert.equal(createHash('sha256').update(JSON.stringify(ordered(states))).digest('hex'),
    '08c87196b35d0e1cddfc5559b4466f890002fd6ae2469c414dd0f7a7e067e148')
})

test('display union does not mutate source labels and does not duplicate a represented symptom', () => {
  const source = Object.freeze(['knee pain'])
  assert.deepEqual(reportedSymptoms(source, 'My knee hurts and is swollen'), ['knee pain', 'swelling'])
  assert.deepEqual(source, ['knee pain'])
  assert.deepEqual(reportedSymptoms(['knee pain', 'knee pain'], 'pain pain swelling swelling'), ['knee pain', 'swelling'])
})

test('display denial grammar preserves a separate positive clause and selected comma lists', () => {
  assert.deepEqual(reportedSymptoms([], 'No swelling, numbness started yesterday'), ['numbness'])
  assert.deepEqual(reportedSymptoms([], 'No swelling, stiffness or numbness. My knee hurts'), ['pain'])
  assert.deepEqual(reportedSymptoms([], 'Walang pamamaga, paninigas at pamamanhid. Masakit tuhod'), ['pain'])
  assert.deepEqual(reportedSymptoms(['stiffness'], 'No knee stiffness; wrist numbness'), ['numbness'])
  for (const symptom of ['pain', 'swelling', 'stiffness', 'numbness', 'tingling', 'weakness']) {
    assert.deepEqual(reportedSymptoms([symptom], `no ${symptom}`), [])
  }
})

test('selected definition and hypothetical clauses do not add symptoms or diagnoses', () => {
  for (const tail of ['What is swelling?', 'What if there is numbness?', 'If there is weakness.', 'Ano ang pamamaga?', 'Paano kung may pamamanhid?']) {
    assert.deepEqual(reportedSymptoms([], `My knee hurts. ${tail}`), ['pain'])
  }
  assert.deepEqual(reportedSymptoms([], 'arthritis infection fracture diagnosis'), [])
})

test('known labels survive display-only fallback while unknown markup is escaped and input is bounded', () => {
  assert.equal(symptomSummaryHtml(['<img src=x onerror=alert(1)>'], '', 'english'), '&lt;img src=x onerror=alert(1)&gt;')
  assert.equal(symptomSummaryHtml([], '', 'filipino'), 'Hindi nabanggit')
  assert.deepEqual(reportedSymptoms(['swelling'], 'ankle injury'), ['swelling'])
  assert.deepEqual(reportedSymptoms([], `${' '.repeat(2000)}numbness`), [])
  assert.equal(reportedSymptoms(Array(20).fill('x'), '').length, 1)
})

test('warning and uncertain safety responses do not gain a routine symptom-summary row', () => {
  const pending = reply('My knee is swollen 4/10 for three days').newState
  for (const answer of ['yes', 'not sure']) {
    const result = reply(answer, pending)
    assert.equal(result.isUrgent, true)
    assert.doesNotMatch(result.botReply, /<dt>Your symptoms<\/dt>/)
  }
  assert.equal(reply('I cannot breathe').isEmergency, true)
})

test('Filipino symptom-row labels are explicit and rendered corrections remove retracted swelling', () => {
  assert.equal(symptomSummaryHtml(['knee pain'], 'Masakit tuhod at namamaga', 'filipino'), 'sakit sa tuhod, pamamaga')
  const result = results[3]
  assert.match(result.botReply, /<dt>Your symptoms<\/dt><dd>[^<]*pain[^<]*<\/dd>/)
  assert.doesNotMatch(result.botReply.match(/<dt>Your symptoms<\/dt><dd>([^<]*)<\/dd>/)[1], /swelling/)
})

test('outage fallback still renders all selected reported symptoms without changing assessment state', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(console, 'info', () => {})
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?symptom-summary-transport')
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 503 }))
  const initial = reply('My right knee hurts 5/10 for three days').newState
  const state = reply('It came back and now it is swollen, 4/10 since yesterday', initial).newState
  const saved = structuredClone(state)
  const result = await sendMessageToAPI('no', state)
  assert.deepEqual(state, saved)
  const cell = result.botReply.match(/<dt>Your symptoms<\/dt><dd>([^<]*)<\/dd>/)[1]
  assert.match(cell, /pain/)
  assert.match(cell, /swelling/)
  assert.equal(result.newState.severity, 'moderate')
  assert.equal(result.newState.duration, 'acute')
  assert.equal(globalThis.fetch.mock.calls.length, 1)
})
