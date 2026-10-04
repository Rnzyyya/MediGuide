// Loopback-only booking UI fixture. No database, credentials, or write endpoints.
import http from 'node:http'
import { pathToFileURL } from 'node:url'

export function createBookingFixture() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date())
  return http.createServer((request, response) => {
    const origin = request.headers.origin
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    if (origin && !/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin)) {
      return response.writeHead(403).end('{"error":"Local origins only"}')
    }
    response.setHeader('Access-Control-Allow-Origin', origin || 'http://127.0.0.1:5176')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    response.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
    if (request.method === 'OPTIONS') return response.writeHead(204).end()
    if (request.method !== 'GET') {
      return response.writeHead(405).end('{"error":"Read-only fixture: requests cannot be saved"}')
    }
    const path = new URL(request.url, 'http://127.0.0.1').pathname
    if (path === '/api/health') return response.end('{"status":"local-booking-fixture"}')
    if (path === '/api/doctors') return response.end(JSON.stringify({ doctors: [{
      id: 'fixture-doctor', name: 'Synthetic UI Doctor', specialty: 'Orthopedic Specialist',
    }] }))
    if (path === '/api/schedules') return response.end(JSON.stringify({ schedules: [{
      id: 'fixture-shift', doctor_id: 'fixture-doctor', schedule_date: today,
      start_time: '09:00:00', end_time: '23:59:00', is_available: true, booked_times: ['09:30:00'],
    }] }))
    response.writeHead(404).end('{"error":"Fixture endpoint not found"}')
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createBookingFixture().listen(5000, '127.0.0.1', () => {
    console.log('Read-only booking fixture: http://127.0.0.1:5000 (Ctrl+C to stop)')
  })
}
