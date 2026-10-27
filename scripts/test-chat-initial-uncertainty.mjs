import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_initial_uncertainty_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { initialUncertaintyFailures, validateInitialUncertainty } from './chat-initial-uncertainty-checks.mjs'
import { initialUncertainty } from '../src/services/chatInitialUncertainty.js'
import { initialDuration } from '../src/services/chatInitialDuration.js'
import { classifyDuration } from '../src/services/orthopedicKnowledge.js'

validateInitialUncertainty(challenge)
for (const row of challenge.cases) test(`${row.id} preserve both unknown intake details`, () => {
  let state = { preferred_language: row.language }
  for (const [index, message] of row.messages.entries()) {
    const saved = structuredClone(state), result = reply(message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(initialUncertaintyFailures(result, row, index), [], `turn ${index + 1}`)
    state = result.newState
  }
})

test('combined parser rejects wrong stage/type/size, known onset and separate onset spans', () => {
  const message = challenge.cases[0].messages[0]
  for (const stage of ['ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 1, {}]) assert.equal(initialUncertainty(message, stage, classifyDuration), null)
  for (const text of [null, {}, [], true, 1, ' '.repeat(321) + message,
    'My right wrist hurts today 3/10 or 6/10 for two days or maybe two weeks',
    'My right wrist hurts for two days or two weeks and for three days or three months my pain is around 3/10']) {
    assert.equal(initialUncertainty(text, null, classifyDuration), null)
  }
  for (const row of challenge.cases.filter(item => item.kind !== 'combined')) assert.equal(initialUncertainty(row.messages[0], null, classifyDuration), null)
})

test('old helper guards remain default and opt-in options are internal booleans', () => {
  const message = challenge.cases[0].messages[0]
  assert.equal(initialDuration(message, null, classifyDuration), null)
  assert.equal(initialDuration(message, null, classifyDuration, { allowScoreDetails: 'true' }), null)
  assert.equal(initialDuration(message, null, classifyDuration, { allowScoreDetails: true }).answer.unclear, true)
  assert.equal(initialUncertainty(message, null, classifyDuration).facts.toLowerCase(), challenge.cases[0].facts)
})

test('raw warning interruption and later severe/nerve safety screens retain priority', () => {
  for (const row of challenge.cases.filter(item => /-[AB]$/.test(item.id))) {
    const result = reply(row.messages[0] + '; I cannot breathe', { preferred_language: row.language })
    assert.equal(result.isEmergency, true)
    assert.equal(result.newState.severity, undefined)
    assert.equal(result.newState.duration, undefined)
  }
  let state = reply(challenge.cases[0].messages[0]).newState
  state = reply('9/10', state).newState
  assert.equal(state.stage, 'ASK_DURATION')
  state = reply('today', state).newState
  assert.equal(state.stage, 'ASK_SAFETY')
  assert.equal(state.safety_screen, 'joint_infection')
  assert.equal(reply('not sure', state).isUrgent, true)
  let nerve = reply('My right wrist is numb 3/10 or 6/10 for two days or maybe two weeks').newState
  nerve = reply('3/10', nerve).newState
  nerve = reply('today', nerve).newState
  assert.equal(nerve.stage, 'ASK_SAFETY')
  assert.equal(nerve.safety_screen, 'nerve')
})

test('unknown answers remain unknown until each detail is explicitly corrected', () => {
  let state = reply(challenge.cases[0].messages[0]).newState
  state = reply("I don't know", state).newState
  assert.equal(state.stage, 'ASK_DURATION')
  assert.equal(state.severity_uncertain, true)
  assert.equal(state.duration, undefined)
  state = reply("I don't know", state).newState
  assert.equal(state.stage, 'GUIDANCE')
  assert.equal(state.severity_uncertain, true)
  assert.equal(state.duration_uncertain, true)
  assert.equal(state.severity, undefined)
  assert.equal(state.duration, undefined)
  state = reply('3/10', state).newState
  assert.equal(state.severity, 'mild')
  assert.equal(state.severity_uncertain, undefined)
  assert.equal(state.duration_uncertain, true)
  state = reply('for two days', state).newState
  assert.equal(state.duration, 'days')
  assert.equal(state.duration_uncertain, undefined)
})

test('language requests preserve independent score and onset retry budgets', () => {
  let state = reply(challenge.cases[0].messages[0], { preferred_language: 'english' }).newState
  const history = state.original_message
  state = reply('unclear answer', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.severity_clarifications, 1)
  state = reply('3/10', state).newState
  assert.equal(state.stage, 'ASK_DURATION')
  assert.equal(state.severity_clarifications, undefined)
  state = reply('not about a week', state).newState
  assert.equal(state.duration_clarifications, 1)
  state = reply('English please', state).newState
  assert.equal(state.duration_clarifications, 1)
  state = reply('two days or maybe two weeks', state).newState
  assert.equal(state.duration_uncertain, true)
  assert.ok(state.original_message.startsWith(history))
  assert.doesNotMatch(state.original_message, /around|maybe|weeks?|mga|baka/)
  state = reply('for two days', state).newState
  assert.equal(state.duration, 'days')
  assert.equal(state.duration_uncertain, undefined)
  assert.equal(state.duration_clarifications, undefined)
})

test('multi-area focus, mixed self-care and fresh reset keep their existing boundaries', () => {
  const multi = reply('My right wrist hurts and my left knee hurts 3/10 or 6/10 for two days or maybe two weeks')
  assert.equal(multi.newState.focus_required, true)
  assert.equal(multi.newState.stage, 'ASK_SYMPTOMS')
  const mixed = reply(challenge.cases[0].messages[0] + '; what can I do?')
  assert.equal(mixed.newState.stage, 'ASK_SEVERITY')
  assert.equal(mixed.newState.severity, undefined)
  assert.equal(mixed.newState.duration, undefined)
  assert.equal(mixed.newState.original_message, challenge.cases[0].facts)
  const previous = reply('My left knee hurts 6/10 for two weeks').newState
  const fresh = reply(challenge.cases[0].messages[0], reply('new symptoms', previous).newState).newState
  assert.deepEqual(fresh.affected_body_parts, ['wrist'])
  assert.equal(fresh.side, 'right')
  assert.equal(fresh.severity, undefined)
  assert.equal(fresh.duration, undefined)
})

test('missing or misspelled expectations and inferred detail mutations cannot pass', () => {
  for (const mutate of [value => { delete value.cases[0].kind }, value => { value.cases[0].final_duration = false },
    value => { value.cases[0].final_severty = 'mild' }, value => { value.cases[0].messages.pop() }]) {
    const invalid = structuredClone(challenge)
    mutate(invalid)
    assert.throws(() => validateInitialUncertainty(invalid))
  }
  const row = challenge.cases[0], result = reply(row.messages[0], { preferred_language: row.language })
  for (const patch of [{ duration: 'chronic' }, { severity: 'mild' }, { severity_uncertain: true },
    { original_message: `${row.facts} around 3/10` }, { duration_clarifications: 1 }]) {
    assert.ok(initialUncertaintyFailures({ ...result, newState: { ...result.newState, ...patch } }, row, 0).length)
  }
})
