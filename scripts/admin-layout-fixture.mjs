// Local synthetic workspace only. All record mutations are rejected.
import http from 'node:http'
import { pathToFileURL } from 'node:url'

export function createAdminLayoutFixture() {
  const doctors = Array.from({ length: 4 }, (_, index) => ({
    id: `layout-doctor-${index}`, name: `Synthetic Doctor ${index + 1}`,
    specialty: 'Orthopedic Specialist', phone: '09170000001',
  }))
  const staff = doctors.map((doctor, index) => ({
    user_id: `layout-staff-${index}`, doctor_id: doctor.id, role: 'doctor',
    full_name: doctor.name, email: `doctor${index}@example.invalid`, is_active: true,
  }))
  const user = { user_id: 'layout-admin', full_name: 'Synthetic Layout Admin', role: 'super_admin', is_active: true }
  return http.createServer((request, response) => {
    const origin = request.headers.origin
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    if (origin && !/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin)) {
      return response.writeHead(403).end('{"error":"Local origins only"}')
    }
    response.setHeader('Access-Control-Allow-Origin', origin || 'http://127.0.0.1:5178')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    if (request.method === 'OPTIONS') return response.writeHead(204).end()
    const path = new URL(request.url, 'http://127.0.0.1').pathname
    if (request.method === 'POST' && path === '/api/admin/login') {
      request.resume()
      return response.end(JSON.stringify({
        access_token: 'local-layout-fixture-only', expires_in: 3600, user,
      }))
    }
    if (request.method !== 'GET') {
      request.resume()
      return response.writeHead(405).end('{"error":"Read-only fixture: changes are not saved"}')
    }
    const data = {
      '/api/health': { status: 'local-admin-layout-fixture' },
      '/api/admin/session': { user },
      '/api/doctors': { doctors },
      '/api/doctors/candidates': { candidates: [] },
      '/api/staff': { staff },
      '/api/staff/requests': { requests: [] },
      '/api/appointments': { appointments: [], has_more: false },
      '/api/patients': { patients: [], has_more: false },
      '/api/privacy/retention-cleanup': {
        appointments: 2, documents: 1, messages: 3, chatbot_feedback: 2,
        linked_patient_profiles_retained: 1, more_appointments: true, more_feedback: false,
        preview_token: 'a'.repeat(64), scope: 'booking_details_only',
      },
      '/api/schedules': { schedules: Array.from({ length: 18 }, (_, index) => ({
        id: `layout-shift-${index}`, doctor_id: doctors[index % 4].id,
        doctor_name: doctors[index % 4].name, schedule_date: '2026-10-05',
        start_time: '09:00:00', end_time: '17:00:00', is_available: index % 2 === 0,
      })) },
    }
    if (data[path]) return response.end(JSON.stringify(data[path]))
    response.writeHead(404).end('{"error":"Fixture endpoint not found"}')
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createAdminLayoutFixture().listen(5002, '127.0.0.1', () => {
    console.log('Read-only admin layout fixture: http://127.0.0.1:5002')
  })
}
