import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Stethoscope } from 'lucide-react'

const CALENDAR_STATUSES = new Set(['approved', 'confirmed', 'completed'])
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const CLINIC_DAY_START = 8 * 60
const CLINIC_DAY_END = 18 * 60

function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function timeLabel(value) {
  if (!value) return ''
  const [hourText, minute = '00'] = value.split(':')
  const hour = Number(hourText)
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`
}

function minuteValue(value) {
  const [hours = '0', minutes = '0'] = String(value || '').split(':')
  return Number(hours) * 60 + Number(minutes)
}

function timeValue(totalMinutes) {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0')
  const minutes = String(totalMinutes % 60).padStart(2, '0')
  return `${hours}:${minutes}`
}

export default function ClinicCalendar({ appointments }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()))
  const appointmentsByDate = useMemo(() => {
    const grouped = {}
    appointments.filter((appointment) => CALENDAR_STATUSES.has(appointment.status)).forEach((appointment) => {
      grouped[appointment.preferred_date] ||= []
      grouped[appointment.preferred_date].push(appointment)
    })
    Object.values(grouped).forEach((items) => items.sort((a, b) => a.preferred_time.localeCompare(b.preferred_time)))
    return grouped
  }, [appointments])

  const cells = useMemo(() => {
    const firstDay = month.getDay()
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    const values = Array(firstDay).fill(null)
    for (let day = 1; day <= daysInMonth; day += 1) {
      values.push(new Date(month.getFullYear(), month.getMonth(), day))
    }
    while (values.length % 7) values.push(null)
    return values
  }, [month])

  const selectedAppointments = appointmentsByDate[selectedDate] || []
  const timelineSlots = useMemo(() => {
    const values = []
    for (let minutes = CLINIC_DAY_START; minutes < CLINIC_DAY_END; minutes += 30) {
      values.push(timeValue(minutes))
    }
    selectedAppointments.forEach((appointment) => {
      const value = String(appointment.preferred_time || '').slice(0, 5)
      if (value && !values.includes(value)) values.push(value)
    })
    return values.sort((first, second) => minuteValue(first) - minuteValue(second))
  }, [selectedAppointments])
  const monthLabel = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' }).format(month)

  function moveMonth(offset) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1)
    setMonth(next)
    setSelectedDate(dateKey(next))
  }

  return (
    <section className="appointment-section clinic-calendar-section">
      <div className="clinic-section-heading">
        <div className="appointment-section__title">
          <CalendarDays size={18} />
          <h2>Approved Appointment Calendar</h2>
        </div>
        <div className="calendar-navigation">
          <button type="button" onClick={() => moveMonth(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button>
          <strong>{monthLabel}</strong>
          <button type="button" onClick={() => moveMonth(1)} aria-label="Next month"><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="calendar-layout">
        <div className="calendar-grid" aria-label={monthLabel}>
          {WEEKDAYS.map((weekday) => <div className="calendar-weekday" key={weekday}>{weekday}</div>)}
          {cells.map((date, index) => {
            if (!date) return <div className="calendar-day calendar-day--empty" key={`empty-${index}`} />
            const key = dateKey(date)
            const count = appointmentsByDate[key]?.length || 0
            return (
              <button
                type="button"
                className={`calendar-day${selectedDate === key ? ' calendar-day--selected' : ''}`}
                key={key}
                onClick={() => setSelectedDate(key)}
              >
                <span>{date.getDate()}</span>
                {count > 0 && <small>{count}</small>}
              </button>
            )
          })}
        </div>

        <aside className="calendar-agenda">
          <h3>{new Intl.DateTimeFormat('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${selectedDate}T00:00:00`))}</h3>
          <div className="calendar-timeline">
            {timelineSlots.map((slot) => {
              const slotAppointments = selectedAppointments.filter(
                (appointment) => String(appointment.preferred_time || '').slice(0, 5) === slot,
              )
              return (
                <div className={`calendar-agenda-row${slotAppointments.length ? ' calendar-agenda-row--booked' : ''}`} key={slot}>
                  <div className="calendar-agenda-time"><Clock3 size={15} /> {timeLabel(slot)}</div>
                  <div className="calendar-agenda-details">
                    {slotAppointments.length === 0 ? <span className="calendar-agenda-empty">No appointment</span> : slotAppointments.map((appointment) => (
                      <div className="calendar-patient-slot" key={appointment.id}>
                        <strong>{appointment.patient_name}</strong>
                        <span><Stethoscope size={14} /> {appointment.doctor_name || 'Orthopedic specialist'}</span>
                        <small>{appointment.concern}</small>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </aside>
      </div>
    </section>
  )
}
