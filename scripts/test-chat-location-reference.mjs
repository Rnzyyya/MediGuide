import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_location_reference_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { locationReferenceFailures, validateLocationReferences } from './chat-location-reference-checks.mjs'
import { locationReferenceTurn, validLocationReference } from '../src/services/chatLocationReference.js'

validateLocationReferences(challenge)
for (const row of challenge.cases) test(`${row.id} confirm moved versus additional pain before attribution`, () => {
  let state = { preferred_language: row.language }
  for (const [index, message] of row.messages.entries()) {
    const saved = structuredClone(state), result = reply(message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(locationReferenceFailures(result, row, index, challenge), [], `turn ${index + 1}`)
    state = result.newState
  }
})

const seed = () => reply(challenge.cases[0].messages[0], { preferred_language: 'english' }).newState
const next = challenge.cases[0].messages[1]
const pending = () => reply(next, seed()).newState

test('pending attribution metadata rejects invalid types, keys, budgets and nonindependent reports', () => {
  const saved = pending().location_reference
  assert.deepEqual(validLocationReference(saved), saved)
  for (const value of [null, [], {}, { ...saved, attempts: true }, { ...saved, attempts: 2 },
    { ...saved, extra: true }, { ...saved, before: null }, { ...saved, candidate: {} },
    { ...saved, before: 'wrist is stiff' }, { ...saved, before: 'wrist hurts and is stiff' },
    { ...saved, candidate: 'left wrist hurts 4/10' }, { ...saved, candidate: 'left hand hurts 4/10' },
    { ...saved, candidate: 'left knee and ankle hurts 4/10' }, { ...saved, candidate: 'left knee hurts <img>' },
    { ...saved, candidate: 'left knee hurts what if it breaks' }, { ...saved, candidate: 'left knee hurts ' + 'x'.repeat(200) }]) {
    assert.equal(validLocationReference(value), null)
  }
  for (const source of [{ ...seed(), focus_required: true }, { ...seed(), reference_required: true },
    { ...seed(), area_flow: {} }, { ...seed(), area_reports: {} }, { ...seed(), stage: 'DONE' }]) assert.equal(locationReferenceTurn(next, source), null)
  for (const message of ['My right wrist is stiff 3/10 for two days', 'My right wrist hurts and is stiff 3/10 for two days']) {
    assert.equal(locationReferenceTurn(next, reply(message).newState).kind, 'clarify')
  }
  assert.equal(locationReferenceTurn('x'.repeat(241), seed()), null)
})

test('attribution question stores no affirmed symptoms or guesses and needs an explicit mode', () => {
  const state = pending()
  for (const key of ['original_message', 'symptoms', 'severity', 'duration', 'care_category', 'side']) assert.equal(state[key], undefined)
  const retried = reply('yes', state).newState
  assert.equal(retried.location_reference.attempts, 1)
  const switched = reply('Filipino please', retried)
  assert.equal(switched.newState.preferred_language, 'filipino')
  assert.equal(switched.newState.location_reference.attempts, 1)
  assert.match(switched.botReply, /Lumipat/)
  const ended = reply('hindi ko alam', switched.newState).newState
  assert.equal(ended.stage, 'ASK_SYMPTOMS')
  assert.equal(ended.location_reference, undefined)
  assert.equal(ended.original_message, undefined)
})

test('pending modes cannot hide raw warnings, stored candidate warnings or retained safety', () => {
  assert.equal(reply('I cannot breathe', pending()).isEmergency, true)
  const state = pending()
  for (const message of ['Pain moved', 'Both areas hurt', 'Filipino please']) {
    const forged = { ...state, location_reference: { ...state.location_reference, candidate: 'left knee hurts and i cannot breathe' } }
    assert.equal(reply(message, forged).isEmergency, true)
  }
  const swollen = reply('My right wrist is swollen 4/10 for three days').newState
  assert.equal(reply(next, swollen).newState.stage, 'ASK_SAFETY')
  for (const answer of ['yes', 'not sure']) {
    const urgent = reply(answer, swollen).newState
    const held = reply(next, urgent)
    assert.equal(held.isUrgent, true)
    assert.equal(held.newState.safety_outcome, answer === 'yes' ? 'urgent' : 'uncertain')
  }
  const nerve = reply('My right wrist is numb 4/10 for three days').newState
  const legacy = { ...nerve, stage: 'GUIDANCE', safety_screened: 'nerve' }
  delete legacy.safety_screen
  assert.equal(reply(next, legacy).newState.stage, 'ASK_SAFETY')
  assert.equal(reply('Pain moved', { ...state, safety_screened: 'nerve', safety_outcome: 'uncertain' }).isUrgent, true)
  assert.equal(reply('My left knee also hurts 9/10 today', seed()).newState.stage, 'ASK_SAFETY')
})

test('moved intake is fresh, including its language, retry budget and unspecified side', () => {
  let state = reply('It moved to my knee and is around 6/10 for one week', seed()).newState
  state = reply('Pain moved', state).newState
  assert.equal(state.side, undefined)
  assert.equal(state.severity, undefined)
  assert.equal(state.duration, 'chronic')
  assert.doesNotMatch(state.original_message, /wrist|right|around|6\/10/)
  state = reply('unclear answer', state).newState
  assert.equal(state.severity_clarifications, 1)
  assert.equal(reply('3/10', state).newState.stage, 'GUIDANCE')
  const fresh = reply('My ankle hurts 4/10 today', pending()).newState
  assert.deepEqual(fresh.affected_body_parts, ['ankle'])
  assert.doesNotMatch(fresh.original_message, /wrist|knee/)
  assert.equal(fresh.location_reference, undefined)
})

test('both mode keeps independent reports and clears a prior negative screen before new warnings', () => {
  const state = reply('Both areas hurt', pending()).newState
  assert.deepEqual(state.area_reports.reports, ['my right wrist hurts 3/10 for two days', 'my left knee hurts for one week'])
  assert.equal(reply('My left knee is numb 4/10 today', state).newState.stage, 'ASK_SAFETY')
  const before = { ...seed(), safety_screened: 'injury', safety_outcome: 'clear' }
  const moved = reply('Pain moved', reply(next, before).newState).newState
  assert.equal(moved.safety_screened, undefined)
  assert.equal(reply('My left knee is numb 4/10 today', moved).newState.stage, 'ASK_SAFETY')
})

test('navigation and reset never confirm a pending location', () => {
  const state = pending()
  assert.equal(reply('Clinic info', state).navigateTo, '/map')
  for (const message of ['Describe new symptoms', 'Bagong sintomas']) {
    const result = reply(message, state).newState
    assert.equal(result.stage, 'ASK_SYMPTOMS')
    assert.equal(result.location_reference, undefined)
    assert.equal(result.original_message, undefined)
  }
  const invalid = { ...state, location_reference: { ...state.location_reference, attempts: 9 } }
  assert.equal(reply('Pain moved', invalid).newState.location_reference, undefined)
})

test('checker rejects missing expectations, guessed detail, wrong history and leaked attribution', () => {
  for (const mutate of [value => { delete value.states.question.pending }, value => { value.states.question.severty = null },
    value => { value.cases[1].id = value.cases[0].id }]) {
    const invalid = structuredClone(challenge)
    mutate(invalid)
    assert.throws(() => validateLocationReferences(invalid))
  }
  const result = reply(next, seed()), row = challenge.cases[0]
  for (const patch of [{ severity: 'moderate' }, { duration: 'days' }, { original_message: 'wrist pain' },
    { location_reference: null }, { affected_body_parts: ['knee'] }, { severity_clarifications: 1 }]) {
    assert.ok(locationReferenceFailures({ ...result, newState: { ...result.newState, ...patch } }, row, 1, challenge).length)
  }
})
