export function minuteValue(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ''))
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

export function calendarDoctorOptions(appointments, schedules) {
  const doctors = new Map()
  for (const item of [...schedules, ...appointments]) {
    if (!item.doctor_id) continue
    const name = item.doctor_name?.trim() || 'Orthopedic specialist'
    if (!doctors.has(item.doctor_id) || doctors.get(item.doctor_id).name === 'Orthopedic specialist') {
      doctors.set(item.doctor_id, { id: item.doctor_id, name })
    }
  }
  return [...doctors.values()].sort((first, second) => first.name.localeCompare(second.name))
}

export function filterCalendarByDoctor(items, doctorId) {
  return doctorId ? items.filter((item) => item.doctor_id === doctorId) : items
}

function timeValue(totalMinutes) {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0')
  const minutes = String(totalMinutes % 60).padStart(2, '0')
  return `${hours}:${minutes}`
}

export function buildTimelineSlots(schedules, appointments) {
  const times = new Set()
  schedules.forEach((schedule) => {
    const start = minuteValue(schedule.start_time)
    const end = minuteValue(schedule.end_time)
    if (start === null || end === null || end <= start) return
    for (let minutes = start; minutes < end; minutes += 30) {
      times.add(timeValue(minutes))
    }
  })
  appointments.forEach((appointment) => {
    const minutes = minuteValue(appointment.preferred_time)
    if (minutes !== null) times.add(timeValue(minutes))
  })
  return [...times].sort((first, second) => minuteValue(first) - minuteValue(second))
}

export function shiftsAtTime(schedules, time) {
  const minutes = minuteValue(time)
  if (minutes === null) return []
  return schedules.filter((schedule) => {
    const start = minuteValue(schedule.start_time)
    const end = minuteValue(schedule.end_time)
    return start !== null && end !== null && start <= minutes && minutes < end
  })
}
