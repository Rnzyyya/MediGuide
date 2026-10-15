import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { legWarning } from '../src/services/chatLegWarning.js'
import policy from '../backend/data/chat_leg_warning.json' with { type: 'json' }
import { ANATOMY_PARTS } from '../src/services/chatAnatomy.js'

const reports = [
  'My left calf hurts and is swollen',
  'My thigh is swollen',
  'My right leg hurts and the skin is red',
  'Namamaga ang kaliwang binti ko',
  'Masakit ang hita ko at namamaga',
  'My calf is namamaga po',
]

for (const language of ['english', 'filipino']) {
  test(`leg swelling bypasses detail collection and joint-fever screening: ${language}`, () => {
    for (const message of reports) {
      const result = reply(message, { preferred_language: language })
      assert.equal(result.newState.safety_screened, 'leg_swelling', message)
      assert.equal(result.newState.safety_outcome, 'urgent', message)
      assert.equal(result.isEmergency, false)
      assert.equal(result.isUrgent, true)
      assert.match(result.botReply, language === 'english' ? /assessment today/ : /ngayong araw/)
      assert.doesNotMatch(result.botReply, /hot or red swollen joint|kasukasuan|chat-guidance-details/)
      assert.ok(!result.showChips.includes('Book appointment'))
    }
  })
  test(`leg symptoms with cardiopulmonary signs bypass booking and followups: ${language}`, () => {
    for (const message of [
      'My calf is swollen and I have chest pain',
      'My thigh hurts and I feel short of breath',
      'Namamaga ang binti ko at hirap akong huminga',
      'Masakit ang hita ko at masakit ang dibdib ko',
    ]) {
      const result = reply(message, { preferred_language: language })
      assert.equal(result.isEmergency, true, message)
      assert.match(result.botReply, /911/)
      assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
      assert.deepEqual(result.showChips, [])
    }
  })
}

test('denials, routine calf pain and unrelated swelling do not trigger leg warning', () => {
  for (const message of [
    'My calf hurts 3/10 for three days, no swelling',
    'My calf is not swollen', 'Hindi namamaga ang binti ko',
    'My calf hurts and my wrist is swollen',
    'What if my calf becomes swollen?',
    'My calf hurts but no chest pain and no swelling',
  ]) {
    const result = reply(message)
    assert.notEqual(result.newState.safety_screened, 'leg_swelling', message)
    assert.notEqual(result.isEmergency, true, message)
  }
})

test('denied cardiopulmonary signs do not turn an urgent leg report into an emergency', () => {
  for (const message of [
    'My calf is swollen, no chest pain or shortness of breath',
    'Namamaga ang binti ko, walang sakit sa dibdib o hirap huminga',
  ]) {
    const result = reply(message)
    assert.equal(result.isEmergency, false)
    assert.equal(result.newState.safety_outcome, 'urgent')
  }
})

test('bare new swelling or chest pain retains the current leg context', () => {
  const initial = reply('My calf hurts 3/10 for three days').newState
  const urgent = reply('It is swollen now', initial)
  assert.equal(urgent.newState.safety_screened, 'leg_swelling')
  const emergency = reply('I have chest pain', urgent.newState)
  assert.equal(emergency.isEmergency, true)
})

test('urgent followups cannot downgrade and a distinct wrist complaint starts fresh', () => {
  const urgent = reply('My calf is swollen').newState
  const saved = structuredClone(urgent)
  for (const question of ['What can I do?', 'What should I avoid?', 'Filipino please']) {
    const result = reply(question, urgent)
    assert.equal(result.newState.safety_outcome, 'urgent')
    assert.doesNotMatch(result.botReply, /chat-guidance-details/)
  }
  assert.deepEqual(urgent, saved)
  const next = reply('My wrist hurts', urgent).newState
  assert.deepEqual(next.affected_body_parts, ['wrist'])
  assert.equal(next.safety_outcome, undefined)
})

test('a previous clear answer cannot suppress new leg swelling; raw emergencies keep precedence', () => {
  const state = reply('My calf hurts 3/10 for three days').newState
  const result = reply('My calf is swollen now', { ...state, safety_screened: 'leg_swelling', safety_outcome: 'clear' })
  assert.equal(result.newState.safety_outcome, 'urgent')
  assert.equal(reply('My calf is cold and pale').isEmergency, true)
  assert.equal(reply('My calf is swollen and I cannot breathe').isEmergency, true)
})

test('body-first and resolved swelling denials cannot become new warning evidence', () => {
  for (const message of ['No calf swelling', 'My calf is no longer swollen',
    'Hindi na namamaga ang binti ko', 'Wala namang pamamaga sa hita ko',
    'My calf hurts but it is not red', 'My calf hurts. My wrist is swollen.',
    'My calf is fine and I have chest pain']) {
    assert.equal(legWarning(message), null, message)
  }
  assert.equal(legWarning('My wrist hurts; my calf is swollen')?.outcome, 'urgent')
  assert.equal(legWarning('My calf is swollen. What if I get chest pain?')?.outcome, 'urgent')
  assert.equal(legWarning('What if my wrist is swollen? My calf is swollen now')?.outcome, 'urgent')
})

test('finite shared policy uses known keys and non-diagnostic copy', () => {
  const known = new Set(ANATOMY_PARTS.map(part => part.key))
  assert.equal(policy.leg_sites.length, new Set(policy.leg_sites).size)
  assert.ok(policy.leg_sites.every(part => known.has(part)))
  for (const language of ['english', 'filipino']) {
    assert.ok(policy.urgent[language].trim() && !/[<>]/.test(policy.urgent[language]))
  }
  assert.equal(legWarning('My calf hurts 3/10 for three days'), null)
})

test('urgent and emergency leg replies never wait for fetch', async (t) => {
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?leg-warning-transport')
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected network request') })
  const urgent = await sendMessageToAPI('My calf is swollen')
  assert.equal(urgent.isUrgent, true)
  const emergency = await sendMessageToAPI('I have chest pain', urgent.newState)
  assert.equal(emergency.isEmergency, true)
  assert.equal(globalThis.fetch.mock.calls.length, 0)
})
