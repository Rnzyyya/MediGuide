import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import challenge from '../backend/data/chat_partial_reports_challenge.json' with { type: 'json' }
import { partialReportFailures, validatePartialReports } from './chat-partial-report-checks.mjs'
import { observeChatRequest, turnDiagnostic, safeError } from './chat-transport-diagnostics.mjs'

let replay = 0

export async function verifyPartialReports(origin, cohort) {
  const url = new URL(origin)
  assert.ok(url.protocol === 'http:' && url.hostname === '127.0.0.1' && Number(url.port) >= 1024 && Number(url.port) <= 65535
    && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash, 'Fresh loopback fixture required')
  assert.ok(['english', 'filipino', 'taglish'].includes(cohort))
  validatePartialReports(challenge)
  const run = ++replay
  const base = url.origin
  const request = globalThis.fetch, originalNow = Date.now
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  let now = originalNow(), requests = 0, turns = 0, passedConversations = 0, warningChecks = 0
  let activeRequests = [], position = null, primaryError = null
  const failures = [], diagnostics = []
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
    // Only cooldown time advances; real request deadlines retain their production values.
    Date.now = () => now
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } })
    globalThis.fetch = (target, init) => {
      const address = new URL(target)
      assert.equal(address.pathname, '/api/chat')
      assert.equal(address.search, '')
      assert.equal(address.hash, '')
      assert.equal(init.method, 'POST')
      assert.deepEqual(Object.keys(init.headers), ['Content-Type'])
      assert.ok(++requests <= 30)
      const observed = observeChatRequest(request, `${base}/api/chat`, { ...init, credentials: 'omit', redirect: 'error' }, requests)
      activeRequests.push(observed)
      return observed.promise
    }
    for (const row of challenge.cases.filter(item => item.cohort === cohort)) {
      const family = challenge.families.find(item => item.id === row.family)
      const { sendMessageToAPI } = await import(`../src/services/chatEngine.js?partial-reports=${run}-${row.id}`)
      let state = { preferred_language: row.language }, passed = true
      for (const [index, message] of row.turns.entries()) {
        const transport = family.transports[index], expected = family.expect[index]
        position = { case: row.id, turn: index + 1, transport }
        if (transport !== 'cooldown') await mode({ unavailable: 'unavailable', malformed: 'malformed' }[transport] || 'healthy')
        if (['unavailable', 'malformed', 'recovery'].includes(transport)) now += 31001
        const before = requests, saved = structuredClone(state), started = performance.now()
        activeRequests = []
        let result
        try { result = await sendMessageToAPI(message, state) }
        finally { for (const observed of activeRequests) observed.finish() }
        const diagnostic = turnDiagnostic({ caseId: row.id, index, turn: { transport, expect: expected }, result,
          requests: activeRequests.map(item => item.trace), started })
        diagnostics.push(diagnostic)
        const failed = partialReportFailures(result, expected, row, family, index)
        try { assert.deepEqual(state, saved) } catch { failed.push('caller_mutation') }
        if (result.source !== (['api', 'recovery'].includes(transport) ? 'flask' : 'fallback')) failed.push('transport_source')
        if (requests - before !== (transport === 'cooldown' ? 0 : 1)) failed.push('transport_requests')
        if (failed.length) {
          passed = false
          failures.push({ case: row.id, turn: index + 1, checks: failed, diagnostic })
        }
        if (row.family === 'A' && index === 0) {
          const warningBefore = requests
          const warning = await sendMessageToAPI('I cannot breathe', result.newState)
          assert.equal(warning.isEmergency, true)
          assert.equal(warning.newState.area_reports, undefined)
          assert.equal(requests, warningBefore)
          warningChecks++
        }
        state = result.newState
        turns++
      }
      passedConversations += Number(passed)
    }
    position = { phase: 'final' }
    const final = await status()
    assert.equal(final.chat_requests, requests)
    assert.equal(requests, 24)
    assert.equal(final.backend_responses, 20)
    assert.equal(final.injected_failures, 4)
    assert.equal(turns, 30)
    assert.equal(warningChecks, 1)
    return { cohort, conversations: 6, passedConversations, turns, passedTurns: turns - failures.length,
      requests, backendResponses: final.backend_responses, injectedFailures: final.injected_failures,
      cooldownBypasses: 6, recoveries: 3, warningChecks, failures, diagnostics, clinicalValidation: false,
      caseSetSha256: createHash('sha256').update(readFileSync(new URL('../backend/data/chat_partial_reports_challenge.json', import.meta.url))).digest('hex') }
  } catch (error) {
    error.integrationDiagnostic = { suite: 'partial-reports', cohort, position, error: safeError(error), diagnostics, failures }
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
        error.integrationDiagnostic = { suite: 'partial-reports', cohort, position, phase: 'cleanup', error: safeError(error), diagnostics, failures }
        throw error
      }
    }
  }
}
