import assert from 'node:assert/strict'
import test from 'node:test'
import fixture from '../backend/data/chat_saddle_warning_cases.json' with { type: 'json' }
import { fallbackOrthopedicReply } from '../src/services/chatEngine.js'
import { analyzeOrthopedicSymptoms } from '../src/services/orthopedicKnowledge.js'

test('saddle warning development set has balanced cohorts and unique cases', () => {
  assert.equal(fixture.schema_version, 1)
  assert.equal(new Set(fixture.cases.map(c => c.id)).size, fixture.cases.length)
  assert.equal(new Set(fixture.cases.map(c => c.text)).size, fixture.cases.length)
  for (const cohort of ['english', 'filipino', 'taglish']) {
    for (const emergency of [true, false]) {
      assert.equal(fixture.cases.filter(c => c.cohort === cohort && c.emergency === emergency).length, 5)
    }
  }
})

for (const item of fixture.cases) {
  test(`${item.cohort}: ${item.id}`, () => {
    assert.equal(analyzeOrthopedicSymptoms(item.text).warning === 'EMERGENCY', item.emergency)
    const result = fallbackOrthopedicReply(item.text)
    assert.equal(result.isEmergency === true, item.emergency)
    if (item.emergency) {
      assert.match(result.botReply, /emergency/i)
      assert.doesNotMatch(result.botReply, /chat-assessment-summary|General self-care|Pangkalahatang payo/)
      assert.deepEqual(result.showChips, [])
    }
  })
}

test('a new warning overrides completed guidance in either selected language without mutation', () => {
  for (const language of ['english', 'filipino']) {
    const state = fallbackOrthopedicReply('My knee hurts 3/10 for three days.', { preferred_language: language }).newState
    const saved = structuredClone(state)
    const result = fallbackOrthopedicReply(fixture.cases[0].text, state)
    assert.equal(result.isEmergency, true)
    assert.equal(result.newState.language, language)
    assert.match(result.botReply, /911/)
    assert.doesNotMatch(result.botReply, /chat-assessment-summary|cauda equina|syndrome/i)
    assert.deepEqual(state, saved)
  }
})

test('the new raw warning bypasses the API rather than waiting for a failed request', async (t) => {
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?saddle-transport-check')
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; throw new Error('Synthetic network failure') })
  const result = await sendMessageToAPI(fixture.cases[0].text)
  assert.equal(calls, 0)
  assert.equal(result.isEmergency, true)
  assert.equal(result.source, 'fallback')
})

test('targeted denials do not suppress unrelated emergency warnings', () => {
  for (const text of [
    'No groin numbness, but I cannot breathe.',
    'No bladder control problems. I have chest pain and trouble breathing.',
  ]) assert.equal(fallbackOrthopedicReply(text).isEmergency, true)
})

test('later wording boundaries retain explicit positives and denials', () => {
  for (const item of fixture.additional_boundaries) {
    assert.equal(analyzeOrthopedicSymptoms(item.text).warning === 'EMERGENCY', item.emergency, item.id)
    assert.equal(fallbackOrthopedicReply(item.text).isEmergency === true, item.emergency, item.id)
  }
})

test('sensory and control warnings receive medical, not injury-specific, instructions in both languages', () => {
  for (const language of ['english', 'filipino']) {
    for (const text of [fixture.cases[0].text, 'Hindi ko makontrol ang ihi at namamanhid ang singit ko']) {
      const result = fallbackOrthopedicReply(text, { preferred_language: language })
      assert.equal(result.isEmergency, true)
      assert.equal(result.newState.language, language)
      assert.match(result.botReply, /911/)
      assert.match(result.botReply, /emergency room now|agad.*emergency room/i)
      assert.match(result.botReply, language === 'english' ? /Do not wait for a clinic appointment/ : /Huwag maghintay ng clinic appointment/)
      assert.doesNotMatch(result.botReply, /injured|straighten|napinsalang|ituwid|cauda equina|syndrome/i)
      assert.deepEqual(result.showChips, [])
    }
  }
})

test('injury and general warning replies retain their own instructions', () => {
  for (const language of ['english', 'filipino']) {
    const state = { preferred_language: language }
    const injury = fallbackOrthopedicReply('My arm is deformed after a fall', state)
    assert.equal(injury.isEmergency, true)
    assert.match(injury.botReply, language === 'english' ? /Keep the injured area still/ : /Huwag igalaw/)
    const general = fallbackOrthopedicReply('I cannot breathe', state)
    assert.equal(general.isEmergency, true)
    assert.match(general.botReply, language === 'english' ? /seek emergency care now/ : /humingi agad ng emergency care/)
    assert.equal(fallbackOrthopedicReply(`${fixture.cases[0].text} I cannot breathe`, state).botReply, general.botReply)
    const crisis = fallbackOrthopedicReply('I want to die', state)
    assert.equal(crisis.isEmergency, true)
    assert.match(crisis.botReply, language === 'english' ? /immediate human support/ : /kaligtasan mo/)
  }
})

test('medical warning wording also bypasses an unavailable API with the selected language', async (t) => {
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?saddle-copy-check')
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(globalThis, 'fetch', async () => { assert.fail('Raw warning must not wait for the API') })
  const result = await sendMessageToAPI(fixture.cases[0].text, { preferred_language: 'filipino' })
  assert.equal(result.isEmergency, true)
  assert.match(result.botReply, /agad.*emergency room/i)
  assert.doesNotMatch(result.botReply, /napinsalang|ituwid/)
})
