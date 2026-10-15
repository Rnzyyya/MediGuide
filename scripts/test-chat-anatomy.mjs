import assert from 'node:assert/strict'
import test from 'node:test'
import catalog from '../backend/data/chat_anatomy.json' with { type: 'json' }
import { analyzeOrthopedicSymptoms as analyze } from '../src/services/orthopedicKnowledge.js'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { createChatBookingDraft } from '../src/services/chatBookingHandoff.js'
import { createChatFeedbackContext } from '../src/services/chatFeedback.js'

test('anatomy catalog has unique keys and unambiguous aliases, labels and explicit parents', () => {
  const seen = new Map()
  const keys = new Set(catalog.parts.map(part => part.key))
  assert.equal(keys.size, catalog.parts.length)
  for (const part of catalog.parts) {
    assert.ok(keys.has(part.parent), part.key)
    assert.ok(part.label && part.filipino && part.group)
    for (const alias of [part.key, ...part.aliases, ...part.tl]) {
      if (seen.has(alias)) assert.equal(seen.get(alias), part.key, alias)
      seen.set(alias, part.key)
    }
  }
})

for (const part of catalog.parts) {
  test(`precise anatomy: ${part.key}`, () => {
    for (const term of new Set([part.key, ...part.aliases, ...part.tl])) {
      assert.deepEqual(analyze(`I have pain in my ${term}`).affectedParts.map(p => p.key), [part.key], term)
    }
  })
}

test('new locations keep all-in-one details, selected language and booking labels', () => {
  for (const key of ['calf', 'shin', 'forearm', 'tailbone', 'shoulder blade', 'big toe', 'achilles tendon']) {
    const part = catalog.parts.find(part => part.key === key)
    for (const language of ['english', 'filipino']) {
      const text = language === 'english' ? `My left ${key} hurts 3/10 for three days.` : `Masakit kaliwang ${part.tl[0] || key} ko 3/10 tatlong araw na.`
      const { newState: state } = reply(text, { preferred_language: language })
      assert.deepEqual(state.affected_body_parts, [key], text)
      assert.equal(state.side, 'left')
      assert.equal(state.severity, 'mild')
      assert.equal(state.duration, 'days')
      assert.ok(['GUIDANCE', 'ASK_SAFETY'].includes(state.stage))
      assert.match(createChatBookingDraft(state).affectedArea, new RegExp(language === 'english' ? part.label : part.filipino, 'i'))
    }
  }
})

test('new concerns, corrections, multiple parts, denials and warnings remain distinct', () => {
  const start = reply('My calf hurts 3/10 for three days.').newState
  const saved = structuredClone(start)
  const next = reply('My forearm hurts', start).newState
  assert.deepEqual(next.affected_body_parts, ['forearm'])
  assert.equal(next.stage, 'ASK_SEVERITY')
  assert.equal(next.severity, undefined)
  assert.equal(next.duration, undefined)
  assert.deepEqual(start, saved)
  const corrected = reply('Actually my shin hurts', start).newState
  assert.deepEqual(corrected.affected_body_parts, ['shin'])
  assert.equal(corrected.duration, 'days')
  assert.deepEqual(analyze('My calf and forearm hurt').affectedParts.map(p => p.key).sort(), ['calf', 'forearm'])
  assert.deepEqual(analyze('No calf pain. My wrist hurts.').affectedParts.map(p => p.key), ['wrist'])
  assert.equal(reply('My forearm is cold and pale').isEmergency, true)
  assert.notEqual(reply('My calf hurts. My calf is not cold.').isEmergency, true)
  assert.equal(reply('I cannot breathe and my forearm hurts').isEmergency, true)
  assert.equal(reply('Hindi ko makontrol ang ihi at namamanhid ang singit ko').isEmergency, true)
  for (const text of ['My ankle is red and swollen and I have chills', 'Ang tuhod ko ay namamaga at may lagnat ako']) {
    assert.equal(reply(text).isUrgent, true, text)
  }
  assert.notEqual(reply('My ankle hurts 3/10 for three days. I have no fever.').isUrgent, true)
})

test('ambiguous and non-anatomical terms do not invent a precise body location', () => {
  for (const text of ['The sole purpose is to test', 'The radius of a circle', 'My thumb drive is broken', 'Highlight this text', 'Masakit ang hinlalaki ko']) {
    assert.deepEqual(analyze(text).affectedParts, [], text)
  }
  const start = reply('Masakit ang hinlalaki ko', { preferred_language: 'filipino' })
  assert.match(start.botReply, /kamay.*paa/)
  assert.deepEqual(start.showChips, ['Hinlalaki ng kamay', 'Hinlalaki ng paa'])
  assert.deepEqual(start.newState.affected_body_parts, [])
  assert.deepEqual(reply('Sa paa', start.newState).newState.affected_body_parts, ['foot'])
})

test('structured feedback preserves supported precise labels without free text', () => {
  const context = createChatFeedbackContext({ stage: 'GUIDANCE', care_category: 'joint', language: 'english', affected_body_parts: ['calf', 'forearm', 'arbitrary private string'] }, 'fallback', '<dl class="chat-assessment-summary"></dl>')
  assert.deepEqual(context.affected_body_parts, ['calf', 'forearm'])
})

test('natural side qualifiers inside a location do not split it into different body parts', () => {
  for (const [text, key] of [
    ['Masakit sa likod ng kanang binti ko', 'calf'],
    ['Pain at the back of my left knee', 'back of knee'],
    ['Masakit ang buto ng aking hita', 'femur'],
  ]) assert.deepEqual(analyze(text).affectedParts.map(p => p.key), [key], text)
})

test('new location recognition does not assert that the complaint is in a joint', () => {
  assert.equal(analyze('My shin hurts').primary.label, 'Orthopedic concern')
})
