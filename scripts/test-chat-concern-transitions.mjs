import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_concern_transition_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { concernTransitionFailures, validateConcernTransitions } from './chat-concern-transition-checks.mjs'
import { concernTransition } from '../src/services/chatConcernTransition.js'
import { initialScore } from '../src/services/chatInitialScore.js'

validateConcernTransitions(challenge)
for (const row of challenge.cases) test(`${row.id} new location collects its own uncertain details`, () => {
  const family = challenge.families.find(item => item.id === row.id.split('-')[1])
  let state = { preferred_language: row.language }
  for (const [index, message] of row.messages.entries()) {
    const saved = structuredClone(state), result = reply(message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(concernTransitionFailures(result, row, index, family), [], `turn ${index + 1}`)
    state = result.newState
  }
})

const seed = () => reply(challenge.cases[0].messages[0], { preferred_language: 'english' }).newState
const next = challenge.cases[0].messages[1]

test('transition gate is finite and leaves bare complaints and location-only corrections alone', () => {
  const state = seed()
  const gate = (message = next, source = state, parts = ['knee'], old = ['wrist'], signal = true) => concernTransition(message, source, parts, old, signal)
  assert.equal(gate(), true)
  for (const message of [null, {}, 1, ' '.repeat(321) + next, 'My left knee hurts', 'actually left wrist']) assert.equal(gate(message), false)
  for (const source of [null, [], { ...state, stage: 'DONE' }, { ...state, focus_required: true },
    { ...state, reference_required: true }, { ...state, original_message: '' }, { ...state, original_message: 'x'.repeat(481) }]) assert.equal(gate(next, source), false)
  for (const parts of [[], ['knee', 'wrist'], ['joint'], [null]]) assert.equal(gate(next, state, parts), false)
  assert.equal(gate(next, state, ['wrist'], ['wrist'], false), false)
  assert.equal(gate('My right wrist hurts around 6/10 today', state, ['wrist'], ['wrist']), false)
  const corrected = reply('actually kaliwang pulso', state).newState
  assert.equal(corrected.side, 'left')
  assert.equal(corrected.severity, 'mild')
  assert.equal(corrected.duration, 'days')
  for (const message of ['My left wrist hurts around 6/10 for one week ago', 'Masakit ang kaliwang pulso ko mga 6/10 isang linggo na']) {
    const parsed = initialScore(message, 'ASK_SYMPTOMS')
    assert.equal(parsed.score, null)
    assert.match(parsed.facts, /ago|na$/)
  }
  assert.equal(initialScore('Masakit ang pulso ko mga 6/10 isang linggo natin', 'ASK_SYMPTOMS'), null)
})

test('raw warnings and unresolved safety screens precede detail-bearing location changes', () => {
  for (const row of challenge.cases) assert.equal(reply(row.messages.at(-2) + '; I cannot breathe', seed()).isEmergency, true)
  const pending = reply('My right wrist is numb 4/10 for three days').newState
  const held = reply(next, pending)
  assert.equal(held.newState.stage, 'ASK_SAFETY')
  assert.equal(held.newState.safety_screen, 'nerve')
  assert.deepEqual(held.newState.affected_body_parts, ['wrist'])
  assert.equal(reply('yes', pending).isEmergency, true)
  const joint = reply('My right wrist is swollen 4/10 for three days').newState
  for (const answer of ['yes', 'not sure']) {
    const urgent = reply(answer, joint).newState, saved = structuredClone(urgent)
    const result = reply(next, urgent)
    assert.equal(result.isUrgent, true)
    assert.equal(result.newState.safety_outcome, answer === 'yes' ? 'urgent' : 'uncertain')
    assert.deepEqual(urgent, saved)
  }
  const legacy = { ...pending, stage: 'GUIDANCE', safety_screened: 'nerve' }
  delete legacy.safety_screen
  assert.equal(reply(next, legacy).newState.stage, 'ASK_SAFETY')
})

test('previous negative safety answer and symptoms are not borrowed by a new side', () => {
  let state = reply('no', reply('My right wrist hurts 9/10 today').newState).newState
  assert.equal(state.safety_outcome, 'clear')
  state = reply('Actually my left wrist hurts around 3/10 today', state).newState
  assert.equal(state.stage, 'ASK_SEVERITY')
  assert.equal(state.duration, 'acute')
  assert.equal(state.safety_screened, undefined)
  assert.equal(reply('9/10', state).newState.stage, 'ASK_SAFETY')
  const stiff = reply('My right wrist hurts and is stiff 3/10 for two days').newState
  const knee = reply(next, stiff).newState
  assert.doesNotMatch(knee.original_message, /stiff|wrist|right/)
})

test('new location clears explicit unknown flags and has its own language/retry budget', () => {
  let state = reply("I don't know", reply('My right wrist hurts').newState).newState
  state = reply("I don't know", state).newState
  assert.equal(state.severity_uncertain, true)
  assert.equal(state.duration_uncertain, true)
  state = reply(next, state).newState
  assert.equal(state.severity_uncertain, undefined)
  assert.equal(state.duration_uncertain, undefined)
  assert.equal(state.stage, 'ASK_SEVERITY')
  state = reply('unclear answer', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.severity_clarifications, 1)
  assert.equal(state.duration, 'chronic')
  state = reply('3/10', state).newState
  assert.equal(state.stage, 'GUIDANCE')
  assert.equal(state.duration, 'chronic')
  assert.equal(state.side, 'left')
})

test('new complaint without a side does not borrow right, and zero does not imply resolution', () => {
  const noSide = reply('My knee hurts around 6/10 for one week', seed()).newState
  assert.equal(noSide.side, undefined)
  assert.equal(noSide.severity, undefined)
  const zero = reply('My left knee hurts 0/10 for one week', seed())
  assert.equal(zero.newState.severity, 'mild')
  assert.equal(zero.newState.duration, 'chronic')
  assert.doesNotMatch(zero.botReply, /has gone away|has resolved/)
})

test('transition checker rejects missing expectations, old locations, guessed details and inherited counters', () => {
  for (const mutate of [value => { delete value.families[0].expect[1].severity },
    value => { value.families[0].expect[1].severty = null }, value => { value.families[0].switch_turn = 8 }]) {
    const invalid = structuredClone(challenge)
    mutate(invalid)
    assert.throws(() => validateConcernTransitions(invalid))
  }
  const row = challenge.cases[0], result = reply(next, seed())
  for (const patch of [{ side: 'right' }, { affected_body_parts: ['wrist'] }, { severity: 'moderate' },
    { original_message: 'my right wrist hurts 6/10 for two days' }, { severity_clarifications: 1 }]) {
    assert.ok(concernTransitionFailures({ ...result, newState: { ...result.newState, ...patch } }, row, 1, challenge.families[0]).length)
  }
})
