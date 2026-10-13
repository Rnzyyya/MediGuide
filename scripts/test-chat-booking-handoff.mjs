import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackOrthopedicReply } from '../src/services/chatEngine.js'
import { createChatBookingDraft, createAppointmentPrefill, normalizeAppointmentPrefill } from '../src/services/chatBookingHandoff.js'
import { createAppointmentDraft, createInitialAppointmentForm } from '../src/services/appointmentForm.js'

const rows = [
  { language: 'english', start: 'My left knee hurts 5/10 for five days.', correction: 'Actually right knee', area: 'Right knee', side: 'right', book: 'Book appointment', newConcern: 'My left elbow hurts', duration: 'three days', elbow: 'Left elbow', symptom: 'pain', trend: 'Less painful now', edited: 'Patient-corrected right knee concern', description: 'Synthetic reviewed description only.' },
  { language: 'filipino', start: 'Masakit kanang tuhod ko 5/10 limang araw na.', correction: 'actually kaliwang tuhod', area: 'Kaliwang tuhod', side: 'left', book: 'Magpa-appointment', newConcern: 'Masakit kaliwang siko ko', duration: 'tatlong araw', elbow: 'Kaliwang siko', symptom: 'sakit', trend: 'Mas masakit ngayon po', edited: 'Iniwastong concern sa kaliwang tuhod', description: 'Synthetic na paglalarawang sinuri lamang.' },
]

function converse(inputs, language) {
  let result = { newState: { preferred_language: language } }
  for (const message of inputs) result = fallbackOrthopedicReply(message, result.newState)
  return result
}

for (const row of rows) {
  test(`${row.language}: booking draft uses corrected side and explicit current details`, () => {
    const result = converse([row.start, row.correction, row.book], row.language)
    assert.equal(result.navigateTo, '/appointments')
    assert.equal(result.newState.side, row.side)
    const draft = createChatBookingDraft(result.newState)
    assert.equal(draft.language, row.language)
    assert.equal(draft.affectedArea, row.area)
    assert.ok(draft.concern.startsWith(row.area))
    assert.equal(draft.symptoms, row.symptom)
    assert.equal(draft.severity, 'moderate')
    assert.equal(draft.duration, 'days')
    // Preserve the patient's correction for explicit review, not a rewritten history.
    assert.ok(draft.description.includes(row.correction.toLowerCase()))
  })

  test(`${row.language}: a new concern cannot bring the old body, score or onset into review`, () => {
    const partial = converse([row.start, row.newConcern], row.language)
    const draft = createChatBookingDraft(partial.newState)
    assert.equal(draft.affectedArea, row.elbow)
    assert.equal(draft.severity, '')
    assert.equal(draft.duration, '')
    assert.equal(draft.description, row.newConcern.toLowerCase())
    const complete = converse([row.start, row.newConcern, '3', row.duration, row.book], row.language)
    const current = createChatBookingDraft(complete.newState)
    assert.equal(complete.navigateTo, '/appointments')
    assert.equal(current.affectedArea, row.elbow)
    assert.equal(current.severity, 'mild')
    assert.equal(current.duration, 'days')
    assert.doesNotMatch(current.description, /knee|tuhod|5\/10|five days|limang araw/i)
  })

  test(`${row.language}: a trend cannot carry the stale severity into booking`, () => {
    const pending = converse([row.start, row.trend], row.language)
    assert.equal(pending.newState.stage, 'ASK_SEVERITY')
    assert.equal(createChatBookingDraft(pending.newState).severity, '')
    const updated = fallbackOrthopedicReply('3', pending.newState)
    const draft = createChatBookingDraft(updated.newState)
    assert.equal(draft.severity, 'mild')
    assert.equal(draft.duration, 'days')
  })

  test(`${row.language}: only patient-edited review fields initialize booking; no restored health data or consent`, () => {
    const original = createChatBookingDraft(converse([row.start, row.correction, row.book], row.language).newState)
    const edited = { ...original, concern: row.edited, affectedArea: row.area, symptoms: row.symptom, severity: 'mild', duration: 'acute', description: row.description, patient_name: 'Must Not Copy', consent_to_data_processing: true, state: { original_message: 'Must Not Copy' } }
    const prefill = createAppointmentPrefill(edited)
    assert.deepEqual(Object.keys(prefill).sort(), ['concern', 'source', 'symptom_description', 'version'])
    const normalized = normalizeAppointmentPrefill({ ...prefill, patient_name: 'Must Not Copy', consent_to_data_processing: true })
    assert.deepEqual(Object.keys(normalized).sort(), ['concern', 'symptom_description'])
    const stored = JSON.stringify(createAppointmentDraft({ concern: 'Old concern', symptom_description: 'Old private description', consent_to_data_processing: true, patient_name: 'Old patient', preferred_date: '2026-10-13' }))
    const form = createInitialAppointmentForm({ today: '2026-10-13', storedDraft: stored, chatPrefill: normalized })
    assert.equal(form.concern, row.edited)
    assert.ok(form.symptom_description.includes(row.description))
    assert.doesNotMatch(form.symptom_description, /Must Not Copy|5\/10|five days|limang araw|Old private/)
    assert.equal(form.patient_name, '')
    assert.equal(form.consent_to_data_processing, false)
    assert.equal(original.severity, 'moderate')
    const refresh = createInitialAppointmentForm({ today: '2026-10-13', storedDraft: JSON.stringify(createAppointmentDraft(form)) })
    assert.equal(refresh.concern, '')
    assert.equal(refresh.symptom_description, '')
    assert.equal(refresh.consent_to_data_processing, false)
  })

  test(`${row.language}: outage booking uses the current corrected fallback state`, async (t) => {
    t.mock.method(console, 'info', () => {})
    t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
    t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 503 }))
    const { sendMessageToAPI } = await import(`../src/services/chatEngine.js?handoff=${row.language}`)
    let result = await sendMessageToAPI(row.start, { preferred_language: row.language })
    result = await sendMessageToAPI(row.correction, result.newState)
    result = await sendMessageToAPI(row.book, result.newState)
    assert.equal(result.source, 'fallback')
    assert.equal(result.navigateTo, '/appointments')
    const draft = createChatBookingDraft(result.newState)
    assert.equal(draft.affectedArea, row.area)
    assert.equal(draft.severity, 'moderate')
    assert.equal(draft.duration, 'days')
  })
}

test('uncertain answers remain uncertain rather than fabricated details in either language', () => {
  for (const language of ['english', 'filipino']) {
    const draft = createChatBookingDraft({ language, affected_body_parts: ['knee'], symptoms: ['pain'], severity: 'moderate', duration: 'days', severity_uncertain: true, duration_uncertain: true })
    assert.equal(draft.severity, 'uncertain')
    assert.equal(draft.duration, 'uncertain')
    assert.match(createAppointmentPrefill(draft).symptom_description, language === 'english' ? /Not sure/ : /Hindi sigurado/)
  }
})

test('empty or unreviewed envelopes cannot initialize a summary', () => {
  assert.equal(createAppointmentPrefill({ concern: '   ' }), null)
  assert.equal(normalizeAppointmentPrefill({ concern: 'Synthetic concern' }), null)
  assert.equal(createChatBookingDraft(null), null)
})

test('Filipino review translates recognized Flask compound symptom labels', () => {
  const draft = createChatBookingDraft({ language: 'filipino', affected_body_parts: ['knee'], side: 'left', symptoms: ['knee pain', 'swelling'], original_message: 'Synthetic original wording stays unchanged.' })
  assert.equal(draft.symptoms, 'sakit sa tuhod, pamamaga')
  assert.equal(draft.concern, 'Kaliwang tuhod: sakit sa tuhod')
  assert.equal(draft.description, 'Synthetic original wording stays unchanged.')
  assert.match(createAppointmentPrefill(draft).symptom_description, /Mga iniulat na sintomas: sakit sa tuhod, pamamaga/)
})

test('compound Filipino review translation is bounded to known bodies and symptoms', () => {
  const draft = createChatBookingDraft({ language: 'filipino', symptoms: ['elbow pain', 'lower back stiffness', 'unknown body pain', 'knee infection', 'not knee pain'] })
  assert.equal(draft.symptoms, 'sakit sa siko, paninigas sa ibabang likod, unknown body pain, knee infection, not knee pain')
})

test('English compound symptoms and fallback simple symptoms retain their original presentation', () => {
  assert.equal(createChatBookingDraft({ language: 'english', symptoms: ['knee pain', 'swelling'] }).symptoms, 'knee pain, swelling')
  assert.equal(createChatBookingDraft({ language: 'filipino', symptoms: ['pain', 'swelling'] }).symptoms, 'sakit, pamamaga')
})
