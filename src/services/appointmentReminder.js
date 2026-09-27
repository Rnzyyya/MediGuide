const REMINDER_STATUSES = new Set(['approved', 'confirmed'])

function dateParts(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''))
  return match ? match.slice(1).map(Number) : null
}

function timeParts(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ''))
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours <= 23 && minutes <= 59 ? [hours, minutes] : null
}

function calendarDateTime(dateValue, timeValue, addMinutes = 0) {
  const date = dateParts(dateValue)
  const time = timeParts(timeValue)
  if (!date || !time) return ''
  const value = new Date(Date.UTC(
    date[0], date[1] - 1, date[2], time[0], time[1] + addMinutes,
  ))
  return [
    value.getUTCFullYear(),
    String(value.getUTCMonth() + 1).padStart(2, '0'),
    String(value.getUTCDate()).padStart(2, '0'),
    'T',
    String(value.getUTCHours()).padStart(2, '0'),
    String(value.getUTCMinutes()).padStart(2, '0'),
    '00',
  ].join('')
}

function escapeCalendarText(value) {
  return String(value || '')
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;')
}

export function appointmentReminderWindow(appointment, today) {
  if (!REMINDER_STATUSES.has(appointment?.status)) return null
  const appointmentDate = dateParts(appointment.preferred_date)
  const currentDate = dateParts(today)
  if (!appointmentDate || !currentDate) return null
  const difference = Math.round((
    Date.UTC(...[appointmentDate[0], appointmentDate[1] - 1, appointmentDate[2]])
    - Date.UTC(...[currentDate[0], currentDate[1] - 1, currentDate[2]])
  ) / 86400000)
  if (difference < 0 || difference > 7) return null
  return {
    daysUntil: difference,
    label: difference === 0
      ? 'Appointment today'
      : difference === 1
        ? 'Appointment tomorrow'
        : `Appointment in ${difference} days`,
  }
}

export function buildAppointmentCalendar(appointment, clinic, now = new Date()) {
  const start = calendarDateTime(appointment?.preferred_date, appointment?.preferred_time)
  const end = calendarDateTime(appointment?.preferred_date, appointment?.preferred_time, 30)
  if (!start || !end) throw new Error('Appointment date and time are incomplete')
  const createdAt = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const appointmentId = String(appointment.id || 'appointment').replace(/[^a-zA-Z0-9-]/g, '')
  const doctor = appointment.doctor_name || 'Orthopedic specialist'
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OrthoGuide//Appointment Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${appointmentId}@orthoguide.local`,
    `DTSTAMP:${createdAt}`,
    `DTSTART;TZID=Asia/Manila:${start}`,
    `DTEND;TZID=Asia/Manila:${end}`,
    'SUMMARY:Orthopedic appointment',
    `DESCRIPTION:${escapeCalendarText(`Appointment with ${doctor}. Please confirm schedule changes with the clinic.`)}`,
    `LOCATION:${escapeCalendarText(`${clinic.name}, ${clinic.address}`)}`,
    'STATUS:CONFIRMED',
    'TRANSP:OPAQUE',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P1D',
    'DESCRIPTION:Orthopedic appointment tomorrow',
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT1H',
    'DESCRIPTION:Orthopedic appointment in one hour',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
