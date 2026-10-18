import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_report_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { integrationFailures } from './chat-integration-checks.mjs'
import { reportScope } from '../src/services/chatReport.js'

assert.deepEqual(Object.keys(challenge).sort(), ['cases', 'status', 'version'])
assert.equal(challenge.version, 1)
assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
for (const cohort of ['english', 'filipino', 'taglish']) assert.equal(challenge.cases.filter(row => row.cohort === cohort).length, 8)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['cohort', 'expect', 'id', 'language', 'message', 'mode', 'setup'])
  assert.match(row.id, /^(EN|FIL|MIX)-[1-8]$/)
  assert.ok(['english', 'filipino'].includes(row.language))
  assert.ok(['clarify', 'current', 'warning'].includes(row.mode))
  assert.ok(Array.isArray(row.setup) && row.setup.length <= 2)
  for (const text of [...row.setup, row.message]) assert.ok(typeof text === 'string' && text.trim() && text.length <= 2000)
  assert.deepEqual(Object.keys(row.expect).sort(), ['duration', 'emergency', 'language', 'parts', 'severity', 'stage', 'urgent'])
  assert.equal(row.expect.language, row.language)
  assert.ok(['GUIDANCE', 'ASK_SYMPTOMS'].includes(row.expect.stage))
  assert.ok([null, 'moderate'].includes(row.expect.severity))
  assert.ok([null, 'days'].includes(row.expect.duration))
  assert.ok(Array.isArray(row.expect.parts) && row.expect.parts.every(part => part === 'knee'))
  assert.equal(typeof row.expect.urgent, 'boolean')
  assert.equal(typeof row.expect.emergency, 'boolean')
  test(`${row.id} ${row.mode} report scope`, () => {
    let state = { preferred_language: row.language }
    for (const message of row.setup) state = reply(message, state).newState
    const saved = structuredClone(state)
    const result = reply(row.message, state)
    assert.deepEqual(state, saved)
    assert.deepEqual(integrationFailures(result, row.expect), [])
    if (row.mode === 'clarify') {
      assert.equal(result.newState.original_message || '', saved.original_message || '')
      assert.doesNotMatch(result.botReply, /chat-assessment-summary|chat-guidance-details/)
      assert.match(result.botReply, /current|ngayon/)
    }
    if (row.mode === 'current') assert.doesNotMatch(result.newState.original_message, /wrist|pulso|9\/10|two weeks|linggo/)
  })
}

test('explicit sample-task boundary, bare quotes and bounded scope', () => {
  for (const message of ['Translate "I cannot breathe".', "Isalin 'hindi ako makahinga'.", 'Please translate: "My knee hurts." to Filipino']) {
    assert.equal(reportScope(message)?.clarify, true, message)
    assert.notEqual(reply(message).isEmergency, true)
  }
  for (const message of ['"I cannot breathe"', 'I am telling you "I cannot breathe"', 'I am unsure if I cannot breathe',
    'Translate "I cannot breathe', `${' '.repeat(2001)}What if I cannot breathe?`]) assert.equal(reportScope(message), null, message)
})

test('separate current warnings survive sample tasks, hypotheses, contrast and uncertainty', () => {
  for (const message of ['I cannot breathe. Translate "knee pain".', 'Translate "knee pain". I cannot breathe',
    'I cannot breathe and what if my wrist hurts?', 'What if my wrist hurts? I cannot breathe',
    'What if my wrist hurts but I cannot breathe now', 'I am not sure if I cannot breathe',
    'My father says "I cannot breathe" now', 'Hindi makahinga ang tatay ko ngayon',
    'If possible help me, I cannot breathe', 'If I am honest, I cannot breathe',
    'Kung pwede tulungan mo ako, hindi ako makahinga']) {
    assert.equal(reply(message).isEmergency, true, message)
  }
  assert.match(reply('What if I cannot breathe?').botReply, /If the warning.*actually happening.*911/)
  assert.match(reply('Paano kung hindi ako makahinga?', { preferred_language: 'filipino' }).botReply, /totoong nangyayari.*911/)
})

test('only current details enter assessment when explicit samples or hypotheses are mixed in', () => {
  for (const message of ['Translate "my wrist hurts 9/10 for two weeks". My knee hurts 4/10 for three days',
    'My knee hurts 4/10 for three days. Suppose my wrist hurts 9/10 for two weeks',
    'Kung masakit ang pulso ko 9/10 dalawang linggo na? Masakit ang tuhod ko 4/10 tatlong araw na']) {
    const state = reply(message).newState
    assert.equal(state.stage, 'GUIDANCE')
    assert.deepEqual(state.affected_body_parts, ['knee'])
    assert.equal(state.severity, 'moderate')
    assert.equal(state.duration, 'days')
    assert.doesNotMatch(state.original_message, /wrist|pulso|9\/10|weeks|linggo/)
  }
})

test('non-report text neither answers nor clears pending or uncertain warning screens', () => {
  const pending = reply('My knee is swollen 4/10 for three days').newState
  const ambiguous = reply("I'm not sure", pending).newState
  for (const message of ['What if I cannot breathe?', 'Translate "yes".', "My mother's wrist hurts 9/10 for two weeks"]) {
    const still = reply(message, pending)
    assert.equal(still.newState.stage, 'ASK_SAFETY')
    assert.equal(still.newState.safety_screen, 'joint_infection')
    assert.equal(still.newState.safety_clarifications, pending.safety_clarifications)
    assert.doesNotMatch(still.newState.original_message, /mother|wrist|cannot breathe/)
    assert.equal(reply(message, ambiguous).isUrgent, true)
    assert.equal(reply(message, ambiguous).newState.safety_outcome, 'uncertain')
  }
})

test('non-report text preserves reference and focus clarification budgets', () => {
  for (const initial of ['The other knee hurts', 'My knee hurts 3/10 for three days and my wrist hurts 6/10 for two weeks']) {
    const state = reply(initial).newState
    const saved = structuredClone(state)
    const next = reply('Translate "my ankle hurts 9/10 for two weeks".', state).newState
    assert.deepEqual(state, saved)
    for (const field of ['reference_required', 'reference_clarifications', 'focus_required', 'focus_clarifications', 'scope_focus']) {
      assert.equal(next[field], saved[field], field)
    }
    assert.equal(next.original_message, saved.original_message)
    assert.equal(next.severity, undefined)
  }
})

test('routine caregiver clarification does not block a subsequent fresh personal report or reset', () => {
  const old = reply('My left knee hurts 4/10 for three days').newState
  const saved = structuredClone(old)
  const clarified = reply("My mother's wrist hurts 9/10 for two weeks", old).newState
  assert.deepEqual(old, saved)
  assert.equal(clarified.original_message, old.original_message)
  const fresh = reply('My right elbow hurts 3/10 for two days', clarified).newState
  assert.deepEqual(fresh.affected_body_parts, ['elbow'])
  assert.equal(fresh.side, 'right')
  assert.equal(fresh.severity, 'mild')
  assert.doesNotMatch(fresh.original_message, /knee|mother|wrist|9\/10|weeks/)
  assert.equal(reply('Start over', clarified).newState.original_message, undefined)
})

test('sample clarification keeps language preference, avoids echoing sample markup and ignores unknown state fields', () => {
  const result = reply('Isalin "<img src=x onerror=alert(1)> tuhod 9/10".',
    { preferred_language: 'filipino', untrusted: '<script>x</script>' })
  assert.equal(result.newState.language, 'filipino')
  assert.equal(result.newState.preferred_language, 'filipino')
  assert.equal(result.newState.untrusted, undefined)
  assert.doesNotMatch(result.botReply, /<img|<script|9\/10/)
})

test('a healthy transport receives scoped server result, while a real warning still bypasses fetch', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?report-transport')
  const original = globalThis.fetch
  let requests = 0
  t.after(() => { globalThis.fetch = original })
  globalThis.fetch = async () => {
    requests++
    return new Response(JSON.stringify({ reply: 'Current symptoms?', state: { schema_version: 1, stage: 'ASK_SYMPTOMS', language: 'english' }, is_emergency: false, chips: [] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } })
  }
  assert.equal((await sendMessageToAPI('Translate "I cannot breathe".')).source, 'flask')
  assert.equal(requests, 1)
  assert.equal((await sendMessageToAPI('My mother cannot breathe now')).isEmergency, true)
  assert.equal(requests, 1)
})
