import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import general from '../backend/data/chat_integration_challenge.json' with { type: 'json' }
import boundaries from '../backend/data/chat_boundary_integration.json' with { type: 'json' }
import ambiguity from '../backend/data/chat_ambiguous_reference_integration.json' with { type: 'json' }
import { validateIntegrationChallenge, integrationFailures } from './chat-integration-checks.mjs'

const suites = {
  general: { challenge: general, file: 'chat_integration_challenge.json' },
  boundaries: { challenge: boundaries, file: 'chat_boundary_integration.json' },
  ambiguity: { challenge: ambiguity, file: 'chat_ambiguous_reference_integration.json' },
}

export function fixtureOrigin(value) {
  const url = new URL(value)
  assert.ok(url.protocol === 'http:' && url.hostname === '127.0.0.1' && Number(url.port) >= 1024 && Number(url.port) <= 65535
    && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash, 'Explicit loopback-only fixture origin required')
  return url.origin
}

export async function verifyChatIntegration(origin, cohort, suite = 'general') {
  const base = fixtureOrigin(origin)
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
      return request(`${base}/api/chat`, { ...init, credentials: 'omit', redirect: 'error' })
    }
    for (const row of challenge.cases.filter(item => item.cohort === cohort)) {
      const engine = await import(`../src/services/chatEngine.js?integration=${row.id}`)
      let state = { preferred_language: row.language }
      let passed = true
      for (const [index, turn] of row.turns.entries()) {
        if (turn.transport !== 'cooldown') {
          await mode({ unavailable: 'unavailable', malformed: 'malformed' }[turn.transport] || 'healthy')
        }
        if (['unavailable', 'malformed', 'recovery', 'warning'].includes(turn.transport)) now += 31001
        const before = requests
        const saved = structuredClone(state)
        const result = await engine.sendMessageToAPI(turn.message, state)
        assert.deepEqual(state, saved, 'Caller state must not mutate')
        const failed = integrationFailures(result, turn.expect, saved)
        const api = ['api', 'recovery'].includes(turn.transport)
        if (result.source !== (api ? 'flask' : 'fallback')) failed.push('transport_source')
        const expectedRequests = ['cooldown', 'warning'].includes(turn.transport) ? 0 : 1
        if (requests - before !== expectedRequests) failed.push('transport_requests')
        if (failed.length) {
          passed = false
          failures.push({ case: row.id, turn: index + 1, checks: failed })
        }
        state = result.newState
        turns++
      }
      passedConversations += Number(passed)
    }
    const final = await status()
    assert.equal(final.chat_requests, requests, 'All chat HTTP must reach this local fixture only')
    return {
      cohort, conversations: 3, passedConversations, turns, passedTurns: turns - failures.length,
      requests, backendResponses: final.backend_responses, injectedFailures: final.injected_failures, failures,
      caseSetSha256: createHash('sha256').update(readFileSync(new URL(`../backend/data/${file}`, import.meta.url))).digest('hex'),
      clinicalValidation: false,
    }
  } finally {
    globalThis.fetch = request
    Date.now = originalNow
    if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor)
    else delete globalThis.navigator
    await mode('healthy')
  }
}

export async function main(args = process.argv.slice(2)) {
  if (args.length !== 2 && args.length !== 3) {
    console.error('Usage: node scripts/verify-chat-integration.mjs <fresh-loopback-fixture-origin> <english|filipino|taglish> [general|boundaries|ambiguity]')
    return 1
  }
  try {
    const result = await verifyChatIntegration(args[0], args[1], args[2])
    console.log(JSON.stringify(result))
    return result.failures.length ? 1 : 0
  } catch (error) {
    console.error(`Synthetic integration check failed: ${error.message}`)
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main()
