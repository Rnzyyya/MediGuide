import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, User } from 'lucide-react'

const CALENDAR_STATUSES = new Set(['approved', 'confirmed', 'completed'])
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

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
          <h3>{new Intl.DateTimeFormat('en-PH', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${selectedDate}T00:00:00`))}</h3>
          {selectedAppointments.length === 0 ? (
            <p className="appointment-empty">No approved appointments.</p>
          ) : selectedAppointments.map((appointment) => (
            <div className="calendar-agenda-row" key={appointment.id}>
              <strong>{appointment.patient_name}</strong>
              <span><Clock3 size={14} /> {timeLabel(appointment.preferred_time)}</span>
              <span><User size={14} /> {appointment.doctor_name || 'Orthopedic specialist'}</span>
              <small>{appointment.concern}</small>
            </div>
          ))}
        </aside>
      </div>
    </section>
  )
}
