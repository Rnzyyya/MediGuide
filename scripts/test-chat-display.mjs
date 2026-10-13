import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackOrthopedicReply } from '../src/services/chatEngine.js'
import { localizedConcernLabel, localizedSymptomLabel } from '../src/services/chatDisplayCopy.js'
import { createChatBookingDraft } from '../src/services/chatBookingHandoff.js'

test('Filipino fallback assessment uses localized concern headings', () => {
  const result = fallbackOrthopedicReply('Masakit kanang tuhod ko 5/10 limang araw na.')
  assert.match(result.botReply, /<dt>Concern sa orthopedia<\/dt>/)
  assert.match(result.botReply, /<dd>Concern sa kasukasuan<\/dd>/)
  assert.doesNotMatch(result.botReply, /<dt>Orthopedic concern<\/dt>/)
  assert.equal(result.newState.care_category, 'joint')
  assert.equal(result.newState.display_label, 'Joint pain')
  assert.equal(result.newState.severity, 'moderate')
  assert.equal(result.newState.duration, 'days')
})

test('Filipino fallback nerve concern is localized only after the existing safety screen', () => {
  const pending = fallbackOrthopedicReply('Namamanhid kamay ko 3/10 tatlong araw na.')
  assert.equal(pending.newState.stage, 'ASK_SAFETY')
  const result = fallbackOrthopedicReply('Wala', pending.newState)
  assert.match(result.botReply, /<dd>Concern na may kaugnayan sa nerve<\/dd>/)
  assert.equal(result.newState.care_category, 'nerve')
  assert.equal(result.newState.safety_outcome, 'clear')
})

test('Filipino acknowledgment uses the connecting side form without changing canonical side', () => {
  const result = fallbackOrthopedicReply('Masakit kanang tuhod ko')
  assert.equal(result.newState.stage, 'ASK_SEVERITY')
  assert.match(result.botReply, /kanang Tuhod/)
  assert.equal(result.newState.side, 'right')
})

test('Filipino followups retain localized body and do not replace known details', () => {
  const initial = fallbackOrthopedicReply('Masakit binti ko 3/10 tatlong araw na.')
  const original = structuredClone(initial.newState)
  const result = fallbackOrthopedicReply('Ano ang pwede kong gawin?', initial.newState)
  assert.match(result.botReply, /Tungkol sa mga sintomas na inilarawan mo sa Binti:/)
  assert.equal(result.newState.severity, 'mild')
  assert.equal(result.newState.duration, 'days')
  assert.deepEqual(initial.newState, original)
})

test('English assessment headings and symptoms remain unchanged', () => {
  const result = fallbackOrthopedicReply('My right knee hurts 5/10 for five days.')
  assert.match(result.botReply, /<dt>Orthopedic concern<\/dt><dd>Joint pain<\/dd>/)
  assert.equal(result.newState.side, 'right')
  assert.equal(result.newState.display_label, 'Joint pain')
})

test('a Filipino language switch keeps existing warning routing and does not produce routine guidance', () => {
  const start = fallbackOrthopedicReply('My knee is swollen 5/10 for five days.')
  const urgent = fallbackOrthopedicReply('Yes', start.newState)
  const result = fallbackOrthopedicReply('Ano ang pwede kong gawin?', { ...urgent.newState, preferred_language: 'filipino' })
  assert.equal(result.newState.safety_outcome, 'urgent')
  assert.match(result.botReply, /kailangang masuri nang personal ngayong araw/)
  assert.doesNotMatch(result.botReply, /chat-assessment-summary/)
})

test('every known NLP body concern and its injury variant is localized without guessing unknown labels', () => {
  const bases = ['Lower-back', 'Knee or joint', 'Ankle or foot', 'Foot or toe', 'Shoulder or arm', 'Elbow or arm', 'Wrist or hand', 'Hand or finger', 'Hip or leg', 'Neck or upper-back', 'Back']
  for (const base of bases) {
    assert.ok(localizedConcernLabel(`${base} concern`, 'filipino').startsWith('Concern sa '))
    assert.ok(localizedConcernLabel(`${base} injury concern`, 'filipino').startsWith('Concern sa injury sa '))
  }
  for (const unknown of ['Not knee pain', 'Imaginary concern', '<script>']) assert.equal(localizedConcernLabel(unknown, 'filipino'), unknown)
})

test('shared symptom labels retain unknowns and English wording exactly', () => {
  for (const text of ['not knee pain', 'unknown body pain', 'knee infection', '<img>']) {
    assert.equal(localizedSymptomLabel(text, 'filipino'), text)
  }
  assert.equal(localizedSymptomLabel('knee pain', 'english'), 'knee pain')
  assert.equal(localizedSymptomLabel('lower back stiffness', 'filipino'), 'paninigas sa ibabang likod')
})

test('booking review shares the same translated symptom labels without translating patient text', () => {
  const draft = createChatBookingDraft({ language: 'filipino', symptoms: ['elbow pain', 'swelling'], original_message: 'Patient text stays unchanged.' })
  assert.equal(draft.symptoms, [localizedSymptomLabel('elbow pain', 'filipino'), localizedSymptomLabel('swelling', 'filipino')].join(', '))
  assert.equal(draft.description, 'Patient text stays unchanged.')
})

test('Filipino followup uncertainty remains explicit instead of invented details', () => {
  const state = { ...fallbackOrthopedicReply('Masakit tuhod ko 5/10 tatlong araw na.').newState, severity_uncertain: true }
  delete state.severity
  const result = fallbackOrthopedicReply('Ano ang dapat kong iwasan?', state)
  assert.match(result.botReply, /May hindi pa tiyak na detalye/)
  assert.equal(result.newState.severity, undefined)
  assert.equal(result.newState.duration, 'days')
})
