// Loopback-only UI fixture. Writes require an opt-in synthetic memory workflow.
import http from 'node:http'
import { pathToFileURL } from 'node:url'
import { bookingWorkflow } from './booking-workflow-fixture.mjs'

export function createBookingFixture({ failure = '', delayMs = 35000, requireKey = false, workflow = false, retryFault = '', dailyBooked = null } = {}) {
  if (dailyBooked !== null && (!Number.isInteger(dailyBooked) || dailyBooked < 0 || dailyBooked > 30)) {
    throw new Error('Synthetic daily count must be 0..30')
  }
  if (!['', 'slot', 'timeout', 'incomplete', 'server', 'rate-limit'].includes(failure)) {
    throw new Error('Unknown booking fixture failure')
  }
  if (!['', 'saved', 'unsaved', 'incomplete', 'busy', 'rate-limit', 'expired', 'gone', 'conflict'].includes(retryFault) || (retryFault && !workflow)) {
    throw new Error('Unknown retry fault or missing opt-in workflow')
  }
  let slotUnavailable = false
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date())
  if (workflow && (failure || requireKey)) throw new Error('Workflow cannot be combined with fault/keyed modes')
  const metrics = {}
  const runWorkflow = workflow ? bookingWorkflow(today, { retryFault, metrics }) : null
  const server = http.createServer((request, response) => {
    const origin = request.headers.origin
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    if (origin && !/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin)) {
      return response.writeHead(403).end('{"error":"Local origins only"}')
    }
    response.setHeader('Access-Control-Allow-Origin', origin || 'http://127.0.0.1:5176')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key, X-Appointment-Access-Code')
    response.setHeader('Access-Control-Allow-Methods', workflow ? 'GET, POST, PATCH, OPTIONS' : failure ? 'GET, POST, OPTIONS' : 'GET, OPTIONS')
    if (request.method === 'OPTIONS') return response.writeHead(204).end()
    const path = new URL(request.url, 'http://127.0.0.1').pathname
    if (runWorkflow?.(request, response, path)) return
    if (failure && request.method === 'POST' && path === '/api/appointments') {
      request.resume()
      if (requireKey && !/^v1\.[1-9]\d{9}\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(request.headers['idempotency-key'] || '')) {
        return response.writeHead(400).end('{"code":"booking_key_invalid","error":"Synthetic fixture requires a valid request key"}')
      }
      if (failure === 'slot') {
        slotUnavailable = true
        return response.writeHead(409).end('{"code":"slot_unavailable","error":"Synthetic slot conflict"}')
      }
      if (failure === 'incomplete') return response.end('{}')
      if (failure === 'rate-limit') return response.writeHead(429).end('{"error":"Synthetic rate limit"}')
      if (failure === 'timeout') {
        const timer = setTimeout(() => response.writeHead(503).end('{"error":"Synthetic delayed failure"}'), delayMs)
        response.on('close', () => clearTimeout(timer))
        return
      }
      return response.writeHead(503).end('{"error":"Synthetic server failure"}')
    }
    if (request.method !== 'GET') {
      return response.writeHead(405).end('{"error":"Read-only fixture: requests cannot be saved"}')
    }
    if (path === '/api/health') return response.end('{"status":"local-booking-fixture"}')
    if (path === '/api/appointments') {
      if (request.headers['x-appointment-access-code'] !== 'FIXTUREONLY') {
        return response.writeHead(403).end('{"error":"Synthetic lookup code required"}')
      }
      return response.end(JSON.stringify({ appointments: [{
        id: 'fixture-appointment', schedule_id: 'fixture-shift', doctor_id: 'fixture-doctor',
        patient_name: 'Synthetic UI Patient', doctor_name: 'Synthetic UI Doctor',
        preferred_date: today, preferred_time: '09:30:00', status: 'pending',
        concern: 'Synthetic UI check', contact_number: '09170000001',
      }] }))
    }
    if (path === '/api/clinic-messages') return response.end('{"messages":[]}')
    if (path === '/api/appointment-documents') return response.end('{"documents":[]}')
    if (path === '/api/doctors') return response.end(JSON.stringify({ doctors: [{
      id: 'fixture-doctor', name: 'Synthetic UI Doctor', specialty: 'Orthopedic Specialist',
      daily_patient_limit: 30,
    }] }))
    if (path === '/api/schedules') return response.end(JSON.stringify({ schedules: [{
      id: 'fixture-shift', doctor_id: 'fixture-doctor', schedule_date: today,
      start_time: '09:00:00', end_time: '23:59:00', is_available: !slotUnavailable, booked_times: ['09:30:00'],
      ...(dailyBooked === null ? {} : { daily_patient_limit: 30, daily_booked_count: dailyBooked }),
    }] }))
    response.writeHead(404).end('{"error":"Fixture endpoint not found"}')
  })
  server.bookingMetrics = metrics
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const retryFault = process.argv[2]?.startsWith('retry-') ? process.argv[2].slice(6) : ''
  const workflow = process.argv[2] === 'workflow' || Boolean(retryFault)
  const failure = workflow ? '' : process.argv[2] || ''
  const requireKey = process.argv[3] === 'keyed'
  createBookingFixture({ failure, requireKey, workflow, retryFault }).listen(5000, '127.0.0.1', () => {
    console.log(`Booking fixture (${workflow ? 'synthetic memory-only workflow' : failure || 'read-only'}${requireKey ? ', keyed' : ''}): http://127.0.0.1:5000 (Ctrl+C to stop)`)
  })
}
