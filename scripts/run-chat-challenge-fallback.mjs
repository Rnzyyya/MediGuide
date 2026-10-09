import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { fallbackOrthopedicReply } from '../src/services/chatEngine.js'

// Offline inference only: no browser, HTTP requests or patient records.
const cases = JSON.parse(readFileSync(0, 'utf8'))
const results = cases.map(({ turns }) => {
  let state = null
  return turns.map(({ text }) => {
    const started = performance.now()
    const result = fallbackOrthopedicReply(text, state)
    state = result.newState
    return { state, reply: result.botReply, is_emergency: Boolean(result.isEmergency), processing_latency_ms: performance.now() - started }
  })
})
process.stdout.write(JSON.stringify(results))
