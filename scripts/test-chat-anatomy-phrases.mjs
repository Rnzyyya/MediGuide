import assert from 'node:assert/strict'
import test from 'node:test'
import fixture from '../backend/data/chat_anatomy_phrase_cases.json' with { type: 'json' }
import catalog from '../backend/data/chat_anatomy.json' with { type: 'json' }
import { analyzeOrthopedicSymptoms } from '../src/services/orthopedicKnowledge.js'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { normalizeAnatomy } from '../src/services/chatAnatomy.js'
import { createChatBookingDraft } from '../src/services/chatBookingHandoff.js'

test('phrase challenge has fixed distinct cases, balanced language cohorts and checked expectations', () => {
  assert.equal(fixture.schema_version, 1)
  assert.equal(fixture.cases.length, 48)
  assert.equal(new Set(fixture.cases.map(c => c.id)).size, 48)
  assert.equal(new Set(fixture.cases.map(c => c.text)).size, 48)
  const keys = new Set(catalog.parts.map(part => part.key))
  for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(fixture.cases.filter(c => c.cohort === cohort).length, 16)
  for (const c of fixture.cases) {
    assert.deepEqual(Object.keys(c).sort(), (c.clarify ? ['id','cohort','text','parts','clarify'] : ['id','cohort','text','parts']).sort())
    assert.ok(Array.isArray(c.parts))
    assert.ok(c.parts.every(key => keys.has(key)))
    if (c.clarify) assert.ok(Object.hasOwn(catalog.clarifications, c.clarify))
  }
})

for (const c of fixture.cases) {
  test(`${c.cohort}: ${c.id}`, () => {
    assert.deepEqual(analyzeOrthopedicSymptoms(c.text).affectedParts.map(part => part.key).sort(), [...c.parts].sort())
    const language = c.cohort === 'english' ? 'english' : 'filipino'
    const result = reply(c.text, { preferred_language: language })
    if (c.parts.length) assert.deepEqual([...result.newState.affected_body_parts].sort(), [...c.parts].sort())
    if (c.clarify) {
      assert.equal(result.botReply, catalog.clarifications[c.clarify][language])
      assert.deepEqual(result.showChips, catalog.clarification_choices[c.clarify][language])
      assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
      assert.deepEqual(result.newState.affected_body_parts, [])
    }
  })
}

test('phrase formatting does not change numeric ranges or accept non-anatomical compounds', () => {
  assert.match(normalizeAnatomy('My shoulder-blade hurts 3-4/10 for 2-3 days'), /3-4\/10 for 2-3 days/)
  for (const text of ['the sole-purpose of the project', 'the thumb-drive is broken', 'the radius of a circle']) {
    assert.deepEqual(analyzeOrthopedicSymptoms(text).affectedParts, [], text)
  }
})

test('separator-folded aliases remain unambiguous and normalization is idempotent', () => {
  const seen = new Map()
  for (const part of catalog.parts) for (const alias of [part.key, ...part.aliases, ...part.tl]) {
    const key = alias.replace(/[\s-]+/g, ' ')
    if (seen.has(key)) assert.equal(seen.get(key), part.key)
    seen.set(key, part.key)
    const value = normalizeAnatomy(alias)
    assert.equal(normalizeAnatomy(value), value, alias)
  }
})

test('natural all-in-one phrases retain details, location corrections and reviewed booking labels', () => {
  for (const [text, key, language] of [
    ['My left shoulder-blade hurts 3/10 for three days.', 'shoulder blade', 'english'],
    ['Masakit sa likod ng aking kanang binti 3/10 tatlong araw na.', 'calf', 'filipino'],
    ['Yung right hinlalaki-ng-kamay ko hurts 3/10 for three days.', 'thumb', 'filipino'],
  ]) {
    const { newState: state } = reply(text, { preferred_language: language })
    assert.deepEqual(state.affected_body_parts, [key])
    assert.equal(state.severity, 'mild')
    assert.equal(state.duration, 'days')
    assert.equal(state.language, language)
    const part = catalog.parts.find(part => part.key === key)
    assert.ok(createChatBookingDraft(state).affectedArea.toLowerCase().includes((language === 'english' ? part.label : part.filipino).toLowerCase()))
    const saved = structuredClone(state)
    const correction = reply('Actually my upper-back hurts', state).newState
    assert.deepEqual(correction.affected_body_parts, ['upper back'])
    assert.equal(correction.duration, 'days')
    const next = reply('My collar-bone hurts', state).newState
    assert.deepEqual(next.affected_body_parts, ['collarbone'])
    assert.equal(next.stage, 'ASK_SEVERITY')
    assert.equal(next.severity, undefined)
    assert.equal(next.duration, undefined)
    assert.deepEqual(state, saved)
  }
})

test('new phrase formatting keeps existing emergency overrides and negative controls', () => {
  assert.equal(reply('My forearm is cold and pale').isEmergency, true)
  assert.equal(reply('I cannot breathe and my shoulder-blade aches').isEmergency, true)
  assert.equal(reply('Hindi ko makontrol ang ihi at namamanhid ang singit ko').isEmergency, true)
  assert.notEqual(reply('No shoulder-blade pain. My wrist hurts 3/10 for three days.').isEmergency, true)
})
