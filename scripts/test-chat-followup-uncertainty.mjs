import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_followup_uncertainty_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { followupUncertaintyFailures, validateFollowupUncertainty } from './chat-followup-uncertainty-checks.mjs'
import { followupUncertainty } from '../src/services/chatFollowupUncertainty.js'
import { classifyDuration } from '../src/services/orthopedicKnowledge.js'
import areas from '../backend/data/chat_area_reports_challenge.json' with { type: 'json' }

validateFollowupUncertainty(challenge)
for (const row of challenge.cases) test(`${row.id} invalidate only corrected ongoing details`, () => {
  const family = challenge.families.find(item => item.id === row.id.split('-')[1])
  let state = { preferred_language: row.language }
  for (const [index, message] of row.messages.entries()) {
    const saved = structuredClone(state), result = reply(message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(followupUncertaintyFailures(result, row, index, family), [], `turn ${index + 1}`)
    state = result.newState
  }
})

const seed = () => reply(challenge.cases[0].messages[0], { preferred_language: 'english' }).newState
const correction = challenge.cases[0].messages[1]

test('ongoing helper rejects unsupported states, types, bounds and competing histories', () => {
  const state = seed()
  for (const patch of [{ stage: 'ASK_SYMPTOMS' }, { stage: 'ASK_SAFETY' }, { focus_required: true },
    { reference_required: true }, { safety_screen: 'nerve' }, { safety_outcome: 'urgent' },
    { safety_outcome: 'uncertain' }, { original_message: '' }, { original_message: 'x'.repeat(481) },
    { original_message: 'My wrist hurts 3/10 today and my knee hurts 6/10 for two weeks' }]) {
    assert.equal(followupUncertainty(correction, { ...state, ...patch }, classifyDuration), null)
  }
  for (const source of [null, [], 1, 'state']) assert.equal(followupUncertainty(correction, source, classifyDuration), null)
  for (const message of [null, {}, [], true, 1, ' '.repeat(321) + correction]) {
    assert.equal(followupUncertainty(message, state, classifyDuration), null)
  }
  assert.equal(followupUncertainty('6/10', state, classifyDuration), null)
})

test('warnings interrupt every correction stage and severe onset confirmation rechecks safety', () => {
  let state = seed()
  for (const message of [correction, '9/10', 'today']) {
    const warning = reply('I cannot breathe', state)
    assert.equal(warning.isEmergency, true)
    state = reply(message, state).newState
  }
  assert.equal(state.stage, 'ASK_SAFETY')
  assert.equal(state.safety_screen, 'joint_infection')
  assert.equal(reply('not sure', state).isUrgent, true)
  const urgent = reply('not sure', state).newState
  const after = reply(correction, urgent)
  assert.equal(after.isUrgent, true)
  assert.equal(after.newState.safety_outcome, 'uncertain')
})

test('previous negative screen is not reused after an accepted uncertainty correction', () => {
  let state = reply('My right wrist hurts 9/10 today').newState
  state = reply('no', state).newState
  assert.equal(state.safety_outcome, 'clear')
  state = reply(correction, state).newState
  assert.equal(state.safety_outcome, undefined)
  assert.equal(state.safety_screened, undefined)
  state = reply('9/10', state).newState
  state = reply('today', state).newState
  assert.equal(state.stage, 'ASK_SAFETY')
})

test('unknown answers and language requests do not invent either corrected detail', () => {
  let state = reply(correction, seed()).newState
  state = reply('unclear answer', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply("I don't know", state).newState
  assert.equal(state.severity_uncertain, true)
  assert.equal(state.stage, 'ASK_DURATION')
  state = reply("I don't know", state).newState
  assert.equal(state.stage, 'GUIDANCE')
  assert.equal(state.duration_uncertain, true)
  assert.equal(state.severity, undefined)
  assert.equal(state.duration, undefined)
  state = reply('3/10', state).newState
  assert.equal(state.duration_uncertain, true)
  state = reply('for two days', state).newState
  assert.equal(state.severity, 'mild')
  assert.equal(state.duration, 'days')
})

test('a different body concern is not merged into the retained wrist history', () => {
  const state = reply('My left knee hurts 3/10 or 6/10 for two days or maybe two weeks', seed()).newState
  assert.deepEqual(state.affected_body_parts, ['knee'])
  assert.equal(state.side, 'left')
  assert.doesNotMatch(state.original_message, /wrist/)
})

test('uncertainty in an active area leaves its queued second report unchanged', () => {
  const row = areas.cases[0]
  let state = reply('Hand', reply(row.message).newState).newState
  const saved = structuredClone(state.area_reports)
  state = reply(correction, state).newState
  assert.equal(state.stage, 'ASK_SEVERITY')
  assert.deepEqual(state.area_reports, saved)
  state = reply('3/10', state).newState
  state = reply('for two days', state).newState
  const other = reply('Discuss Toe', state).newState
  assert.deepEqual(other.affected_body_parts, ['toe'])
  assert.equal(other.severity, 'moderate')
  assert.equal(other.duration, 'chronic')
  assert.doesNotMatch(other.original_message, /hand|around|maybe/)
})

test('strict expectations reject missing fields, typo keys and stale state or history', () => {
  for (const mutate of [value => { delete value.families[0].expect[1].severity },
    value => { value.families[0].expect[1].severty = null }, value => { value.cases[0].messages.pop() }]) {
    const invalid = structuredClone(challenge)
    mutate(invalid)
    assert.throws(() => validateFollowupUncertainty(invalid))
  }
  const row = challenge.cases[0], family = challenge.families[0], result = reply(correction, seed())
  for (const patch of [{ severity: 'mild' }, { duration: 'days' }, { original_message: 'my wrist hurts 3/10' },
    { original_message: 'my wrist hurts for two days' }, { original_message: 'my wrist' }, { severity_clarifications: 1 }]) {
    assert.ok(followupUncertaintyFailures({ ...result, newState: { ...result.newState, ...patch } }, row, 1, family).length)
  }
})
