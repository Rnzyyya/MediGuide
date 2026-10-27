// Local synthetic workspace only. Mutations reject unless reply checks opt in.
import http from 'node:http'
import { pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'

export function createAdminLayoutFixture({ mutationDelayMs = 0, readDelayMs = 0, doctorWorkflow = false, uncertainMutations = false, replyWorkflow = false, replyRecovery = false, receiptMisses = 0, archiveRecordCount = 1, role = 'super_admin' } = {}) {
  if (!Number.isInteger(mutationDelayMs) || mutationDelayMs < 0 || mutationDelayMs > 5000) {
    throw new RangeError('Fixture mutation delay must be 0..5000 milliseconds')
  }
  if (!Number.isInteger(readDelayMs) || readDelayMs < 0 || readDelayMs > 5000) {
    throw new RangeError('Fixture read delay must be 0..5000 milliseconds')
  }
  if (!Number.isInteger(receiptMisses) || receiptMisses < 0 || receiptMisses > 5) throw new RangeError('Fixture receipt misses must be 0..5')
  if (!Number.isInteger(archiveRecordCount) || archiveRecordCount < 0 || archiveRecordCount > 500) throw new RangeError('Fixture archive count must be 0..500')
  if (!['super_admin', 'clinic_admin'].includes(role)) throw new RangeError('Unsupported fixture role')
  const protectedReplies = replyWorkflow && replyRecovery
  const receipts = new Map()
  let lookups = 0
  const mutationCounts = new Map()
  const readCounts = new Map()
  const doctors = Array.from({ length: 4 }, (_, index) => ({
    id: `layout-doctor-${index}`, name: `Synthetic Doctor ${index + 1}`,
    specialty: 'Orthopedic Specialist', phone: '09170000001',
    daily_patient_limit: 30,
  }))
  const staff = doctors.map((doctor, index) => ({
    user_id: `layout-staff-${index}`, doctor_id: doctor.id, role: 'doctor',
    full_name: doctor.name, email: `doctor${index}@example.invalid`, is_active: true,
  }))
  const user = { user_id: protectedReplies ? '10000000-0000-4000-8000-000000000001' : 'layout-admin', full_name: 'Synthetic Layout Admin', role, is_active: true }
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date())
  const patients = Array.from({ length: 3 }, (_, index) => ({
    id: `layout-patient-${index}`, full_name: `Synthetic Patient ${index + 1} With A Longer Display Name`,
    date_of_birth: '2000-01-01', contact_number: '09170000001', email: 'synthetic.patient@example.invalid',
  }))
  const appointments = patients.map((patient, index) => ({
    id: protectedReplies ? `20000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}` : `layout-appointment-${index}`, patient_id: patient.id, patient_name: patient.full_name,
    doctor_id: doctors[index].id, doctor_name: doctors[index].name, schedule_id: `layout-shift-${index}`,
    preferred_date: today, preferred_time: `${String(10 + index).padStart(2, '0')}:00:00`,
    status: index === 0 ? 'pending' : 'approved', concern: 'Synthetic booking concern for layout checks only',
    contact_number: patient.contact_number, symptom_description: 'Synthetic details only. No medical information.',
  }))
  const messages = Array.from({ length: 6 }, (_, index) => ({
    id: `layout-message-${index}`, appointment_id: appointments[0].id,
    sender: index % 2 ? 'clinic' : 'user', message: `Synthetic message ${index + 1}: ${'LongMessageForWrapping'.repeat(6)}`,
    created_at: `${today}T02:0${index}:00Z`,
  }))
  return http.createServer((request, response) => {
    const origin = request.headers.origin
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    if (origin && !/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin)) {
      return response.writeHead(403).end('{"error":"Local origins only"}')
    }
    response.setHeader('Access-Control-Allow-Origin', origin || 'http://127.0.0.1:5178')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Idempotency-Key')
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
    if (request.method === 'OPTIONS') return response.writeHead(204).end()
    const url = new URL(request.url, 'http://127.0.0.1')
    const path = url.pathname
    const archived = url.searchParams.get('archived') === 'true'
    if (request.method === 'POST' && path === '/api/admin/login') {
      request.resume()
      return response.end(JSON.stringify({
        access_token: 'local-layout-fixture-only', expires_in: 3600, user,
      }))
    }
    if (request.method !== 'GET') {
      const key = `${request.method} ${path}`
      mutationCounts.set(key, (mutationCounts.get(key) || 0) + 1)
      const doctor = doctorWorkflow && !uncertainMutations && request.method === 'PATCH'
        && doctors.find((item) => path === `/api/doctors/${item.id}`)
      if (doctor) {
        let body = ''
        let oversized = false
        request.setEncoding('utf8')
        request.on('data', (chunk) => {
          if (oversized) return
          body += chunk
          if (body.length > 2048) {
            oversized = true
            response.writeHead(413).end('{"error":"Synthetic doctor payload too large"}')
          }
        })
        request.on('end', () => {
          if (oversized) return
          let payload
          try { payload = JSON.parse(body) } catch { return response.writeHead(400).end('{"error":"Invalid synthetic doctor"}') }
          if (!payload || Object.keys(payload).some((field) => !['name', 'specialty', 'phone', 'daily_patient_limit'].includes(field))
            || payload.name !== doctor.name || payload.phone !== '09170000001'
            || !['Orthopedic Specialist', 'Physician'].includes(payload.specialty)
            || !Number.isInteger(payload.daily_patient_limit) || payload.daily_patient_limit < 1 || payload.daily_patient_limit > 30) {
            return response.writeHead(400).end('{"error":"Use the documented synthetic doctor only"}')
          }
          const save = () => {
            Object.assign(doctor, payload)
            response.end(JSON.stringify({ doctor }))
          }
          if (!mutationDelayMs) return save()
          const timer = setTimeout(save, mutationDelayMs)
          response.once('close', () => clearTimeout(timer))
        })
        return
      }
      if (replyWorkflow && !uncertainMutations && request.method === 'POST' && path === '/api/clinic-messages') {
        let body = ''
        request.setEncoding('utf8')
        request.on('data', (chunk) => { body += chunk })
        request.on('end', () => {
          let payload
          try { payload = JSON.parse(body) } catch { return response.writeHead(400).end('{"error":"Invalid fixture reply"}') }
          const appointment = appointments.find((item) => item.id === payload?.appointment_id)
          if (!appointment || payload?.sender !== 'clinic' || typeof payload?.message !== 'string'
            || !payload.message.trim() || payload.message.trim().length > 2000) {
            return response.writeHead(400).end('{"error":"Invalid fixture reply"}')
          }
          const save = () => {
            const message = { id: protectedReplies ? randomUUID() : `layout-message-${messages.length}`, appointment_id: appointment.id,
              sender: 'clinic', message: payload.message.trim(), created_at: new Date().toISOString() }
            messages.push(message)
            appointment.clinic_reply = message.message
            if (protectedReplies && request.headers['idempotency-key']) {
              receipts.set(request.headers['idempotency-key'], { status: 'saved', appointment_id: appointment.id, message_id: message.id })
              return response.writeHead(503).end('{"error":"Synthetic lost confirmation after local commit"}')
            }
            response.writeHead(201).end(JSON.stringify({ message }))
          }
          if (!mutationDelayMs) return save()
          const timer = setTimeout(save, mutationDelayMs)
          response.once('close', () => clearTimeout(timer))
        })
        return
      }
      request.resume()
      const reject = () => uncertainMutations
        ? response.writeHead(503).end('{"error":"Synthetic unconfirmed response: no fixture change was saved"}')
        : response.writeHead(405).end('{"error":"Read-only fixture: changes are not saved"}')
      if (!mutationDelayMs) return reject()
      const timer = setTimeout(reject, mutationDelayMs)
      response.once('close', () => clearTimeout(timer))
      return
    }
    if (path === '/_fixture/mutation-counts') {
      return response.end(JSON.stringify(Object.fromEntries(mutationCounts)))
    }
    if (path === '/_fixture/read-counts') return response.end(JSON.stringify(Object.fromEntries(readCounts)))
    readCounts.set(`${path}${url.search}`, (readCounts.get(`${path}${url.search}`) || 0) + 1)
    if (protectedReplies && path === '/api/clinic-messages/receipt') {
      lookups += 1
      mutationCounts.set('GET /api/clinic-messages/receipt', lookups)
      const reply_receipt = lookups <= receiptMisses ? { status: 'not_confirmed' }
        : receipts.get(request.headers['idempotency-key']) || { status: 'not_confirmed' }
      const respond = () => response.end(JSON.stringify({ reply_receipt }))
      if (!mutationDelayMs) return respond()
      const timer = setTimeout(respond, mutationDelayMs)
      response.once('close', () => clearTimeout(timer))
      return
    }
    const data = {
      '/api/health': { status: 'local-admin-layout-fixture', clinic_reply_retry_enabled: protectedReplies },
      '/api/admin/session': { user: { ...user, id: user.user_id, mfa_verified: true } },
      '/api/doctors': { doctors: archived ? [{ ...doctors[0], id: 'layout-archived-doctor', archive_reason: 'Synthetic archive reason' }] : doctors, has_more: false },
      '/api/doctors/candidates': { candidates: [] },
      '/api/staff': { staff: archived ? [{ ...staff[0], user_id: 'layout-archived-staff', is_active: false }] : staff, has_more: false },
      '/api/staff/requests': { requests: [{ user_id: 'layout-pending', full_name: 'Synthetic Pending Staff With A Longer Display Name', email: 'synthetic.pending.staff@example.invalid', status: 'pending' }] },
      '/api/appointments': {
        appointments: archived ? [{ ...appointments[0], id: 'layout-archived-appointment', status: 'cancelled' }]
          : appointments.filter((item) => url.searchParams.get('view') === 'requests' ? item.status === 'pending' : item.status === 'approved'),
        messages, documents: [], has_more: false,
      },
      '/api/patients': { patients: archived ? [{ ...patients[0], id: 'layout-archived-patient' }] : patients, pagination: { page: 1, pages: 1, total: archived ? 1 : patients.length } },
      '/api/chat-feedback/summary': { totals: { total: 25, helpful: 20, needs_improvement: 5 }, breakdowns: {
        language: [{ value: 'english', count: 15 }, { value: 'filipino', count: 10 }],
        reason: [{ value: 'unclear', count: 5 }], care_category: [{ value: 'joint', count: 25 }], response_source: [{ value: 'flask', count: 25 }],
      } },
      '/api/privacy/retention-cleanup': {
        appointments: 2, documents: 1, messages: 3, chatbot_feedback: 2,
        linked_patient_profiles_retained: 1, more_appointments: true, more_feedback: false,
        preview_token: 'a'.repeat(64), scope: 'booking_details_only',
      },
      '/api/schedules': { schedules: Array.from({ length: archived ? 1 : 18 }, (_, index) => ({
        id: `layout-shift-${index}`, doctor_id: doctors[index % 4].id,
        doctor_name: doctors[index % 4].name, schedule_date: today,
        start_time: '09:00:00', end_time: '17:00:00', is_available: index % 2 === 0,
        daily_patient_limit: 30, daily_booked_count: index % 4 === 0 ? 30 : 12,
      })), has_more: false },
    }
    if (archived && ['/api/appointments', '/api/schedules', '/api/patients', '/api/doctors', '/api/staff'].includes(path)) {
      const page = Number(url.searchParams.get('page') || 1)
      if (!Number.isInteger(page) || page < 1 || page > 1000) return response.writeHead(400).end('{"error":"Invalid fixture archive page"}')
      const field = path.split('/').at(-1)
      const records = Array.from({ length: archiveRecordCount }, (_, index) => {
        const base = data[path][field][0]
        const number = index + 1
        const idKey = field === 'staff' ? 'user_id' : 'id'
        return { ...base, [idKey]: `${base[idKey]}-${number}`,
          ...(field === 'appointments' ? { patient_name: `Synthetic Archived Appointment ${number}` }
            : field === 'schedules' ? { doctor_name: `Synthetic Archived Shift ${number}` }
              : field === 'doctors' ? { name: `Synthetic Archived Doctor ${number}` }
                : { full_name: `Synthetic Archived ${field === 'staff' ? 'Staff' : 'Patient'} ${number}` }) }
      })
      data[path][field] = records.slice((page - 1) * 20, page * 20)
      data[path].has_more = records.length > page * 20
      if (field === 'patients') data[path].pagination = { page, pages: Math.max(1, Math.ceil(records.length / 20)), total: records.length }
    }
    const patient = patients.find((item) => path === `/api/patients/${item.id}`)
    if (patient) return response.end(JSON.stringify({ patient, encounters: [], documents: [], appointments: appointments.filter((item) => item.patient_id === patient.id), archived_encounters: [], archived_documents: [] }))
    if (data[path]) {
      const respond = () => response.end(JSON.stringify(data[path]))
      if (!readDelayMs) return respond()
      const timer = setTimeout(respond, readDelayMs)
      response.once('close', () => clearTimeout(timer))
      return
    }
    response.writeHead(404).end('{"error":"Fixture endpoint not found"}')
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createAdminLayoutFixture({
    mutationDelayMs: process.argv.includes('--delay-mutations') ? 2500 : 0,
    readDelayMs: process.argv.includes('--delay-reads') ? 2500 : 0,
    doctorWorkflow: process.argv.includes('--doctor-workflow'),
    uncertainMutations: process.argv.includes('--uncertain-mutations'),
    replyWorkflow: process.argv.includes('--reply-workflow'),
    replyRecovery: process.argv.includes('--reply-recovery'),
    receiptMisses: process.argv.includes('--missing-first-receipt') ? 1 : 0,
    archiveRecordCount: process.argv.includes('--large-archive') ? 65 : 1,
    role: process.argv.includes('--clinic-admin') ? 'clinic_admin' : 'super_admin',
  }).listen(5002, '127.0.0.1', () => {
    console.log('Synthetic admin fixture (reply writes opt-in only): http://127.0.0.1:5002')
  })
}
