import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import challenge from '../backend/data/chat_area_reports_challenge.json' with { type: 'json' }
import { safeError } from './chat-transport-diagnostics.mjs'

function equal(field, actual, expected) {
  try { assert.deepEqual(actual, expected) } catch (error) {
    error.integrationChecks = [field]
    throw error
  }
}

function check(result, own, other, language) {
  const state = result.newState
  equal('stage', state.stage, 'GUIDANCE')
  equal('parts', state.affected_body_parts, [own.part])
  for (const field of ['side', 'severity', 'duration']) equal(field, state[field] ?? null, own[field])
  equal('language', state.language, language)
  for (const word of [own.score, own.onset, own.symptom]) assert.ok(state.original_message.includes(word), word)
  for (const word of [other.score, other.onset, other.part]) assert.ok(!state.original_message.includes(word), word)
  assert.notEqual(result.isEmergency, true)
  assert.notEqual(result.isUrgent, true)
  assert.ok(!result.navigateTo)
}

export async function verifyAreaReports(origin, cohort) {
  const url = new URL(origin)
  assert.ok(url.protocol === 'http:' && url.hostname === '127.0.0.1' && Number(url.port) >= 1024 && Number(url.port) <= 65535
    && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash)
  const base = url.origin
  assert.ok(['english', 'filipino', 'taglish'].includes(cohort))
  assert.equal(challenge.cases.length, 9)
  assert.equal(new Set(challenge.cases.map(row => row.id)).size, 9)
  const rows = challenge.cases.filter(row => row.id.startsWith({ english: 'EN-', filipino: 'FIL-', taglish: 'MIX-' }[cohort]))
  assert.equal(rows.length, 3)
  const request = globalThis.fetch, originalNow = Date.now
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  let now = originalNow(), requests = 0, turns = 0, warningChecks = 0
  let position = null
  let primaryError = null
  const mode = async value => {
    const response = await request(`${base}/_fixture`, { method: 'POST', redirect: 'manual', credentials: 'omit',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ mode: value }), signal: AbortSignal.timeout(5000) })
    assert.equal(response.status, 303)
    await response.body?.cancel()
  }
  const status = async () => {
    const response = await request(`${base}/_fixture/status`, { redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(5000) })
    assert.equal(response.status, 200)
    return response.json()
  }
  assert.deepEqual(await status(), { mode: 'healthy', chat_requests: 0, backend_responses: 0, injected_failures: 0 })
  try {
    Date.now = () => now
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } })
    globalThis.fetch = (url, init) => {
      assert.equal(new URL(url).pathname, '/api/chat')
      assert.equal(init.method, 'POST')
      assert.deepEqual(Object.keys(init.headers), ['Content-Type'])
      assert.ok(++requests <= 30)
      return request(`${base}/api/chat`, { ...init, credentials: 'omit', redirect: 'error' })
    }
    for (const [index, row] of rows.entries()) {
      let caseTurn = 0
      position = { case: row.id, turn: 1, phase: 'control' }
      const { sendMessageToAPI } = await import(`../src/services/chatEngine.js?area-reports=${row.id}`)
      const send = async (message, state, expectedSource, expectedRequests) => {
        position = { case: row.id, turn: ++caseTurn, phase: 'chat', expectedSource, expectedRequests }
        const saved = structuredClone(state), before = requests
        const result = await sendMessageToAPI(message, state)
        assert.deepEqual(state, saved)
        assert.equal(result.source, expectedSource)
        assert.equal(requests - before, expectedRequests)
        turns++
        return result
      }
      await mode(['unavailable', 'malformed', 'healthy'][index])
      const choice = await send(row.message, { preferred_language: row.language }, index === 2 ? 'flask' : 'fallback', 1)
      assert.equal(choice.newState.area_reports.active, null)
      for (const field of ['severity', 'duration', 'side']) assert.equal(choice.newState[field], undefined)
      if (index === 0) {
        const before = requests
        const warning = await sendMessageToAPI('I cannot breathe', choice.newState)
        assert.equal(requests, before)
        assert.equal(warning.isEmergency, true)
        assert.equal(warning.newState.area_reports, undefined)
        warningChecks++
      }
      const own = row.reports[row.selected], other = row.reports[1 - row.selected]
      const first = await send(row.first, choice.newState, index === 2 ? 'flask' : 'fallback', index === 2 ? 1 : 0)
      check(first, own, other, row.language)
      assert.equal(first.newState.area_reports.active, own.part)
      await mode(index === 2 ? 'unavailable' : 'healthy')
      now += 31001
      const second = await send(row.next, first.newState, index === 2 ? 'fallback' : 'flask', 1)
      check(second, other, own, row.language)
      assert.equal(second.newState.area_reports, undefined)
      if (index === 2) {
        await mode('healthy')
        now += 31001
        const recovered = await send('what can I do?', second.newState, 'flask', 1)
        check(recovered, other, own, row.language)
        assert.equal(recovered.newState.area_reports, undefined)
      }
    }
    position = { phase: 'final' }
    const final = await status()
    assert.equal(final.chat_requests, requests)
    assert.equal(requests, 8)
    assert.equal(final.backend_responses, 5)
    assert.equal(final.injected_failures, 3)
    assert.equal(turns, 10)
    return { cohort, conversations: 3, passedConversations: 3, turns, passedTurns: turns, requests,
      backendResponses: final.backend_responses, injectedFailures: final.injected_failures, warningChecks,
      cooldownBypasses: 2, clinicalValidation: false, failures: [],
      caseSetSha256: createHash('sha256').update(readFileSync(new URL('../backend/data/chat_area_reports_challenge.json', import.meta.url))).digest('hex') }
  } catch (error) {
    error.integrationDiagnostic = { suite: 'area-reports', cohort, position,
      error: safeError(error), checks: error.integrationChecks || ['runner_assertion'] }
    primaryError = error
    throw error
  } finally {
    globalThis.fetch = request
    Date.now = originalNow
    if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor)
    else delete globalThis.navigator
    try { await mode('healthy') } catch (error) {
      if (primaryError) primaryError.integrationDiagnostic.cleanupError = safeError(error)
      else {
        error.integrationDiagnostic = { suite: 'area-reports', cohort, position, phase: 'cleanup', error: safeError(error) }
        throw error
      }
    }
  }
}
