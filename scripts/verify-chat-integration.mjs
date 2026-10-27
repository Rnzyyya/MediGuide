import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import general from '../backend/data/chat_integration_challenge.json' with { type: 'json' }
import boundaries from '../backend/data/chat_boundary_integration.json' with { type: 'json' }
import ambiguity from '../backend/data/chat_ambiguous_reference_integration.json' with { type: 'json' }
import scope from '../backend/data/chat_scope_paraphrase_integration.json' with { type: 'json' }
import scores from '../backend/data/chat_score_integration.json' with { type: 'json' }
import durations from '../backend/data/chat_duration_integration.json' with { type: 'json' }
import initialDurations from '../backend/data/chat_initial_duration_integration.json' with { type: 'json' }
import { validateIntegrationChallenge, integrationFailures } from './chat-integration-checks.mjs'
import { observeChatRequest, turnDiagnostic, safeError } from './chat-transport-diagnostics.mjs'

const suites = {
  general: { challenge: general, file: 'chat_integration_challenge.json' },
  boundaries: { challenge: boundaries, file: 'chat_boundary_integration.json' },
  ambiguity: { challenge: ambiguity, file: 'chat_ambiguous_reference_integration.json' },
  scope: { challenge: scope, file: 'chat_scope_paraphrase_integration.json' },
  scores: { challenge: scores, file: 'chat_score_integration.json' },
  durations: { challenge: durations, file: 'chat_duration_integration.json' },
  'initial-durations': { challenge: initialDurations, file: 'chat_initial_duration_integration.json' },
}

export function fixtureOrigin(value) {
  const url = new URL(value)
  assert.ok(url.protocol === 'http:' && url.hostname === '127.0.0.1' && Number(url.port) >= 1024 && Number(url.port) <= 65535
    && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash, 'Explicit loopback-only fixture origin required')
  return url.origin
}

export async function verifyChatIntegration(origin, cohort, suite = 'general', { serverDiagnostics = false } = {}) {
  const base = fixtureOrigin(origin)
  if (suite === 'area-reports') return (await import('./verify-chat-area-reports.mjs')).verifyAreaReports(base, cohort)
  if (suite === 'partial-reports') return (await import('./verify-chat-partial-reports.mjs')).verifyPartialReports(base, cohort)
  if (['internal-durations', 'unpunctuated-durations', 'initial-uncertainty', 'followup-uncertainty', 'mixed-updates', 'concern-transitions', 'location-references', 'bare-locations'].includes(suite)) return (await import('./verify-chat-internal-duration.mjs')).verifyInternalDuration(base, cohort, suite)
  assert.ok(Object.hasOwn(suites, suite), 'One declared synthetic suite required')
  const { challenge, file } = suites[suite]
  assert.ok(['english', 'filipino', 'taglish'].includes(cohort), 'One declared cohort required')
  validateIntegrationChallenge(challenge)
  const request = globalThis.fetch
  const originalNow = Date.now
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  let now = originalNow()
  let requests = 0
  const failures = []
  const diagnostics = []
  let activeRequests = []
  let position = null
  let primaryError = null
  let passedConversations = 0
  let turns = 0
  async function status() {
    const response = await request(`${base}/_fixture/status`, { redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(5000) })
    assert.equal(response.status, 200, 'Synthetic fixture status')
    const value = await response.json()
    assert.deepEqual(Object.keys(value).sort(), ['backend_responses', 'chat_requests', 'injected_failures', 'mode'])
    return value
  }
  async function mode(value) {
    const response = await request(`${base}/_fixture`, { method: 'POST', redirect: 'manual', credentials: 'omit',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ mode: value }), signal: AbortSignal.timeout(5000) })
    assert.equal(response.status, 303, 'Synthetic fixture mode change')
    await response.body?.cancel()
  }
  const initial = await status()
  assert.deepEqual(initial, { mode: 'healthy', chat_requests: 0, backend_responses: 0, injected_failures: 0 }, 'Fresh synthetic fixture required')
  try {
    // Advance only the Node test clock; real HTTP and the production timeout stay intact.
    Date.now = () => now
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } })
    globalThis.fetch = async (url, init) => {
      const target = new URL(url)
      assert.equal(target.pathname, '/api/chat')
      assert.equal(target.search, '')
      assert.equal(target.hash, '')
      assert.equal(init.method, 'POST')
      assert.deepEqual(Object.keys(init.headers), ['Content-Type'])
      requests++
      assert.ok(requests <= 30, 'Synthetic fixture request cap')
      const observed = observeChatRequest(request, `${base}/api/chat`, { ...init, credentials: 'omit', redirect: 'error' }, requests)
      activeRequests.push(observed)
      return observed.promise
    }
    for (const row of challenge.cases.filter(item => item.cohort === cohort)) {
      const engine = await import(`../src/services/chatEngine.js?integration=${row.id}`)
      let state = { preferred_language: row.language }
      let passed = true
      for (const [index, turn] of row.turns.entries()) {
        position = { case: row.id, turn: index + 1, transport: turn.transport }
        if (turn.transport !== 'cooldown') {
          await mode({ unavailable: 'unavailable', malformed: 'malformed' }[turn.transport] || 'healthy')
        }
        if (['unavailable', 'malformed', 'recovery', 'warning'].includes(turn.transport)) now += 31001
        const before = requests
        activeRequests = []
        const started = performance.now()
        const saved = structuredClone(state)
        let result
        try {
          result = await engine.sendMessageToAPI(turn.message, state)
        } finally {
          for (const observed of activeRequests) observed.finish()
        }
        const diagnostic = turnDiagnostic({ caseId: row.id, index, turn, result, requests: activeRequests.map(item => item.trace), started })
        diagnostics.push(diagnostic)
        assert.deepEqual(state, saved, 'Caller state must not mutate')
        const failed = integrationFailures(result, turn.expect, saved)
        const api = ['api', 'recovery'].includes(turn.transport)
        if (result.source !== (api ? 'flask' : 'fallback')) failed.push('transport_source')
        const expectedRequests = ['cooldown', 'warning'].includes(turn.transport) ? 0 : 1
        if (requests - before !== expectedRequests) failed.push('transport_requests')
        if (failed.length) {
          passed = false
          failures.push({ case: row.id, turn: index + 1, checks: failed, diagnostic })
        }
        state = result.newState
        turns++
      }
      passedConversations += Number(passed)
    }
    const final = await status()
    assert.equal(final.chat_requests, requests, 'All chat HTTP must reach this local fixture only')
    let server = null
    if (serverDiagnostics) {
      const response = await request(`${base}/_fixture/diagnostics`, { redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(5000) })
      assert.equal(response.status, 200, 'Synthetic diagnostics status')
      server = await response.json()
      assert.deepEqual(Object.keys(server).sort(), ['requests', 'version'])
      assert.equal(server.version, 1)
      assert.ok(Array.isArray(server.requests) && server.requests.length <= 30)
      for (const event of server.requests) {
        assert.deepEqual(Object.keys(event).sort(), ['elapsed_ms', 'injected_delay_ms', 'mode', 'phase', 'request', 'status'])
        assert.ok(Number.isInteger(event.request) && event.request >= 1 && event.request <= 30)
        assert.ok(['healthy', 'unavailable', 'malformed', 'timeout'].includes(event.mode))
        assert.ok(['processing', 'completed'].includes(event.phase))
        assert.ok(event.status === null || (Number.isInteger(event.status) && event.status >= 100 && event.status <= 599))
        assert.ok(event.elapsed_ms === null || (Number.isFinite(event.elapsed_ms) && event.elapsed_ms >= 0))
        assert.ok(Number.isInteger(event.injected_delay_ms) && event.injected_delay_ms >= 0 && event.injected_delay_ms <= 5000)
      }
    }
    return {
      cohort, conversations: 3, passedConversations, turns, passedTurns: turns - failures.length,
      requests, backendResponses: final.backend_responses, injectedFailures: final.injected_failures, failures, diagnostics,
      caseSetSha256: createHash('sha256').update(readFileSync(new URL(`../backend/data/${file}`, import.meta.url))).digest('hex'),
      clinicalValidation: false,
      ...(serverDiagnostics ? { serverDiagnostics: server } : {}),
    }
  } catch (error) {
    error.integrationDiagnostic = { suite, cohort, position, error: safeError(error), diagnostics }
    primaryError = error
    throw error
  } finally {
    globalThis.fetch = request
    Date.now = originalNow
    if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor)
    else delete globalThis.navigator
    try {
      await mode('healthy')
    } catch (error) {
      if (primaryError) primaryError.integrationDiagnostic.cleanupError = safeError(error)
      else {
        error.integrationDiagnostic = { suite, cohort, position, error: safeError(error), diagnostics, failures, phase: 'cleanup' }
        throw error
      }
    }
  }
}

export async function main(args = process.argv.slice(2)) {
  if (args.length !== 2 && args.length !== 3) {
    console.error('Usage: node scripts/verify-chat-integration.mjs <fresh-loopback-fixture-origin> <english|filipino|taglish> [general|boundaries|ambiguity|scope|scores|durations|initial-durations|area-reports|partial-reports|internal-durations|unpunctuated-durations|initial-uncertainty|followup-uncertainty|mixed-updates|concern-transitions|location-references|bare-locations]')
    return 1
  }
  try {
    const result = await verifyChatIntegration(args[0], args[1], args[2], { serverDiagnostics: true })
    console.log(JSON.stringify(result))
    return result.failures.length ? 1 : 0
  } catch (error) {
    console.error(JSON.stringify({ kind: 'chat-integration-error', error: safeError(error),
      diagnostic: error.integrationDiagnostic || null }))
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main()
