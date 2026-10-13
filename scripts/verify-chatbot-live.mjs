import { pathToFileURL } from 'node:url'
import trends from '../backend/data/chat_trend_challenge_v1.json' with { type: 'json' }
import qualified from '../backend/data/chat_qualified_resolution_challenge_v1.json' with { type: 'json' }
import resolutions from '../backend/data/chat_resolution_challenge_v1.json' with { type: 'json' }

function pick(payload, language, scenario) {
  const result = payload.cohorts.find((cohort) => cohort.input_language === language)?.cases.find((item) => item.scenario === scenario)
  if (!result) throw new Error('Missing fixed smoke case.')
  return result
}

const CASES = [
  pick(trends, 'english', 'improving'),
  pick(trends, 'filipino', 'worsening'),
  pick(trends, 'taglish', 'retained_warning'),
  pick(qualified, 'filipino', 'implicit_body'),
  pick(resolutions, 'english', 'routine_resolution'),
  pick(trends, 'english', 'scope'),
]
const TURN_LIMIT = 15

function originOnly(value) {
  const url = new URL(value)
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
      url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('Provide an HTTPS origin only; HTTP is allowed only for loopback fixtures.')
  }
  return url.origin
}

function check(condition, name) {
  if (!condition) throw new Error(`${name} failed.`)
}

function verifyTurn(data, expected) {
  check(data && typeof data.reply === 'string' && typeof data.is_emergency === 'boolean' &&
    data.state && typeof data.state === 'object' && !Array.isArray(data.state), 'Chat response shape')
  for (const field of ['stage', 'side', 'severity', 'duration', 'language']) {
    if (Object.hasOwn(expected, field)) check((data.state[field] ?? null) === expected[field], `Expected ${field}`)
  }
  check(data.is_emergency === expected.emergency, 'Expected emergency status')
  if (Object.hasOwn(expected, 'body')) {
    const parts = Object.hasOwn(data.state, 'affected_body_parts') ? data.state.affected_body_parts : []
    check(Array.isArray(parts) && parts.every((part) => typeof part === 'string'), 'Body response shape')
    const wanted = expected.body === null ? [] : Array.isArray(expected.body) ? expected.body : [expected.body]
    check(JSON.stringify([...parts].sort()) === JSON.stringify([...wanted].sort()), 'Expected body')
  }
  for (const fragment of expected.reply_contains || []) {
    check(data.reply.toLowerCase().includes(fragment.toLowerCase()), 'Expected reply fragment')
  }
}

export async function verifyChatbotLive({ apiUrl, frontendUrl, allowSynthetic = false, request = fetch, timeoutMs = 60000 }) {
  check(allowSynthetic === true, 'Explicit synthetic-only opt-in')
  const api = originOnly(apiUrl)
  const frontend = originOnly(frontendUrl)
  check(Number.isInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 120000, 'Bounded timeout')
  const total = CASES.reduce((count, item) => count + item.turns.length, 0)
  check(total <= TURN_LIMIT, 'Fixed synthetic turn cap')
  let remainingBudget = null
  let turns = 0
  async function send(path, body) {
    let response
    try {
      response = await request(`${api}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { Origin: frontend, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
        credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(timeoutMs),
      })
    } catch {
      throw new Error('Synthetic chat request failed; stopped without retry.')
    }
    if (response.status !== 200) {
      await response.body?.cancel()
      throw new Error(`Synthetic verification stopped on HTTP ${response.status}; no retry.`)
    }
    check(response.headers.get('access-control-allow-origin') === frontend, 'Exact frontend CORS origin')
    if (body) {
      const raw = response.headers.get('x-ratelimit-remaining')
      if (raw !== null) {
        check(/^\d+$/.test(raw), 'Rate-limit budget header')
        remainingBudget = Number(raw)
        check(Number.isSafeInteger(remainingBudget), 'Rate-limit budget header')
      }
    }
    try { return await response.json() } catch { throw new Error('Malformed verification JSON; stopped without retry.') }
  }
  const health = await send('/api/health')
  check(health.status === 'ok' && health.nlp_trained === true, 'Deployed trained API health')
  const cases = []
  for (const item of CASES) {
    let state = null
    for (const expected of item.turns) {
      check(remainingBudget === null || remainingBudget >= total - turns + 2, 'Available chat budget with two-request reserve')
      const data = await send('/api/chat', { message: expected.text, state })
      turns++
      verifyTurn(data, expected)
      state = data.state
    }
    cases.push(item.name)
  }
  return {
    scope: 'public-synthetic-chat', cases, turns, clinicalValidation: false,
    exactDeploymentCommitVerified: false, hostedForcedFallbackVerified: false,
  }
}

export async function main(args = process.argv.slice(2)) {
  if (args.length !== 3 || args[2] !== '--synthetic-only') {
    console.error('Usage: node scripts/verify-chatbot-live.mjs <api-origin> <frontend-origin> --synthetic-only')
    return 1
  }
  try {
    const result = await verifyChatbotLive({ apiUrl: args[0], frontendUrl: args[1], allowSynthetic: true })
    for (const name of result.cases) console.log(`[PASS] ${name}`)
    console.log(`${result.cases.length} fixed synthetic conversations / ${result.turns} turns passed. No clinic-record endpoint was called.`)
    console.log('This is hosted behavior evidence, not clinical accuracy, exact commit provenance or forced-fallback verification.')
    return 0
  } catch (error) {
    console.error(`[FAIL] ${error.message}`)
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main()
