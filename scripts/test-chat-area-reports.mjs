import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_area_reports_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { captureAreaReports, validAreaReports } from '../src/services/chatAreaReports.js'
import { verifyAreaReports } from './verify-chat-area-reports.mjs'

assert.equal(challenge.cases.length, 9)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 9)
for (const prefix of ['EN', 'FIL', 'MIX']) assert.equal(challenge.cases.filter(row => row.id.startsWith(prefix)).length, 3)

function checkReport(result, own, other, language) {
  const state = result.newState
  assert.equal(state.stage, 'GUIDANCE')
  assert.deepEqual(state.affected_body_parts, [own.part])
  assert.equal(state.side ?? null, own.side)
  assert.equal(state.severity, own.severity)
  assert.equal(state.duration, own.duration)
  assert.equal(state.language, language)
  assert.ok(state.original_message.includes(own.score))
  assert.ok(state.original_message.includes(own.onset))
  assert.ok(state.original_message.includes(own.symptom))
  for (const word of [other.score, other.onset, other.part]) assert.ok(!state.original_message.includes(word), word)
  assert.notEqual(result.isUrgent, true)
  assert.notEqual(result.isEmergency, true)
  assert.ok(!result.navigateTo)
  assert.match(result.botReply, /chat-assessment-summary|chat-guidance-details/)
}

for (const row of challenge.cases) test(`${row.id} independent supplied details`, () => {
  const initial = { preferred_language: row.language }
  const saved = structuredClone(initial)
  const choice = reply(row.message, initial)
  assert.deepEqual(initial, saved)
  assert.equal(choice.newState.focus_required, true)
  assert.equal(choice.newState.area_reports.active, null)
  for (const field of ['severity', 'duration', 'side', 'care_category', 'symptoms', 'area_flow']) assert.equal(choice.newState[field], undefined, field)
  const choiceSnapshot = structuredClone(choice.newState)
  const first = reply(row.first, choice.newState)
  assert.deepEqual(choice.newState, choiceSnapshot)
  const own = row.reports[row.selected], other = row.reports[1 - row.selected]
  checkReport(first, own, other, row.language)
  assert.equal(first.newState.area_reports.active, own.part)
  assert.ok(first.showChips.includes(row.next))
  const firstSnapshot = structuredClone(first.newState)
  const second = reply(row.next, first.newState)
  assert.deepEqual(first.newState, firstSnapshot)
  checkReport(second, other, own, row.language)
  assert.equal(second.newState.area_reports, undefined)
  assert.equal(second.newState.area_flow, undefined)
})

test('natural location selection and language changes keep only the selected report', () => {
  const start = reply(challenge.cases[0].message, { preferred_language: 'english' }).newState
  const selected = reply('my hand first', start).newState
  assert.equal(selected.severity, 'mild')
  const changed = reply('Filipino please', selected)
  assert.equal(changed.newState.language, 'filipino')
  assert.ok(changed.showChips.includes('Sunod: Daliri ng paa'))
  const second = reply('Discuss Toe', changed.newState)
  assert.equal(second.newState.severity, 'moderate')
  assert.equal(second.newState.duration, 'chronic')
  assert.deepEqual(second.newState.affected_body_parts, ['toe'])
  assert.equal(second.newState.language, 'filipino')
})

test('pending selection retries remain bounded across a language request', () => {
  let state = reply(challenge.cases[0].message).newState
  state = reply('not sure', state).newState
  assert.equal(state.focus_clarifications, 1)
  state = reply('Filipino please', state).newState
  assert.equal(state.focus_clarifications, 1)
  assert.ok(state.area_reports)
  state = reply('hindi ko alam', state).newState
  assert.equal(state.area_reports, undefined)
  assert.equal(state.focus_required, undefined)
})

test('first-area correction does not change the saved second report', () => {
  let state = reply(challenge.cases[0].message).newState
  state = reply('Hand', state).newState
  const original = structuredClone(state.area_reports)
  state = reply('Actually my right hand hurts 4/10 for three days', state).newState
  assert.equal(state.severity, 'moderate')
  assert.deepEqual(state.area_reports, original)
  const second = reply('Discuss Toe', state)
  assert.equal(second.newState.severity, 'moderate')
  assert.equal(second.newState.duration, 'chronic')
  assert.equal(second.newState.side, 'left')
  assert.doesNotMatch(second.newState.original_message, /4\/10|three days|hand/)
})

test('warnings and pending safety cannot be postponed by a queued selection', () => {
  const choice = reply(challenge.cases[0].message).newState
  const active = reply('Hand', choice).newState
  for (const source of [{}, choice, active]) {
    const emergency = reply('I cannot breathe. ' + challenge.cases[0].message, source)
    assert.equal(emergency.isEmergency, true)
    assert.equal(emergency.newState.area_reports, undefined)
  }
  const pending = reply('Actually my hand hurts 9/10 today', active).newState
  assert.equal(pending.stage, 'ASK_SAFETY')
  for (const message of ['Toe', 'Discuss Toe', 'Sunod: Daliri ng paa']) {
    const held = reply(message, pending)
    assert.equal(held.newState.stage, 'ASK_SAFETY')
    assert.deepEqual(held.newState.affected_body_parts, ['hand'])
    assert.ok(!held.showChips.includes('Discuss Toe'))
  }
  const unsafe = reply("I don't know", pending)
  assert.equal(unsafe.isUrgent, true)
  assert.equal(unsafe.newState.area_reports, undefined)
  assert.ok(!unsafe.showChips.includes('Discuss Toe'))
})

test('reset, navigation and a new complaint discard the saved descriptions', () => {
  const choice = reply(challenge.cases[0].message).newState
  const active = reply('Hand', choice).newState
  for (const source of [choice, active]) {
    assert.equal(reply('Start over', source).newState.area_reports, undefined)
    assert.equal(reply('Book appointment', source).newState.area_reports, undefined)
    const different = reply('My knee hurts', source).newState
    assert.equal(different.area_reports, undefined)
    assert.equal(different.severity, undefined)
  }
  assert.equal(reply('My left hand hurts', choice).newState.area_reports, undefined)
})

test('finite clauses reject uncertain, severe, denied, invalid, mixed and arbitrary extra details', () => {
  const texts = [
    'My hand hurts 3/10 for two days and my toes are stiff 9/10 today',
    'My hand hurts 3/10 for two days and my toes are swollen 6/10 for one week',
    'My hand hurts 3/10 for two days and my toes are numb 6/10 for one week',
    'My hand hurts 3/10 for two days and my toes are not stiff 6/10 for one week',
    'What if ' + challenge.cases[0].message, challenge.cases[0].message + '?',
    challenge.cases[0].message + '; my knee hurts',
    challenge.cases[0].message + ' and I have a fever',
    challenge.cases[0].message.replace('3/10', '3/10 or 5/10'),
    challenge.cases[0].message.replace('two days', 'two days or two weeks'),
    challenge.cases[0].message.replace('3/10', '0/10'),
    challenge.cases[0].message.replace('hand', 'wrist').replace('toes', 'finger'),
    challenge.cases[0].message.replace('hand', 'back'),
    challenge.cases[0].message + '<script>alert(1)</script>', ' '.repeat(481) + challenge.cases[0].message,
  ]
  for (const text of texts) assert.equal(captureAreaReports(text), null, text)
  for (const source of [{ stage: 'GUIDANCE' }, { original_message: 'elbow pain' }, { area_flow: {} }, { reference_required: true }]) {
    assert.equal(captureAreaReports(challenge.cases[0].message, source), null)
  }
})

test('untrusted report context is structurally and grammatically revalidated', () => {
  const valid = captureAreaReports(challenge.cases[0].message)
  assert.ok(validAreaReports(valid))
  for (const value of [null, [], {}, 1, { ...valid, active: true }, { ...valid, active: [] },
    { ...valid, reports: [valid.reports[0]] }, { ...valid, reports: [...valid.reports, valid.reports[0]] },
    { ...valid, reports: [null, valid.reports[1]] }, { ...valid, reports: [{}, valid.reports[1]] },
    { ...valid, extra: 'private arbitrary text' }, { ...valid, reports: ['unknown medical text', valid.reports[1]] },
    { ...valid, reports: [valid.reports[0], valid.reports[0]] }]) {
    assert.equal(validAreaReports(value), null)
    assert.doesNotThrow(() => reply('My knee hurts', { area_reports: value }))
  }
})

test('follow-ups offer the second description once and never modify the source metadata', () => {
  const start = reply(challenge.cases[0].message).newState
  const first = reply('Hand', start).newState
  const saved = structuredClone(first)
  const followup = reply('what can I do?', first)
  assert.deepEqual(first, saved)
  assert.equal(followup.botReply.split('Would you like to discuss').length - 1, 1)
  assert.equal(followup.showChips.filter(chip => chip === 'Discuss Toe').length, 1)
})

test('HTTP verifier rejects non-local origins and undeclared cohorts before any request', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected network access') })
  for (const url of ['https://orthoguide.tech', 'http://example.com:5200', 'http://127.0.0.1:80',
    'http://user:pass@127.0.0.1:5200', 'http://127.0.0.1:5200/path', 'http://127.0.0.1:5200/?x=1',
    'http://127.0.0.1:5200/#fragment']) await assert.rejects(verifyAreaReports(url, 'english'))
  await assert.rejects(verifyAreaReports('http://127.0.0.1:5200', 'unknown'))
})

test('HTTP verifier rejects a mismatched recovered severity and restores globals (mock HTTP)', async t => {
  const now = Date.now, navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  let current = 'healthy', chats = 0
  const fake = async (url, init) => {
    const path = new URL(url).pathname
    if (path === '/_fixture/status') return Response.json({ mode: 'healthy', chat_requests: 0, backend_responses: 0, injected_failures: 0 })
    if (path === '/_fixture') {
      current = new URLSearchParams(init.body).get('mode')
      return new Response(null, { status: 303 })
    }
    assert.equal(path, '/api/chat')
    chats++
    if (current === 'unavailable') return Response.json({}, { status: 503 })
    const data = JSON.parse(init.body), result = reply(data.message, data.state)
    return Response.json({ reply: result.botReply, state: { ...result.newState, severity: 'severe' },
      chips: result.showChips, is_emergency: false, is_urgent: false })
  }
  t.mock.method(globalThis, 'fetch', fake)
  const savedFetch = globalThis.fetch
  t.mock.method(console, 'info', () => {})
  await assert.rejects(verifyAreaReports('http://127.0.0.1:5200', 'english'), error => {
    assert.equal(error.integrationDiagnostic.position.case, 'EN-1')
    assert.equal(error.integrationDiagnostic.position.turn, 3)
    assert.deepEqual(error.integrationDiagnostic.checks, ['severity'])
    return true
  })
  assert.equal(chats, 2)
  assert.equal(current, 'healthy')
  assert.equal(globalThis.fetch, savedFetch)
  assert.equal(Date.now, now)
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'navigator'), navigator)
})
