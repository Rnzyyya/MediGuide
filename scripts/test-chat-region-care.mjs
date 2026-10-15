import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { getAssessmentSelfCare as care } from '../src/services/orthopedicKnowledge.js'
import { regionCare } from '../src/services/chatRegionCare.js'
import policy from '../backend/data/chat_region_care.json' with { type: 'json' }
import { ANATOMY_PARTS } from '../src/services/chatAnatomy.js'

for (const language of ['english', 'filipino']) {
  test(`non-joint locations do not inherit joint or temperature instructions: ${language}`, () => {
    for (const part of ['calf', 'thigh', 'shin', 'forearm', 'biceps', 'collarbone']) {
      const tips = care('joint_pain', [part], `${part} pain`, language)
      assert.equal(tips.length, 4)
      assert.ok(tips.every(tip => typeof tip === 'string' && tip.trim()))
      assert.doesNotMatch(tips.join(' '), /affected joint|swollen joint|kasukasuan|cold pack|cold compress|warmth|warm compress/i)
      assert.match(tips.join(' '), language === 'english' ? /does not establish its cause/ : /hindi.*matutukoy ang sanhi/i)
    }
  })
  test(`calf details stay intact while advice avoids a joint assumption: ${language}`, () => {
    const result = reply('My calf hurts 3/10 for three days', { preferred_language: language })
    assert.equal(result.newState.care_category, 'joint')
    assert.deepEqual(result.newState.affected_body_parts, ['calf'])
    assert.equal(result.newState.severity, 'mild')
    assert.equal(result.newState.duration, 'days')
    assert.match(result.botReply, language === 'english' ? /one leg/ : /isang binti/)
    assert.doesNotMatch(result.botReply, /affected joint|kasukasuan/)
    assert.match(result.botReply, /class="chat-assessment-safety"[\s\S]*?<\/ul>\s*<details/)
    assert.equal((result.botReply.match(language === 'english' ? /one leg/g : /isang binti/g) || []).length, 1)
  })
  test(`region safety advice remains in each ordinary followup: ${language}`, () => {
    const state = reply('My calf hurts 3/10 for three days', { preferred_language: language }).newState
    const saved = structuredClone(state)
    for (const question of language === 'english'
      ? ['What can I do?', 'What should I avoid?', 'When should I see a doctor?']
      : ['Ano ang pwede kong gawin?', 'Ano ang dapat kong iwasan?', 'Kailan ako dapat magpatingin?']) {
      const result = reply(question, state)
      assert.match(result.botReply, language === 'english' ? /one leg/ : /isang binti/)
      assert.doesNotMatch(result.botReply, /affected joint|kasukasuan/)
      assert.deepEqual(result.newState.affected_body_parts, ['calf'])
    }
    assert.deepEqual(state, saved)
  })
}

test('existing joint and non-joint specialist categories keep their guidance', () => {
  assert.match(care('joint_pain', ['knee'], 'knee pain')[0], /Reduce running/)
  assert.match(care('joint_pain', ['wrist'], 'wrist pain')[0], /Pause lifting/)
  assert.match(care('muscle_strain', ['calf'], 'calf cramp')[0], /Pause strenuous/)
  assert.match(care('swelling_injury', ['calf'], 'calf injury')[0], /Rest and protect/)
  assert.match(care('nerve_concern', ['forearm'], 'forearm numbness')[0], /Avoid repetitive/)
  assert.match(care('bone_concern', ['tibia'], 'tibia pain')[0], /Reduce impact/)
})

test('warning decisions still override routine region advice', () => {
  const result = reply('My calf is cold and pale')
  assert.equal(result.isEmergency, true)
  assert.match(result.botReply, /911/)
  assert.doesNotMatch(result.botReply, /chat-guidance-details/)
  assert.equal(reply('My calf hurts and I cannot breathe').isEmergency, true)
})

test('region policy is finite and unknown inputs cannot select or alter its copy', () => {
  const keys = new Set(ANATOMY_PARTS.map(part => part.key))
  for (const list of [policy.joint_advice_sites, policy.leg_sites]) {
    assert.equal(new Set(list).size, list.length)
    assert.ok(list.every(part => keys.has(part)))
  }
  for (const language of ['english', 'filipino']) {
    assert.equal(policy[language].guidance.length, 3)
    assert.ok([...policy[language].guidance, policy[language].general_safety, policy[language].leg_safety].every(text => typeof text === 'string' && text.trim() && !/[<>]/.test(text)))
  }
  for (const parts of [[], ['unknown private text'], ['knee'], ['wrist']]) assert.equal(regionCare('joint', parts, 'english'), null)
  const tips = regionCare('joint', ['calf'], 'english')
  tips[0] = 'Changed'
  assert.notEqual(regionCare('joint', ['calf'], 'english')[0], 'Changed')
  for (const part of ['leg', 'thigh', 'forearm']) assert.equal(reply(`My ${part} hurts 3/10 for three days`).newState.display_label, 'Orthopedic concern')
})

test('mixed locations and combined followups retain safety once without changing the assessment', () => {
  const state = reply('My calf and knee hurt 3/10 for three days').newState
  assert.deepEqual([...state.affected_body_parts].sort(), ['calf', 'knee'])
  const result = reply('What can I do? What should I avoid? When should I see a doctor?', state)
  assert.equal((result.botReply.match(/one leg/g) || []).length, 1)
  assert.ok((result.botReply.match(/<li>/g) || []).length <= 6)
  assert.doesNotMatch(result.botReply, /affected joint/)
  assert.deepEqual(result.newState.affected_body_parts, state.affected_body_parts)
})

test('uncertain assessment does not expose an activity plan and a new joint concern starts fresh', () => {
  let state = reply('My calf hurts').newState
  state = reply("I don't know", state).newState
  state = reply("I don't know", state).newState
  const uncertain = reply('What can I do?', state)
  assert.doesNotMatch(uncertain.botReply, /Pause activities/)
  const completed = reply('My calf hurts 3/10 for three days').newState
  const next = reply('My wrist hurts', completed).newState
  assert.deepEqual(next.affected_body_parts, ['wrist'])
  assert.equal(next.severity, undefined)
  assert.equal(next.duration, undefined)
})
