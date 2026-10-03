// Local-only delayed transport for keyboard checks; no database or hosted NLP.
import http from 'node:http'
import { fallbackOrthopedicReply } from '../src/services/chatEngine.js'

const server = http.createServer(async (request, response) => {
  const origin = request.headers.origin
  if (origin && !/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin)) {
    response.writeHead(403).end()
    return
  }
  response.setHeader('Access-Control-Allow-Origin', origin || 'http://127.0.0.1:5176')
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  response.setHeader('Content-Type', 'application/json')
  if (request.method === 'OPTIONS') return response.writeHead(204).end()
  if (request.url === '/api/health') return response.end('{"status":"local-test-fixture"}')
  if (request.method !== 'POST' || request.url !== '/api/chat') return response.writeHead(404).end()
  try {
    let body = ''
    for await (const chunk of request) {
      body += chunk
      if (body.length > 10000) return response.writeHead(413).end()
    }
    const { message, state } = JSON.parse(body)
    if (typeof message !== 'string') return response.writeHead(400).end()
    const result = fallbackOrthopedicReply(message, state)
    setTimeout(() => response.end(JSON.stringify({
      reply: result.botReply,
      state: result.newState,
      chips: result.showChips,
      navigate_to: result.navigateTo,
      is_emergency: Boolean(result.isEmergency),
    })), 3000)
  } catch {
    response.writeHead(400).end()
  }
})

server.listen(5000, '127.0.0.1', () => {
  console.log('Local delayed chat fixture: http://127.0.0.1:5000 (Ctrl+C to stop)')
})
