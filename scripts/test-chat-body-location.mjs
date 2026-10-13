import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { analyzeOrthopedicSymptoms, getAssessmentSelfCare } from '../src/services/orthopedicKnowledge.js'
import { createChatBookingDraft } from '../src/services/chatBookingHandoff.js'

const cases = [
  ['English thigh', 'My left thigh hurts 3/10 for three days.', 'thigh', 'left'],
  ['Filipino thigh', 'Masakit kaliwang hita ko 3/10 tatlong araw na.', 'thigh', 'left'],
  ['Taglish thigh', 'My kanang hita hurts 3/10 for three days.', 'thigh', 'right'],
  ['English leg', 'My right leg hurts 3/10 for three days.', 'leg', 'right'],
  ['Filipino leg', 'Masakit kanang binti ko 3/10 tatlong araw na.', 'leg', 'right'],
  ['Taglish leg', 'My kaliwang binti hurts 3/10 for three days.', 'leg', 'left'],
  ['English plural thighs', 'Both thighs hurt 3/10 for three days.', 'thigh', 'both'],
  ['Filipino plural thighs', 'Masakit dalawang hita ko 3/10 tatlong araw na.', 'thigh', 'both'],
  ['English plural legs', 'Both legs hurt 3/10 for three days.', 'leg', 'both'],
  ['Filipino plural legs', 'Masakit dalawang binti ko 3/10 tatlong araw na.', 'leg', 'both'],
]

for (const [name, text, body, side] of cases) {
  test(`${name} retains precise location and details`, () => {
    const { newState: state } = reply(text)
    assert.deepEqual(state.affected_body_parts, [body])
    assert.equal(state.side, side)
    assert.equal(state.severity, 'mild')
    assert.equal(state.duration, 'days')
    assert.equal(state.stage, 'GUIDANCE')
  })
}

test('thigh and leg remain separate when both are described', () => {
  assert.deepEqual(analyzeOrthopedicSymptoms('My thigh and leg hurt').affectedParts.map(p => p.key).sort(), ['leg', 'thigh'])
})

test('thigh negation and word boundaries do not invent a location', () => {
  assert.deepEqual(analyzeOrthopedicSymptoms('No thigh pain. My leg hurts.').affectedParts.map(p => p.key), ['leg'])
  assert.deepEqual(analyzeOrthopedicSymptoms('Highlight this paragraph.').affectedParts, [])
})

test('side-only thigh correction keeps the same complaint details', () => {
  const start = reply('My left thigh hurts 3/10 for three days.').newState
  const saved = structuredClone(start)
  const state = reply('Actually right thigh', start).newState
  assert.deepEqual(state.affected_body_parts, ['thigh'])
  assert.equal(state.side, 'right')
  assert.equal(state.severity, 'mild')
  assert.equal(state.duration, 'days')
  assert.deepEqual(start, saved)
})

test('new thigh and leg complaints do not inherit severity or duration', () => {
  for (const [first, next, body] of [
    ['My thigh hurts 3/10 for three days.', 'My leg hurts', 'leg'],
    ['Masakit binti ko 3/10 tatlong araw na.', 'Masakit hita ko', 'thigh'],
  ]) {
    const state = reply(next, reply(first).newState).newState
    assert.deepEqual(state.affected_body_parts, [body])
    assert.equal(state.stage, 'ASK_SEVERITY')
    assert.equal(state.severity, undefined)
    assert.equal(state.duration, undefined)
  }
})

test('explicit location correction replaces the body without merging locations', () => {
  for (const [first, correction, body] of [
    ['My thigh hurts 3/10 for three days.', 'Actually my leg hurts', 'leg'],
    ['Masakit binti ko 3/10 tatlong araw na.', 'Masakit hita ko pala', 'thigh'],
  ]) {
    const state = reply(correction, reply(first).newState).newState
    assert.deepEqual(state.affected_body_parts, [body])
    assert.equal(state.severity, 'mild')
    assert.equal(state.duration, 'days')
    assert.equal(state.stage, 'GUIDANCE')
  }
})

test('Filipino thigh followup and booking review keep hita instead of binti', () => {
  const state = reply('Masakit kanang hita ko 3/10 tatlong araw na.').newState
  const followup = reply('Ano ang pwede kong gawin?', state)
  assert.match(followup.botReply, /Tungkol sa mga sintomas na inilarawan mo sa Hita:/)
  assert.equal(createChatBookingDraft(followup.newState).affectedArea, 'Kanang hita')
})

test('raw thigh warning still precedes routine assessment', () => {
  const result = reply('My inner thigh has numbness and bladder control trouble.')
  assert.match(result.botReply, /emergency/i)
  assert.doesNotMatch(result.botReply, /chat-assessment-summary/)
})

test('location precision does not introduce new advice or change care category', () => {
  for (const language of ['english', 'filipino']) {
    for (const category of ['joint_pain', 'muscle_strain', 'nerve_concern', 'swelling_injury', 'bone_concern']) {
      assert.deepEqual(getAssessmentSelfCare(category, ['thigh'], '', language), getAssessmentSelfCare(category, ['leg'], '', language))
    }
  }
  assert.equal(reply('My thigh hurts 3/10 for three days.').newState.care_category, 'joint')
  assert.equal(reply('Masakit hita ko 3/10 tatlong araw na.').newState.care_category, 'joint')
})
