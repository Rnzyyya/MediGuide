import { availableTimesForShift } from './appointmentForm.js'

export const ORTHOPEDIC_CLINIC_HOURS = Object.freeze({
  doctor: 'Doc Mannuel Alican',
  timeZone: 'Asia/Manila',
  start_time: '16:00',
  end_time: '23:00',
  hours: '4:00 PM - 11:00 PM',
  days: Object.freeze([
    Object.freeze({ weekday: 3, label: 'Wednesday' }),
    Object.freeze({ weekday: 6, label: 'Saturday' }),
  ]),
})

export function clinicShiftPreset(weekday, now = new Date()) {
  if (!ORTHOPEDIC_CLINIC_HOURS.days.some((day) => day.weekday === weekday)) {
    throw new RangeError('Choose Wednesday or Saturday')
  }
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: ORTHOPEDIC_CLINIC_HOURS.timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((part) => [part.type, part.value]))
  const today = `${parts.year}-${parts.month}-${parts.day}`
  const date = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)))
  let offset = (weekday - date.getUTCDay() + 7) % 7
  const shift = {
    schedule_date: today,
    start_time: ORTHOPEDIC_CLINIC_HOURS.start_time,
    end_time: ORTHOPEDIC_CLINIC_HOURS.end_time,
  }
  if (offset === 0 && availableTimesForShift(shift, {
    today, currentMinutes: Number(parts.hour) * 60 + Number(parts.minute),
  }).length === 0) offset = 7
  date.setUTCDate(date.getUTCDate() + offset)
  return { ...shift, schedule_date: date.toISOString().slice(0, 10) }
}

export function applyClinicShiftPreset(form, weekday, now) {
  return { ...form, ...clinicShiftPreset(weekday, now) }
}
