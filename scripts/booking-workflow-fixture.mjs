// UI contract fixture only: synthetic values, memory-only records, no database.
export function bookingWorkflow(today, { retryFault = '', metrics = {} } = {}) {
  let appointment = null
  let receipt = null
  let attempts = 0
  Object.assign(metrics, { posts: 0, inserts: 0, replays: 0 })
  const doctors = [
    { id: 'fixture-doctor', name: 'Synthetic UI Doctor', specialty: 'Orthopedic Specialist' },
    { id: 'fixture-doctor-b', name: 'Synthetic Doctor B', specialty: 'Physician' },
  ]
  const shifts = doctors.map((doctor, index) => ({
    id: index ? 'fixture-shift-b' : 'fixture-shift', doctor_id: doctor.id,
    schedule_date: today, start_time: '09:00:00', end_time: '23:59:00', is_available: true,
  }))
  const bookedTimes = (shift) => [
    ...(shift.id === 'fixture-shift' ? ['09:30:00'] : []),
    ...(appointment?.schedule_id === shift.id ? [appointment.preferred_time] : []),
  ]
  const send = (response, status, data) => response.writeHead(status).end(JSON.stringify(data))
  function readBody(request, response, apply) {
    let body = ''
    let oversized = false
    request.setEncoding('utf8')
    request.on('data', (chunk) => {
      if (oversized) return
      body += chunk
      if (body.length > 32768) { oversized = true; body = ''; send(response, 413, { error: 'Fixture body too large' }) }
    })
    request.on('end', () => {
      if (oversized) return
      try { apply(JSON.parse(body)) } catch { send(response, 400, { error: 'Invalid synthetic request' }) }
    })
  }
  function chosenShift(data, existing = null) {
    const shift = shifts.find((item) => item.id === data.schedule_id)
    if (typeof data.preferred_time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(data.preferred_time)) return null
    const time = String(data.preferred_time || '').slice(0, 5)
    if (!shift || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return null
    const minutes = Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
    if (minutes < 540 || minutes + 30 > 1439) return null
    const ownTime = existing?.schedule_id === shift.id && existing.preferred_time === `${time}:00`
    if (!ownTime && bookedTimes(shift).includes(`${time}:00`)) return null
    return { shift, time: `${time}:00` }
  }
  return (request, response, path) => {
    if (request.method === 'GET' && path === '/api/doctors') { send(response, 200, { doctors }); return true }
    if (request.method === 'GET' && path === '/api/schedules') { send(response, 200, { schedules: shifts.map((shift) => ({ ...shift, booked_times: bookedTimes(shift) })) }); return true }
    if (request.method === 'GET' && path === '/api/appointments') {
      if (request.headers['x-appointment-access-code'] !== 'FIXTUREONLY') send(response, 403, { error: 'Synthetic lookup code required' })
      else send(response, 200, { appointments: appointment ? [appointment] : [] })
      return true
    }
    if (request.method === 'POST' && path === '/api/appointments') {
      readBody(request, response, (data) => {
        if (data.patient_name !== 'Synthetic UI Patient' || data.contact_number !== '09170000001' || data.concern !== 'Synthetic UI check' || data.date_of_birth !== '2000-01-01' || !data.consent_to_data_processing) {
          return send(response, 400, { error: 'Use the documented synthetic patient only' })
        }
        const key = request.headers['idempotency-key'] || ''
        if (retryFault) {
          if (!/^v1\.[1-9]\d{9}\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(key)) {
            return send(response, 400, { code: 'booking_key_invalid', error: 'Synthetic request key required' })
          }
          metrics.posts++
          attempts++
          if (receipt && (receipt.key !== key || receipt.payload !== JSON.stringify(data))) {
            return send(response, 409, { code: 'booking_key_conflict', error: 'Original synthetic request changed' })
          }
          if (attempts === 2 && ['busy', 'rate-limit', 'expired', 'gone', 'conflict'].includes(retryFault)) {
            const code = { busy: 'booking_in_progress', expired: 'booking_key_expired', gone: 'booking_request_gone', conflict: 'booking_key_conflict' }[retryFault]
            return send(response, retryFault === 'rate-limit' ? 429 : 409, { code, error: 'Synthetic retry refusal' })
          }
          if (receipt) {
            metrics.replays++
            return send(response, 200, { appointment, access_code: 'FIXTUREONLY' })
          }
          if (attempts === 1 && retryFault === 'unsaved') return send(response, 503, { error: 'Synthetic failure before saving' })
        }
        const chosen = chosenShift(data)
        if (!chosen) return send(response, 409, { code: 'slot_unavailable', error: 'Synthetic time unavailable' })
        if (appointment) return send(response, 409, { error: 'One synthetic booking per fixture run' })
        appointment = {
          id: 'fixture-created-appointment', schedule_id: chosen.shift.id, doctor_id: chosen.shift.doctor_id,
          doctor_name: doctors.find((doctor) => doctor.id === chosen.shift.doctor_id).name,
          preferred_date: today, preferred_time: chosen.time, status: 'pending',
          patient_name: 'Synthetic UI Patient', contact_number: '09170000001', concern: 'Synthetic UI check',
        }
        metrics.inserts++
        if (retryFault) {
          receipt = { key, payload: JSON.stringify(data) }
          if (attempts === 1) return send(response, retryFault === 'incomplete' ? 200 : 503,
            retryFault === 'incomplete' ? {} : { error: 'Synthetic lost confirmation after saving' })
        }
        send(response, 201, { appointment, access_code: 'FIXTUREONLY' })
      })
      return true
    }
    if (request.method === 'PATCH' && path === '/api/appointments/fixture-created-appointment') {
      if (!appointment || request.headers['x-appointment-access-code'] !== 'FIXTUREONLY') { send(response, 403, { error: 'Synthetic lookup code required' }); request.resume(); return true }
      readBody(request, response, (data) => {
        const chosen = chosenShift(data, appointment)
        if (!chosen) return send(response, 409, { code: 'slot_unavailable', error: 'Synthetic time unavailable' })
        appointment = { ...appointment, schedule_id: chosen.shift.id, doctor_id: chosen.shift.doctor_id,
          doctor_name: doctors.find((doctor) => doctor.id === chosen.shift.doctor_id).name,
          preferred_time: chosen.time, status: 'pending' }
        send(response, 200, { appointment })
      })
      return true
    }
    return false
  }
}
