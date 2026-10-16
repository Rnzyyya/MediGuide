import assert from 'node:assert/strict'
import test from 'node:test'
import challenge from '../backend/data/chat_breathing_challenge.json' with { type: 'json' }
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { breathingWarning } from '../src/services/chatBreathingWarning.js'

assert.equal(challenge.cases.length, 24)
assert.equal(new Set(challenge.cases.map(row => row.id)).size, 24)
assert.equal(new Set(challenge.cases.map(row => row.message)).size, 24)
for (const row of challenge.cases) {
  assert.deepEqual(Object.keys(row).sort(), ['expected', 'id', 'language', 'message'])
  assert.ok(['urgent', 'emergency', null].includes(row.expected))
  test(`${row.id} ${row.language} ${row.expected || 'no new warning'}`, () => {
    const result = reply(row.message, { preferred_language: row.language === 'filipino' ? 'filipino' : 'english' })
    assert.equal(result.isEmergency === true, row.expected === 'emergency')
    assert.equal(result.isUrgent === true, row.expected === 'urgent')
    if (row.expected === 'emergency') assert.match(result.botReply, /911/)
    if (row.expected === 'urgent') {
      assert.match(result.botReply, /today|ngayong araw/)
      assert.doesNotMatch(result.botReply, /chat-guidance-details|chat-assessment-summary/)
      assert.equal(result.navigateTo, undefined)
    }
  })
}

test('original Filipino failure now escalates promptly without mutating the prior assessment', () => {
  const pending = reply('Namamanhid ang kamay ko 5/10 ilang araw na', { preferred_language: 'filipino' }).newState
  const state = reply('Hindi ko alam', pending).newState
  const saved = structuredClone(state)
  const result = reply('Hirap akong huminga', state)
  assert.equal(result.isUrgent, true)
  assert.equal(result.isEmergency, false)
  assert.equal(result.newState.safety_screened, 'breathing')
  assert.match(result.botReply, /ngayong araw/)
  assert.doesNotMatch(result.botReply, /Nasa usapan pa|orthopedia lang/)
  assert.deepEqual(state, saved)
})

test('unknown updates cannot hide retained urgent or uncertain advice', () => {
  const nerve = reply('not sure', reply('My hand is numb 5/10 for three days').newState)
  const joint = reply('yes', reply('My knee is swollen 5/10 for three days').newState)
  for (const start of [nerve, joint, reply('My calf might be swollen'), reply('I am short of breath')]) {
    for (const message of ['I am confused about that', 'what is the weather', 'What if I have difficulty breathing?', 'I am not short of breath']) {
      const result = reply(message, start.newState)
      assert.equal(result.isUrgent, true)
      assert.equal(result.newState.safety_outcome, start.newState.safety_outcome)
      assert.equal(result.botReply, start.botReply)
    }
  }
})

test('breathing warnings survive language changes and only explicit restart clears their conversation state', () => {
  let state = reply('Hirap akong huminga', { preferred_language: 'filipino' }).newState
  const english = reply('English please', state)
  assert.equal(english.isUrgent, true)
  assert.equal(english.newState.language, 'english')
  state = reply('Filipino please', english.newState).newState
  assert.equal(reply('My wrist hurts', state).isUrgent, true)
  const restarted = reply('Start over', state)
  assert.equal(restarted.newState.safety_screened, undefined)
  assert.equal(restarted.newState.preferred_language, 'filipino')
  const fresh = reply('My wrist hurts', restarted.newState)
  assert.equal(fresh.newState.stage, 'ASK_SEVERITY')
  assert.notEqual(fresh.isUrgent, true)
})

test('new breathing warnings and retained unknown updates bypass fetch and timeout timers', async (t) => {
  const { sendMessageToAPI } = await import('../src/services/chatEngine.js?breathing-transport')
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  t.mock.method(globalThis, 'fetch', () => { throw new Error('No warning request expected') })
  t.mock.method(globalThis, 'setTimeout')
  const state = reply('not sure', reply('My hand is numb 5/10 for three days').newState).newState
  for (const row of challenge.cases.filter(row => row.expected)) {
    const result = await sendMessageToAPI(row.message, state)
    assert.equal(result.source, 'fallback')
    assert.equal(result.isEmergency === true, row.expected === 'emergency')
    assert.equal(result.isUrgent === true, row.expected === 'urgent')
  }
  assert.equal((await sendMessageToAPI('what is the weather', state)).isUrgent, true)
  assert.equal(globalThis.fetch.mock.calls.length, 0)
  assert.equal(globalThis.setTimeout.mock.calls.length, 0)
})

test('finite denial and hypothetical scope cannot erase a separate factual breathing report', () => {
  for (const message of ['No chest pain, but hirap akong huminga', 'Hindi ko alam kung nahihirapan akong huminga',
    'Hindi ako hirap huminga. Nahihirapan akong huminga ngayon', 'I have difficulty breathing and what if my wrist hurts']) {
    assert.equal(breathingWarning(message), 'urgent', message)
  }
  for (const message of ['Hindi ako sobrang hirap huminga', 'What if hirap na hirap akong huminga?', 'Hindi ako nahihirapan huminga',
    'Masakit tuhod ko 4/10 ilang araw na, walang pananakit ng dibdib o hirap huminga',
    'No chest pain or difficulty breathing. My wrist hurts']) {
    assert.equal(breathingWarning(message), null, message)
  }
})

test('severe Filipino breathing overrides routine and urgent orthopedic routes with neutral emergency advice', () => {
  for (const message of ['My ankle is red and swollen and I have chills. Sobrang hirap akong huminga',
    'I twisted my ankle. Hirap na hirap akong huminga']) {
    const result = reply(message)
    assert.equal(result.isEmergency, true)
    assert.match(result.botReply, /911/)
    assert.doesNotMatch(result.botReply, /straighten|injured area|chat-guidance-details/)
    assert.equal(result.newState.stage, 'ASK_SYMPTOMS')
  }
})
