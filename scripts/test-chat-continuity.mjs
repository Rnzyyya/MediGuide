import assert from 'node:assert/strict'
import test from 'node:test'

let sequence = 0
async function engine(t) {
  t.mock.method(console, 'info', () => {})
  t.mock.getter(globalThis, 'navigator', () => ({ onLine: true }))
  return import(`../src/services/chatEngine.js?continuity=${++sequence}`)
}

function apiReply(result) {
  return new Response(JSON.stringify({ reply: result.botReply, state: result.newState, chips: result.showChips || [], navigate_to: result.navigateTo || null, is_emergency: Boolean(result.isEmergency) }), { headers: { 'Content-Type': 'application/json' } })
}

const cohorts = [
  { name: 'English to Filipino', start: 'My left knee hurts 5/10 for five days.', correction: 'Actually right knee', side: 'right', from: 'english', to: 'filipino', newConcern: 'Masakit kaliwang siko ko', warning: 'My right knee is swollen 5/10 for five days.', yes: 'Yes', followup: 'Ano ang pwede kong gawin?' },
  { name: 'Filipino to English', start: 'Masakit kanang tuhod ko 5/10 limang araw na.', correction: 'actually kaliwang tuhod', side: 'left', from: 'filipino', to: 'english', newConcern: 'My left elbow hurts', warning: 'May sakit at pamamaga sa kanang tuhod ko 5/10 limang araw na.', yes: 'Oo', followup: 'What can I do?' },
]

for (const row of cohorts) {
  test(`${row.name}: side correction and language survive outage and recovery`, async (t) => {
    const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
    const inputs = []
    t.mock.method(globalThis, 'fetch', async (_, init) => {
      const input = JSON.parse(init.body)
      inputs.push(input)
      if (inputs.length === 2) return new Response('{}', { status: 503 })
      return apiReply(fallbackOrthopedicReply(input.message, input.state))
    })
    let result = await sendMessageToAPI(row.start, { preferred_language: row.from })
    assert.equal(result.source, 'flask')
    result = await sendMessageToAPI(row.correction, result.newState)
    assert.equal(result.source, 'fallback')
    assert.equal(result.newState.side, row.side)
    result = await sendMessageToAPI(row.followup, { ...result.newState, preferred_language: row.to })
    assert.equal(result.source, 'fallback')
    assert.equal(result.newState.language, row.to)
    assert.equal(result.newState.preferred_language, row.to)
    assert.equal(result.newState.severity, 'moderate')
    assert.equal(result.newState.duration, 'days')
    assert.deepEqual(result.newState.affected_body_parts, ['knee'])
    assert.equal(inputs.length, 2)
    t.mock.timers.tick(30001)
    result = await sendMessageToAPI(row.followup, result.newState)
    assert.equal(result.source, 'flask')
    assert.equal(inputs.at(-1).state.side, row.side)
    assert.equal(inputs.at(-1).state.preferred_language, row.to)
    assert.equal(result.newState.side, row.side)
    assert.equal(result.newState.duration, 'days')
  })

  test(`${row.name}: a new body part cannot inherit old severity or onset`, async (t) => {
    const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
    let calls = 0
    t.mock.method(globalThis, 'fetch', async (_, init) => {
      if (++calls === 2) throw new TypeError('Synthetic outage')
      const input = JSON.parse(init.body)
      return apiReply(fallbackOrthopedicReply(input.message, input.state))
    })
    let result = await sendMessageToAPI(row.start, { preferred_language: row.from })
    result = await sendMessageToAPI(row.newConcern, { ...result.newState, preferred_language: row.to })
    assert.equal(result.source, 'fallback')
    assert.equal(result.newState.stage, 'ASK_SEVERITY')
    assert.deepEqual(result.newState.affected_body_parts, ['elbow'])
    assert.equal(result.newState.side, 'left')
    assert.equal(result.newState.severity, undefined)
    assert.equal(result.newState.duration, undefined)
    result = await sendMessageToAPI('3', result.newState)
    assert.equal(result.newState.stage, 'ASK_DURATION')
    assert.equal(result.newState.severity, 'mild')
    assert.equal(result.newState.duration, undefined)
    assert.equal(result.newState.language, row.to)
    assert.equal(calls, 2)
  })

  test(`${row.name}: language changes never clear a retained warning`, async (t) => {
    const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
    let calls = 0
    t.mock.method(globalThis, 'fetch', async (_, init) => {
      calls++
      const input = JSON.parse(init.body)
      return apiReply(fallbackOrthopedicReply(input.message, input.state))
    })
    const pending = await sendMessageToAPI(row.warning, { preferred_language: row.from })
    assert.equal(pending.newState.stage, 'ASK_SAFETY')
    const urgent = await sendMessageToAPI(row.yes, pending.newState)
    const result = await sendMessageToAPI(row.followup, { ...urgent.newState, preferred_language: row.to })
    assert.equal(result.source, 'fallback')
    assert.equal(result.newState.safety_outcome, 'urgent')
    assert.equal(result.newState.language, row.to)
    assert.equal(result.newState.preferred_language, row.to)
    assert.equal(calls, 1)
  })
}

test('already canceled turns never send a request or create an assessment', async (t) => {
  const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
  const controller = new AbortController()
  controller.abort()
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    calls++
    const input = JSON.parse(init.body)
    return apiReply(fallbackOrthopedicReply(input.message, input.state))
  })
  await assert.rejects(sendMessageToAPI('My knee hurts 5/10 for five days.', null, { signal: controller.signal }), { name: 'AbortError' })
  assert.equal(calls, 0)
})

test('reset cancellation aborts the old request without putting a new conversation in cooldown', async (t) => {
  const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  const controller = new AbortController()
  let calls = 0
  let oldSignal
  t.mock.method(globalThis, 'fetch', (_, init) => {
    calls++
    if (calls === 1) {
      oldSignal = init.signal
      return new Promise((_, reject) => oldSignal.addEventListener('abort', () => reject(new DOMException('Canceled', 'AbortError')), { once: true }))
    }
    const input = JSON.parse(init.body)
    return Promise.resolve(apiReply(fallbackOrthopedicReply(input.message, input.state)))
  })
  const old = sendMessageToAPI('My knee hurts 5/10 for five days.', null, { signal: controller.signal }).then(() => null, (error) => error)
  controller.abort()
  t.mock.timers.tick(3500)
  assert.equal((await old)?.name, 'AbortError')
  assert.equal(oldSignal.aborted, true)
  const current = await sendMessageToAPI('My left elbow hurts 3/10 for three days.')
  assert.equal(current.source, 'flask')
  assert.deepEqual(current.newState.affected_body_parts, ['elbow'])
  assert.equal(calls, 2)
})

test('canceling during response parsing cannot deliver the abandoned body', async (t) => {
  const { sendMessageToAPI, fallbackOrthopedicReply } = await engine(t)
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  const controller = new AbortController()
  const safe = fallbackOrthopedicReply('My knee hurts 5/10 for five days.')
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: () => new Promise((resolve) => setTimeout(() => resolve({ reply: safe.botReply, state: safe.newState, chips: [], is_emergency: false }), 2000)) }))
  const old = sendMessageToAPI('My knee hurts 5/10 for five days.', null, { signal: controller.signal }).then(() => null, (error) => error)
  await Promise.resolve()
  controller.abort()
  t.mock.timers.tick(2000)
  assert.equal((await old)?.name, 'AbortError')
})
