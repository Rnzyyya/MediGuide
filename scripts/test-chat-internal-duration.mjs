import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_internal_duration_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { internalDurationFailures, validateInternalDuration } from './chat-internal-duration-checks.mjs'
import { initialDuration } from '../src/services/chatInitialDuration.js'
import { classifyDuration } from '../src/services/orthopedicKnowledge.js'

validateInternalDuration(challenge)
for (const row of challenge.cases) test(`${row.id} fixed sentence-internal duration`, () => {
  const source = { preferred_language: row.language }, saved = structuredClone(source)
  const result = reply(row.message, source)
  assert.deepEqual(source, saved)
  assert.deepEqual(internalDurationFailures(result, row), [])
  if (row.kind === 'clarify') {
    const next = reply(row.language === 'filipino' ? 'ngayon lang' : 'today', result.newState)
    assert.deepEqual(internalDurationFailures(next, row, true), [])
  }
})

test('internal duration has finite fresh-stage, type, size and clause bounds', () => {
  const message = challenge.cases[0].message
  for (const stage of ['ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 1, {}]) assert.equal(initialDuration(message, stage, classifyDuration), null)
  for (const text of [null, {}, [], true, 1, ' '.repeat(321) + message,
    'My right wrist hurts,, not a week, pain score is 3/10',
    'My right wrist hurts, well, not a week, I mean two days, pain score is 3/10, please',
    'My right wrist hurts today, two days or maybe two weeks, pain score is 3/10',
    'My right wrist hurts, two days or maybe two weeks, my pain is around 3/10',
    'My right wrist hurts, two days or maybe two weeks, 3/10 or 6/10']) {
    assert.equal(initialDuration(text, null, classifyDuration), null)
  }
})

test('internal extraction never postpones raw warnings or severe-recent safety screening', () => {
  for (const row of challenge.cases.filter(item => /-[AC]$/.test(item.id))) {
    const result = reply(row.message + '; I cannot breathe', { preferred_language: row.language })
    assert.equal(result.isEmergency, true)
    assert.equal(result.newState.duration, undefined)
  }
  const pending = reply('My right wrist hurts, not a week, I mean today, pain score is 9/10')
  assert.equal(pending.newState.stage, 'ASK_SAFETY')
  assert.equal(pending.newState.severity, 'severe')
  assert.equal(pending.newState.duration, 'acute')
  assert.doesNotMatch(pending.newState.original_message, /week|not/)
  const urgent = reply('not sure', pending.newState)
  assert.equal(urgent.isUrgent, true)
})

test('missing intensity is collected first, and multiple concerns stay on the focus path', () => {
  const missing = reply('My right wrist hurts, for two days or maybe two weeks, and is stiff')
  assert.equal(missing.newState.stage, 'ASK_SEVERITY')
  assert.equal(missing.newState.duration, undefined)
  const next = reply('3/10', missing.newState)
  assert.equal(next.newState.stage, 'ASK_DURATION')
  assert.equal(next.newState.severity, 'mild')
  const multi = reply('My right wrist hurts and my left knee hurts, for two days or maybe two weeks, pain score is 3/10')
  assert.equal(multi.newState.focus_required, true)
  assert.equal(multi.newState.stage, 'ASK_SYMPTOMS')
  assert.equal(multi.newState.duration, undefined)
})

test('same-category alternatives retain their wording rather than invented exact onset', () => {
  for (const [message, words] of [
    ['My right wrist hurts, two days or three days, pain score is 3/10', 'two days or three days'],
    ['Dalawang araw o tatlong araw, masakit ang kanang pulso ko 3/10', 'dalawang araw o tatlong araw'],
  ]) {
    const result = reply(message)
    assert.equal(result.newState.duration, 'days')
    assert.equal(result.newState.stage, 'GUIDANCE')
    assert.ok(result.newState.original_message.includes(words))
  }
})

test('clarification budget and language switch survive internal intake and later correction', () => {
  let state = reply(challenge.cases[0].message, { preferred_language: 'english' }).newState
  const history = state.original_message
  state = reply('not about a week', state).newState
  assert.equal(state.duration_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.duration_clarifications, 1)
  state = reply('two days or maybe two weeks', state).newState
  assert.equal(state.stage, 'GUIDANCE')
  assert.equal(state.duration_uncertain, true)
  assert.equal(state.original_message, history)
  state = reply('dalawang araw na', state).newState
  assert.equal(state.duration, 'days')
  assert.equal(state.duration_uncertain, undefined)
  assert.equal(state.duration_clarifications, undefined)
  assert.equal(state.language, 'filipino')
  assert.doesNotMatch(state.original_message, /weeks?|linggo|not|maybe|baka/)
})

test('mixed self-care and fresh reset preserve only the current affirmed facts', () => {
  const mixed = reply(challenge.cases[0].message + '; what can I do?')
  assert.equal(mixed.newState.stage, 'ASK_DURATION')
  assert.equal(mixed.newState.duration, undefined)
  assert.doesNotMatch(mixed.newState.original_message, /what can|weeks|maybe/)
  const prior = reply('My left knee hurts 6/10 for two weeks').newState
  const next = reply(challenge.cases[0].message, reply('new symptoms', prior).newState)
  assert.equal(next.newState.side, 'right')
  assert.equal(next.newState.severity, 'mild')
  assert.deepEqual(next.newState.affected_body_parts, ['wrist'])
  assert.doesNotMatch(next.newState.original_message, /knee|6\/10|two weeks/)
})

test('challenge validation rejects missing, misspelled and malformed expectations', () => {
  for (const change of [
    value => { delete value.cases[0].kind },
    value => { value.cases[0].affirmedd = null },
    value => { value.cases[0].facts = null },
    value => { value.cases[0].affirmed = 'two days' },
    value => { value.cases[0].id = value.cases[1].id },
  ]) {
    const invalid = structuredClone(challenge)
    change(invalid)
    assert.throws(() => validateInternalDuration(invalid))
  }
})

test('state checker fails on inferred onset, polluted history, counters and malformed flags', () => {
  const row = challenge.cases[0], result = reply(row.message, { preferred_language: row.language })
  for (const patch of [{ duration: 'chronic' }, { original_message: `${result.newState.original_message} two weeks` },
    { duration_clarifications: true }, { duration_uncertain: 'false' }]) {
    assert.ok(internalDurationFailures({ ...result, newState: { ...result.newState, ...patch } }, row).length)
  }
  assert.ok(internalDurationFailures({ ...result, isUrgent: 'false' }, row).includes('contract'))
})
