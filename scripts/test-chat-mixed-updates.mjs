import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_mixed_update_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { mixedUpdateFailures, validateMixedUpdates } from './chat-mixed-update-checks.mjs'
import { followupUncertainty } from '../src/services/chatFollowupUncertainty.js'
import { classifyDuration } from '../src/services/orthopedicKnowledge.js'
import areas from '../backend/data/chat_area_reports_challenge.json' with { type: 'json' }

validateMixedUpdates(challenge)
for (const row of challenge.cases) test(`${row.id} mixed update and latest affirmed history`, () => {
  const family = challenge.families.find(item => item.id === row.id.split('-')[1])
  let state = { preferred_language: row.language }
  for (const [index, message] of row.messages.entries()) {
    const saved = structuredClone(state), result = reply(message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(mixedUpdateFailures(result, row, index, family), [], `turn ${index + 1}`)
    state = result.newState
  }
})

const seed = () => reply(challenge.cases[0].messages[0], { preferred_language: 'english' }).newState
test('only bounded standalone confirmed history may be collapsed', () => {
  const state = seed(), update = challenge.cases[4].messages[2]
  for (const history of [state.original_message + '. around 6/10',
    state.original_message + '. my left knee hurts 6/10', state.original_message + '. I had a different episode 6/10',
    state.original_message + '. ' + Array(7).fill('6/10').join('. '),
    'My left and right wrist hurt 3/10 for two days. 6/10']) {
    assert.equal(followupUncertainty(update, { ...state, original_message: history }, classifyDuration), null)
  }
  for (const message of ['9/10, not around three', 'four days, not one month', '6/10']) {
    assert.equal(followupUncertainty(message, state, classifyDuration), null)
  }
})

test('mixed uncertainty never outranks raw warnings or later severe recent screening', () => {
  for (const row of challenge.cases.filter(item => /-[ABCD]$/.test(item.id))) {
    assert.equal(reply(row.messages[1] + '; I cannot breathe', seed()).isEmergency, true)
  }
  let state = reply('Actually my right wrist hurts 9/10 for two days or maybe two weeks', seed()).newState
  assert.equal(state.stage, 'ASK_DURATION')
  state = reply('today', state).newState
  assert.equal(state.stage, 'ASK_SAFETY')
  assert.equal(state.safety_screen, 'joint_infection')
  const urgent = reply('not sure', state)
  assert.equal(urgent.isUrgent, true)
  assert.equal(reply(challenge.cases[0].messages[1], urgent.newState).isUrgent, true)
})

test('a replaced clear onset does not reuse a previous negative safety screen', () => {
  let state = reply('no', reply('My right wrist hurts 9/10 today').newState).newState
  assert.equal(state.safety_outcome, 'clear')
  state = reply('Actually my right wrist hurts around 3/10 today', state).newState
  assert.equal(state.stage, 'ASK_SEVERITY')
  assert.equal(state.duration, 'acute')
  assert.equal(state.safety_outcome, undefined)
  state = reply('9/10', state).newState
  assert.equal(state.stage, 'ASK_SAFETY')
})

test('language, retry and explicit unknown answers retain the new known detail', () => {
  let state = reply(challenge.cases[0].messages[1], seed()).newState
  state = reply('unclear answer', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.severity_clarifications, 1)
  assert.equal(state.duration, 'chronic')
  state = reply('Hindi ko alam', state).newState
  assert.equal(state.stage, 'GUIDANCE')
  assert.equal(state.severity_uncertain, true)
  assert.equal(state.duration, 'chronic')
  state = reply('3/10', state).newState
  assert.equal(state.severity, 'mild')
  assert.equal(state.duration, 'chronic')
  assert.doesNotMatch(state.original_message, /6\/10|two days|around/)
})

test('mixed updates in the active area leave the second supplied report untouched', () => {
  let state = reply('Hand', reply(areas.cases[0].message).newState).newState
  const saved = structuredClone(state.area_reports)
  state = reply(challenge.cases[3].messages[1], state).newState
  assert.deepEqual(state.affected_body_parts, ['hand'])
  assert.equal(state.stage, 'ASK_DURATION')
  assert.equal(state.severity, 'moderate')
  assert.deepEqual(state.area_reports, saved)
  state = reply('for two days', state).newState
  const other = reply('Discuss Toe', state).newState
  assert.deepEqual(other.affected_body_parts, ['toe'])
  assert.equal(other.side, 'left')
  assert.equal(other.duration, 'chronic')
  assert.doesNotMatch(other.original_message, /hand|maybe|two days/)
})

test('mixed contract rejects missing expectations and stale independently affirmed facts', () => {
  for (const mutate of [value => { delete value.families[0].expect[1].duration },
    value => { value.families[0].expect[1].severty = null }, value => { value.cases[0].messages.pop() }]) {
    const invalid = structuredClone(challenge)
    mutate(invalid)
    assert.throws(() => validateMixedUpdates(invalid))
  }
  for (const [id, patch] of [['EN-C', { original_message: 'my right wrist hurts for two days' }],
    ['EN-D', { original_message: 'my right wrist hurts 3/10' }],
    ['EN-C', { severity: 'moderate' }], ['EN-D', { duration: 'days' }]]) {
    const row = challenge.cases.find(item => item.id === id), family = challenge.families.find(item => item.id === id.split('-')[1])
    const result = reply(row.messages[1], seed())
    assert.ok(mixedUpdateFailures({ ...result, newState: { ...result.newState, ...patch } }, row, 1, family).length)
  }
})
