import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { ANATOMY_PARTS } from '../src/services/chatAnatomy.js'
import { getAssessmentSelfCare } from '../src/services/orthopedicKnowledge.js'

const nonInjury = [
  'My forearm is cold and pale',
  'I lost all feeling in my hand',
  'Hindi ko maramdaman ang kamay ko',
  'Nanlalamig at maputla ang braso ko',
  'My foot is cold and pale but no injury',
  'My hand is cold and pale without a fracture',
]
for (const language of ['english', 'filipino']) {
  test(`non-injury limb warnings use neutral medical copy: ${language}`, () => {
    for (const text of nonInjury) {
      const result = reply(text, { preferred_language: language })
      assert.equal(result.isEmergency, true, text)
      assert.equal(result.newState.language, language)
      assert.match(result.botReply, /911/)
      assert.match(result.botReply, language === 'english' ? /Do not wait for a clinic appointment/ : /Huwag maghintay ng clinic appointment/)
      assert.doesNotMatch(result.botReply, /injured|straighten|napinsalang|ituwid|self-care|ischemia|ischaemia/i)
      assert.deepEqual(result.showChips, [])
    }
  })
  test(`explicit injury instructions remain: ${language}`, () => {
    for (const text of ['My arm is deformed after a fall', 'My bone is sticking out', 'After a fall I cannot walk', 'Tabingi ang braso ko matapos ang aksidente']) {
      const result = reply(text, { preferred_language: language })
      assert.equal(result.isEmergency, true)
      assert.match(result.botReply, language === 'english' ? /Keep the injured area still/ : /Huwag igalaw/)
    }
  })
  test(`existing self-care lists are nonempty for each recognized region: ${language}`, () => {
    for (const part of ANATOMY_PARTS) {
      const tips = getAssessmentSelfCare('joint_pain', [part.key], `${part.key} pain`, language)
      assert.equal(tips.length, 4, part.key)
      assert.ok(tips.every(tip => typeof tip === 'string' && tip.trim()), part.key)
    }
    const result = reply('My shoulder-blade hurts 3/10 for three days', { preferred_language: language })
    assert.match(result.botReply, /<details class="chat-guidance-details">/)
    assert.equal((result.botReply.match(/<li>/g) || []).length, 4)
  })
}

test('a limb warning overrides completed guidance without mutating input state', () => {
  const state = reply('My knee hurts 3/10 for three days').newState
  const saved = structuredClone(state)
  const result = reply(nonInjury[0], state)
  assert.equal(result.isEmergency, true)
  assert.doesNotMatch(result.botReply, /injured|chat-assessment-summary/)
  assert.deepEqual(state, saved)
})

test('general, saddle and mental-health warning precedence is preserved', () => {
  const state = { preferred_language: 'english' }
  const general = reply('I cannot breathe', state)
  assert.equal(reply(`${nonInjury[0]}. I cannot breathe`, state).botReply, general.botReply)
  const saddle = reply('I have groin numbness and lost bladder control', state)
  assert.equal(reply(`${nonInjury[0]}. I have groin numbness and lost bladder control`, state).botReply, saddle.botReply)
  assert.match(reply('I want to die', state).botReply, /immediate human support/)
  assert.notEqual(reply('My wrist hurts 3/10 for three days, no injury').isEmergency, true)
})

test('raw non-injury warnings bypass an unavailable API with neutral copy', async (t) => {
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?limb-reply-check')
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(globalThis, 'fetch', async () => { assert.fail('Warning must not wait for a request') })
  const result = await sendMessageToAPI(nonInjury[0], { preferred_language: 'filipino' })
  assert.equal(result.isEmergency, true)
  assert.match(result.botReply, /Huwag maghintay ng clinic appointment/)
  assert.doesNotMatch(result.botReply, /napinsalang|ituwid/)
})

test('denied injuries do not invent an injury or suppress the warning', () => {
  for (const text of ['My foot is cold and pale, I did not fall', "My hand is cold and pale, I didn't have an injury", 'My arm is cold and pale, no fracture', 'Malamig at maputla ang kamay ko, walang aksidente', 'My hand is cold and pale after I fell asleep']) {
    const result = reply(text, { preferred_language: 'english' })
    assert.equal(result.isEmergency, true)
    assert.doesNotMatch(result.botReply, /injured|straighten/)
  }
})

test('a completed unrelated injury does not relabel a new limb warning', () => {
  const state = { preferred_language: 'english', stage: 'GUIDANCE', original_message: 'My knee hurts after a fall' }
  const saved = structuredClone(state)
  const result = reply(nonInjury[0], state)
  assert.equal(result.isEmergency, true)
  assert.doesNotMatch(result.botReply, /injured|straighten/)
  assert.deepEqual(state, saved)
  const retained = reply('My foot is cold and pale', { ...state, stage: 'ASK_DURATION', original_message: 'My foot hurts after a fall' })
  assert.match(retained.botReply, /Keep the injured area still/)
})
