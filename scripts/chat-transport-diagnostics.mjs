// Synthetic-runner observations only; never log request bodies, replies or URLs.
const errorNames = ['AbortError', 'TimeoutError', 'TypeError', 'SyntaxError', 'Error', 'AssertionError']
const networkCodes = ['EACCES', 'ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT']
const stages = ['ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE']
const elapsed = start => Math.round(Math.max(0, performance.now() - start) * 1000) / 1000

export function safeError(error) {
  return { name: errorNames.includes(error?.name) ? error.name : 'OtherError',
    code: networkCodes.includes(error?.cause?.code) ? error.cause.code : null }
}

export function observeChatRequest(request, url, init, ordinal) {
  const start = performance.now()
  const trace = { ordinal, serverRequest: null, status: null, phase: 'request',
    headersMs: null, bodyMs: null, elapsedMs: null, aborted: init.signal?.aborted === true,
    abortMs: null, payload: 'not_read', error: null }
  const aborted = () => { trace.aborted = true; trace.abortMs = elapsed(start) }
  init.signal?.addEventListener('abort', aborted, { once: true })
  const promise = (async () => {
    try {
      const response = await request(url, init)
      trace.status = response.status
      trace.headersMs = elapsed(start)
      trace.phase = 'headers'
      const id = response.headers?.get('X-Synthetic-Chat-Request')
      if (/^[1-9][0-9]?$/.test(id) && Number(id) <= 30) trace.serverRequest = Number(id)
      // Preserve native Response methods/getters while observing body consumption.
      return new Proxy(response, { get(target, key) {
        if (key === 'json') return async () => {
          try {
            const data = await target.json()
            trace.bodyMs = elapsed(start)
            trace.phase = 'body'
            trace.payload = data && typeof data.reply === 'string' && data.reply.trim()
              && data.state && typeof data.state === 'object' && !Array.isArray(data.state)
              && data.state.schema_version === 1 && stages.includes(data.state.stage)
              && ['english', 'filipino'].includes(data.state.language) && typeof data.is_emergency === 'boolean'
              && (data.is_urgent === undefined || typeof data.is_urgent === 'boolean')
              && (data.chips === undefined || (Array.isArray(data.chips) && data.chips.every(chip => typeof chip === 'string')))
              && (data.navigate_to == null || ['/appointments', '/map'].includes(data.navigate_to))
              ? 'envelope' : 'invalid_envelope'
            return data
          } catch (error) {
            trace.bodyMs = elapsed(start)
            trace.phase = 'body_error'
            trace.error = safeError(error)
            throw error
          }
        }
        const value = Reflect.get(target, key, target)
        return typeof value === 'function' ? value.bind(target) : value
      } })
    } catch (error) {
      trace.phase = 'request_error'
      trace.error = safeError(error)
      throw error
    }
  })()
  return { trace, promise, finish() {
    init.signal?.removeEventListener('abort', aborted)
    trace.elapsedMs = elapsed(start)
  } }
}

export function turnDiagnostic({ caseId, index, turn, result, requests, started }) {
  const api = ['api', 'recovery'].includes(turn.transport)
  const actualSource = ['flask', 'fallback'].includes(result?.source) ? result.source : 'unknown'
  let reason = 'none'
  if (requests.some(trace => trace.aborted)) reason = 'aborted_request'
  else if (requests.some(trace => trace.error?.name === 'SyntaxError')) reason = 'invalid_json'
  else if (requests.some(trace => trace.phase === 'request_error')) reason = 'request_error'
  else if (requests.some(trace => trace.phase === 'body_error')) reason = 'body_error'
  else if (requests.some(trace => trace.status >= 400)) reason = 'http_error'
  else if (requests.some(trace => trace.payload === 'invalid_envelope')) reason = 'invalid_envelope'
  else if (api && !requests.length) reason = 'no_request'
  else if (api && actualSource !== 'flask') reason = 'fallback_after_response'
  return { case: caseId, turn: index + 1, transport: turn.transport,
    expectedSource: api ? 'flask' : 'fallback', actualSource,
    expectedRequests: ['cooldown', 'warning'].includes(turn.transport) ? 0 : 1,
    actualRequests: requests.length, elapsedMs: elapsed(started), reason,
    expectedStage: stages.includes(turn.expect.stage) ? turn.expect.stage : null,
    actualStage: stages.includes(result?.newState?.stage) ? result.newState.stage : null,
    requests: requests.map(trace => ({ ...trace })) }
}
