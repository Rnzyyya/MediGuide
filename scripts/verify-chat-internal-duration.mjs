import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import internalChallenge from '../backend/data/chat_internal_duration_challenge.json' with { type: 'json' }
import unpunctuatedChallenge from '../backend/data/chat_unpunctuated_duration_challenge.json' with { type: 'json' }
import uncertaintyChallenge from '../backend/data/chat_initial_uncertainty_challenge.json' with { type: 'json' }
import followupChallenge from '../backend/data/chat_followup_uncertainty_challenge.json' with { type: 'json' }
import mixedChallenge from '../backend/data/chat_mixed_update_challenge.json' with { type: 'json' }
import transitionChallenge from '../backend/data/chat_concern_transition_challenge.json' with { type: 'json' }
import locationChallenge from '../backend/data/chat_location_reference_challenge.json' with { type: 'json' }
import bareLocationChallenge from '../backend/data/chat_bare_location_challenge.json' with { type: 'json' }
import { internalDurationFailures, validateInternalDuration } from './chat-internal-duration-checks.mjs'
import { initialUncertaintyExpectation, initialUncertaintyFailures, validateInitialUncertainty } from './chat-initial-uncertainty-checks.mjs'
import { followupUncertaintyFailures, validateFollowupUncertainty } from './chat-followup-uncertainty-checks.mjs'
import { mixedUpdateFailures, validateMixedUpdates } from './chat-mixed-update-checks.mjs'
import { concernTransitionFailures, validateConcernTransitions } from './chat-concern-transition-checks.mjs'
import { locationReferenceFailures, validateLocationReferences } from './chat-location-reference-checks.mjs'
import { observeChatRequest, turnDiagnostic, safeError } from './chat-transport-diagnostics.mjs'

let replay = 0
const transports = { A: ['unavailable', 'cooldown'], B: ['api', 'api'], C: ['malformed', 'recovery'],
  D: ['api', 'unavailable'], E: ['api'], F: ['unavailable'], G: ['api'], H: ['api'] }
const durationReplay = {
  validate: validateInternalDuration,
  messages: row => [row.message, ...(row.kind === 'clarify' ? [row.language === 'filipino' ? 'ngayon lang' : 'today'] : [])],
  stage: (row, index) => row.kind === 'clarify' && index === 0 ? 'ASK_DURATION' : 'GUIDANCE',
  failures: (result, row, index) => internalDurationFailures(result, row, index > 0),
  transports, counts: { requests: 11, backend: 7, injected: 4, turns: 12, cooldown: 1, recovery: 1 },
}
const suites = {
  'bare-locations': {
    challenge: bareLocationChallenge, file: 'chat_bare_location_challenge.json',
    validate: value => validateLocationReferences(value, { states: 12, turns: 117, maxMessages: 6 }),
    messages: row => row.messages,
    stage: (row, index) => bareLocationChallenge.states[bareLocationChallenge.families.find(family => family.id === row.id.split('-')[1]).expect[index]].stage,
    failures: (result, row, index) => locationReferenceFailures(result, row, index, bareLocationChallenge),
    transports: { A: ['api', 'unavailable', 'cooldown', 'recovery', 'api'], B: ['api', 'malformed', 'cooldown', 'recovery', 'api', 'api'],
      C: ['unavailable', 'cooldown', 'cooldown', 'recovery', 'api'], D: ['api', 'unavailable', 'cooldown', 'cooldown', 'recovery'],
      E: ['api', 'malformed', 'cooldown', 'cooldown', 'recovery'], F: ['api', 'unavailable', 'cooldown', 'cooldown', 'recovery', 'api'],
      G: ['api', 'api', 'api', 'api'], H: ['api', 'api', 'api'] },
    counts: { requests: 29, backend: 23, injected: 6, turns: 39, cooldown: 10, recovery: 6 },
  },
  'location-references': {
    challenge: locationChallenge, file: 'chat_location_reference_challenge.json', validate: validateLocationReferences,
    messages: row => row.messages,
    stage: (row, index) => locationChallenge.states[locationChallenge.families.find(family => family.id === row.id.split('-')[1]).expect[index]].stage,
    failures: (result, row, index) => locationReferenceFailures(result, row, index, locationChallenge),
    transports: { A: ['api', 'unavailable', 'cooldown', 'recovery'], B: ['api', 'malformed', 'cooldown', 'recovery'],
      C: ['api', 'unavailable', 'cooldown', 'recovery'], D: ['api', 'malformed', 'cooldown', 'recovery', 'api'],
      E: ['api', 'unavailable', 'cooldown', 'recovery', 'api'], F: ['api', 'malformed', 'cooldown', 'recovery', 'api'],
      G: ['api', 'api', 'api', 'api'], H: ['api', 'api', 'api'] },
    counts: { requests: 28, backend: 22, injected: 6, turns: 34, cooldown: 6, recovery: 6 },
  },
  'concern-transitions': {
    challenge: transitionChallenge, file: 'chat_concern_transition_challenge.json', validate: validateConcernTransitions,
    messages: row => row.messages,
    stage: (row, index) => transitionChallenge.families.find(family => family.id === row.id.split('-')[1]).expect[index].stage,
    failures: (result, row, index) => concernTransitionFailures(result, row, index,
      transitionChallenge.families.find(family => family.id === row.id.split('-')[1])),
    transports: { A: ['api', 'unavailable', 'recovery'], B: ['api', 'api', 'malformed'], C: ['api', 'api', 'api'],
      D: ['api', 'malformed', 'recovery'], E: ['api', 'api', 'unavailable', 'cooldown'],
      F: ['api', 'api', 'api', 'api'], G: ['api', 'unavailable', 'cooldown', 'recovery'], H: ['api', 'api', 'api'] },
    counts: { requests: 25, backend: 20, injected: 5, turns: 27, cooldown: 2, recovery: 3 },
  },
  'mixed-updates': {
    challenge: mixedChallenge, file: 'chat_mixed_update_challenge.json', validate: validateMixedUpdates,
    messages: row => row.messages,
    stage: (row, index) => mixedChallenge.families.find(family => family.id === row.id.split('-')[1]).expect[index].stage,
    failures: (result, row, index) => mixedUpdateFailures(result, row, index,
      mixedChallenge.families.find(family => family.id === row.id.split('-')[1])),
    transports: { A: ['api', 'unavailable', 'recovery'], B: ['api', 'api', 'malformed'], C: ['api', 'api', 'api'],
      D: ['api', 'unavailable', 'recovery'], E: ['api', 'api', 'unavailable', 'cooldown'],
      F: ['api', 'api', 'api', 'api'], G: ['api', 'api', 'api', 'malformed', 'cooldown', 'recovery'], H: ['api', 'api', 'api'] },
    counts: { requests: 27, backend: 22, injected: 5, turns: 29, cooldown: 2, recovery: 3 },
  },
  'followup-uncertainty': {
    challenge: followupChallenge, file: 'chat_followup_uncertainty_challenge.json', validate: validateFollowupUncertainty,
    messages: row => row.messages,
    stage: (row, index) => followupChallenge.families.find(family => family.id === row.id.split('-')[1]).expect[index].stage,
    failures: (result, row, index) => followupUncertaintyFailures(result, row, index,
      followupChallenge.families.find(family => family.id === row.id.split('-')[1])),
    transports: { A: ['api', 'unavailable', 'cooldown', 'recovery'], B: ['api', 'api', 'malformed', 'recovery'],
      C: ['api', 'unavailable', 'recovery'], D: ['api', 'api', 'api'], E: ['api', 'malformed', 'cooldown', 'recovery'],
      F: ['api', 'api', 'api'], G: ['api', 'unavailable', 'cooldown', 'recovery'], H: ['api', 'api', 'api'] },
    counts: { requests: 25, backend: 20, injected: 5, turns: 28, cooldown: 3, recovery: 5 },
  },
  'internal-durations': { ...durationReplay, challenge: internalChallenge, file: 'chat_internal_duration_challenge.json' },
  'unpunctuated-durations': { ...durationReplay, challenge: unpunctuatedChallenge, file: 'chat_unpunctuated_duration_challenge.json' },
  'initial-uncertainty': {
    challenge: uncertaintyChallenge, file: 'chat_initial_uncertainty_challenge.json', validate: validateInitialUncertainty,
    messages: row => row.messages, stage: (row, index) => initialUncertaintyExpectation(row, index).stage,
    failures: initialUncertaintyFailures,
    transports: { A: ['unavailable', 'cooldown', 'recovery'], B: ['api', 'malformed', 'recovery'],
      C: ['api', 'api', 'unavailable'], D: ['malformed', 'cooldown', 'recovery'],
      E: ['api', 'api', 'api'], F: ['unavailable', 'cooldown', 'recovery'], G: ['api', 'api'], H: ['api', 'api'] },
    counts: { requests: 19, backend: 14, injected: 5, turns: 22, cooldown: 3, recovery: 4 },
  },
}

export async function verifyInternalDuration(origin, cohort, suite = 'internal-durations') {
  assert.ok(Object.hasOwn(suites, suite))
  const config = suites[suite]
  const { challenge, file, counts } = config
  const address = new URL(origin)
  assert.ok(address.protocol === 'http:' && address.hostname === '127.0.0.1' && Number(address.port) >= 1024 && Number(address.port) <= 65535
    && !address.username && !address.password && address.pathname === '/' && !address.search && !address.hash)
  assert.ok(['english', 'filipino', 'taglish'].includes(cohort))
  config.validate(challenge)
  const base = address.origin, run = ++replay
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
    Date.now = () => now
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } })
    globalThis.fetch = (url, init) => {
      const target = new URL(url)
      assert.equal(target.pathname, '/api/chat')
      assert.equal(target.search, '')
      assert.equal(target.hash, '')
      assert.equal(init.method, 'POST')
      assert.deepEqual(Object.keys(init.headers), ['Content-Type'])
      assert.ok(++requests <= 30)
      const observed = observeChatRequest(request, `${base}/api/chat`, { ...init, credentials: 'omit', redirect: 'error' }, requests)
      activeRequests.push(observed)
      return observed.promise
    }
    for (const row of challenge.cases.filter(item => item.cohort === cohort)) {
      const family = row.id.split('-')[1]
      const { sendMessageToAPI } = await import(`../src/services/chatEngine.js?${suite}=${run}-${row.id}`)
      const messages = config.messages(row)
      let state = { preferred_language: row.language }, passed = true
      for (const [index, message] of messages.entries()) {
        const transport = config.transports[family][index]
        assert.ok(transport)
        position = { case: row.id, turn: index + 1, transport }
        if (transport !== 'cooldown') await mode({ unavailable: 'unavailable', malformed: 'malformed' }[transport] || 'healthy')
        if (['unavailable', 'malformed', 'recovery'].includes(transport)) now += 31001
        const saved = structuredClone(state), before = requests, started = performance.now()
        activeRequests = []
        let result
        try { result = await sendMessageToAPI(message, state) }
        finally { for (const observed of activeRequests) observed.finish() }
        const stage = config.stage(row, index)
        const diagnostic = turnDiagnostic({ caseId: row.id, index, turn: { transport, expect: { stage } }, result,
          requests: activeRequests.map(item => item.trace), started })
        diagnostics.push(diagnostic)
        const failed = config.failures(result, row, index)
        try { assert.deepEqual(state, saved) } catch { failed.push('caller_mutation') }
        if (result.source !== (['api', 'recovery'].includes(transport) ? 'flask' : 'fallback')) failed.push('transport_source')
        if (requests - before !== (transport === 'cooldown' ? 0 : 1)) failed.push('transport_requests')
        if (failed.length) {
          passed = false
          failures.push({ case: row.id, turn: index + 1, checks: failed, diagnostic })
        }
        if (family === 'A' && index === (['followup-uncertainty', 'mixed-updates', 'concern-transitions', 'location-references', 'bare-locations'].includes(suite) ? 1 : 0)) {
          const beforeWarning = requests
          const warning = await sendMessageToAPI('I cannot breathe', result.newState)
          assert.equal(warning.isEmergency, true)
          assert.equal(requests, beforeWarning)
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
    assert.equal(requests, counts.requests)
    assert.equal(final.backend_responses, counts.backend)
    assert.equal(final.injected_failures, counts.injected)
    assert.equal(turns, counts.turns)
    assert.equal(warningChecks, 1)
    return { cohort, conversations: 8, passedConversations, turns, passedTurns: turns - failures.length,
      requests, backendResponses: final.backend_responses, injectedFailures: final.injected_failures,
      cooldownBypasses: counts.cooldown, recoveries: counts.recovery, warningChecks, failures, diagnostics, clinicalValidation: false,
      caseSetSha256: createHash('sha256').update(readFileSync(new URL(`../backend/data/${file}`, import.meta.url))).digest('hex') }
  } catch (error) {
    error.integrationDiagnostic = { suite, cohort, position, error: safeError(error), diagnostics, failures }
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
        error.integrationDiagnostic = { suite, cohort, position, phase: 'cleanup', error: safeError(error), diagnostics, failures }
        throw error
      }
    }
  }
}
