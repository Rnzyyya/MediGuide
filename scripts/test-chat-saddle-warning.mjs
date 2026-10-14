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
