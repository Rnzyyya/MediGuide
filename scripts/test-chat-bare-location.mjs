import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_bare_location_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { locationReferenceFailures, validateLocationReferences } from './chat-location-reference-checks.mjs'
import { locationReferenceTurn } from '../src/services/chatLocationReference.js'

const validateBareLocations = value => validateLocationReferences(value, { states: 12, turns: 117, maxMessages: 6 })
validateBareLocations(challenge)
for (const row of challenge.cases) test(`${row.id} bare location needs explicit attribution and independent details`, () => {
  let state = { preferred_language: row.language }
  for (const [index, message] of row.messages.entries()) {
    const saved = structuredClone(state), result = reply(message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(locationReferenceFailures(result, row, index, challenge), [], `turn ${index + 1}`)
    state = result.newState
  }
})

const seed = () => reply(challenge.cases[0].messages[0], { preferred_language: 'english' }).newState
const pending = () => reply('It moved to my left knee', seed()).newState

test('six bare templates normalize complete bodies without treating ko as a detail', () => {
  for (const message of ['IT MOVED TO MY LEFT KNEE!', 'Lumipat sa kaliwang tuhod ko.',
    'At my left knee now', 'Sa kaliwang tuhod naman.', 'My left knee also hurts', 'Masakit din ang kaliwang tuhod ko']) {
    const saved = seed(), result = locationReferenceTurn(message, saved)
    assert.equal(result.kind, 'question')
    assert.match(result.pending.candidate, /knee(?: ko)? hurts$/)
    assert.doesNotMatch(result.pending.candidate, /undefined|none|hurts ko|3\/10|two days/)
    assert.equal(result.pending.before, saved.original_message)
  }
})

test('bare grammar does not absorb hypothetical, quoted, multi-area or arbitrary clauses', () => {
  for (const message of ['What if it moved to my left knee?', 'It moved to my left knee?',
    '"It moved to my left knee"', 'It moved to my left knee and ankle', 'It moved to my left hand',
    'My left knee also hurts but not my wrist', 'My left knee also hurts?', 'It moved to my left knee because I said so',
    'Masakit din ang kaliwang tuhod ko at braso', ' '.repeat(241) + 'It moved to my left knee']) {
    assert.equal(locationReferenceTurn(message, seed()), null, message)
  }
  for (const patch of [{ focus_required: true }, { reference_required: true }, { area_flow: { phase: 'active' } },
    { area_reports: { reports: [] } }]) {
    assert.equal(locationReferenceTurn('It moved to my left knee', { ...seed(), ...patch }), null)
  }
  for (const original_message of ['my right wrist is stiff', 'my right wrist hurts and is stiff']) {
    assert.equal(locationReferenceTurn('It moved to my left knee', { ...seed(), original_message }).kind, 'clarify')
  }
})

test('bare cues cannot bypass raw warnings or pending and retained safety', () => {
  const swollen = reply('My right wrist is swollen 4/10 for three days').newState
  const unresolved = reply('not sure', swollen).newState
  for (const cue of ['It moved to my left knee', 'Masakit din ang kaliwang tuhod ko', 'My left tuhod also hurts']) {
    assert.equal(reply(cue + '; I cannot breathe', seed()).isEmergency, true)
    assert.equal(reply(cue, swollen).newState.stage, 'ASK_SAFETY')
    assert.equal(reply(cue, unresolved).isUrgent, true)
  }
  assert.equal(reply('I cannot breathe', pending()).isEmergency, true)
})

test('bare moved and both modes collect new unknown fields and never borrow side or negative screens', () => {
  const before = { ...seed(), safety_screened: 'injury', safety_outcome: 'clear' }
  let state = reply('Pain moved', reply('It moved to my knee', before).newState).newState
  for (const key of ['severity', 'duration', 'side', 'safety_screened', 'safety_outcome']) assert.equal(state[key], undefined)
  state = reply('3/10', state).newState
  assert.equal(state.stage, 'ASK_DURATION')
  assert.equal(state.duration, undefined)
  const both = reply('Both areas hurt', pending()).newState
  assert.deepEqual(both.area_reports.reports, ['my right wrist hurts 3/10 for two days', 'my left knee hurts'])
  assert.equal(both.stage, 'ASK_SEVERITY')
  assert.equal(reply('My left knee is numb 4/10 today', both).newState.stage, 'ASK_SAFETY')
})

test('bare confirmation survives language and one retry, while unrelated intents do not confirm it', () => {
  const retried = reply('yes', pending()).newState
  const switched = reply('Filipino please', retried).newState
  assert.equal(switched.preferred_language, 'filipino')
  assert.equal(switched.location_reference.attempts, 1)
  const confirmed = reply('Parehong masakit', switched).newState
  assert.equal(confirmed.stage, 'ASK_SEVERITY')
  assert.equal(confirmed.area_reports.active, 'knee')
  for (const message of ['Describe new symptoms', 'My ankle hurts 4/10 today']) {
    const result = reply(message, pending())
    assert.equal(result.newState.location_reference, undefined)
    assert.doesNotMatch(result.newState.original_message || '', /wrist|knee/)
  }
  assert.equal(reply('Clinic info', pending()).navigateTo, '/map')
})

test('bare expectations remain strict and reject adopted answers, lost queues and stale history', () => {
  assert.throws(() => validateLocationReferences(challenge))
  for (const mutate of [value => { delete value.states.knee_unknown.duration },
    value => { value.states.question.severty = null }, value => { value.families[0].expect[1] = 'missing' },
    value => { value.cases[1].id = value.cases[0].id }]) {
    const invalid = structuredClone(challenge)
    mutate(invalid)
    assert.throws(() => validateBareLocations(invalid))
  }
  const result = reply('Pain moved', pending()), row = challenge.cases[0]
  for (const patch of [{ severity: 'mild' }, { duration: 'days' }, { side: 'right' },
    { original_message: 'my right wrist hurts 3/10 for two days' }]) {
    assert.ok(locationReferenceFailures({ ...result, newState: { ...result.newState, ...patch } }, row, 2, challenge).length)
  }
  const queued = reply('Both areas hurt', pending())
  const { area_reports: _reports, ...withoutQueue } = queued.newState
  assert.ok(locationReferenceFailures({ ...queued, newState: withoutQueue }, challenge.cases[1], 2, challenge).includes('queue'))
})
