import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Stethoscope } from 'lucide-react'
import { buildTimelineSlots, calendarDoctorOptions, filterCalendarByDoctor, shiftsAtTime } from '../services/calendarTimeline'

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

export default function ClinicCalendar({ appointments, schedules = [], monthKey, onMonthChange, isLoading = false }) {
  const month = useMemo(() => {
    const [year, monthNumber] = monthKey.split('-').map(Number)
    return new Date(year, monthNumber - 1, 1)
  }, [monthKey])
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()))
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const doctorOptions = useMemo(() => {
    const options = calendarDoctorOptions(appointments, schedules)
    if (selectedDoctor && !options.some((doctor) => doctor.id === selectedDoctor.id)) {
      options.push(selectedDoctor)
      options.sort((first, second) => first.name.localeCompare(second.name))
    }
    return options
  }, [appointments, schedules, selectedDoctor])
  const visibleAppointments = useMemo(() => filterCalendarByDoctor(
    appointments, selectedDoctor?.id,
  ), [appointments, selectedDoctor])
  const visibleSchedules = useMemo(() => filterCalendarByDoctor(
    schedules, selectedDoctor?.id,
  ), [schedules, selectedDoctor])
  const appointmentsByDate = useMemo(() => {
    const grouped = {}
    visibleAppointments.filter((appointment) => CALENDAR_STATUSES.has(appointment.status)).forEach((appointment) => {
      grouped[appointment.preferred_date] ||= []
      grouped[appointment.preferred_date].push(appointment)
    })
    Object.values(grouped).forEach((items) => items.sort((a, b) => a.preferred_time.localeCompare(b.preferred_time)))
    return grouped
  }, [visibleAppointments])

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
  const selectedSchedules = useMemo(() => visibleSchedules.filter(
    (schedule) => schedule.schedule_date === selectedDate,
  ), [visibleSchedules, selectedDate])
  const timelineSlots = useMemo(() => buildTimelineSlots(
    selectedSchedules, selectedAppointments,
  ), [selectedSchedules, selectedAppointments])
  const monthLabel = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' }).format(month)

  function moveMonth(offset) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1)
    onMonthChange(dateKey(next).slice(0, 7))
    setSelectedDate(dateKey(next))
  }

  function chooseDate(value) {
    if (!value) return
    setSelectedDate(value)
    if (value.slice(0, 7) !== monthKey) onMonthChange(value.slice(0, 7))
  }

  return (
    <section className="appointment-section clinic-calendar-section">
      <div className="clinic-section-heading">
        <div className="appointment-section__title">
          <CalendarDays size={18} aria-hidden="true" />
          <h2>Approved Appointment Calendar</h2>
        </div>
        <div className="calendar-navigation">
          <button type="button" onClick={() => moveMonth(-1)} aria-label="Previous month"><ChevronLeft size={18} aria-hidden="true" /></button>
          <strong>{monthLabel}</strong>
          <button type="button" onClick={() => moveMonth(1)} aria-label="Next month"><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
      </div>

      <div className="calendar-filters">
        <label>
          <span>Doctor</span>
          <select
            value={selectedDoctor?.id || ''}
            onChange={(event) => setSelectedDoctor(
              doctorOptions.find((doctor) => doctor.id === event.target.value) || null,
            )}
          >
            <option value="">All doctors</option>
            {doctorOptions.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
          </select>
        </label>
        <label>
          <span>Date</span>
          <input type="date" value={selectedDate} onChange={(event) => chooseDate(event.target.value)} />
        </label>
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
                onClick={() => chooseDate(key)}
                aria-label={`${new Intl.DateTimeFormat('en-PH', { month: 'long', day: 'numeric', year: 'numeric' }).format(date)}, ${count} appointments`}
                aria-pressed={selectedDate === key}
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
            {isLoading ? <p className="appointment-empty" role="status">Loading calendar for this month...</p> : timelineSlots.length === 0 ? (
              <p className="appointment-empty">{selectedDoctor ? 'No shifts or appointments for this doctor on this date.' : 'No shifts or appointments on this date.'}</p>
            ) : timelineSlots.map((slot) => {
              const slotAppointments = selectedAppointments.filter(
                (appointment) => String(appointment.preferred_time || '').slice(0, 5) === slot,
              )
              const slotShifts = shiftsAtTime(selectedSchedules, slot)
              const shiftNames = [...new Set(slotShifts.map((schedule) => (
                `${schedule.doctor_name || 'Orthopedic specialist'}${schedule.is_available ? '' : ' (unavailable)'}`
              )))]
              return (
                <div className={`calendar-agenda-row${slotAppointments.length ? ' calendar-agenda-row--booked' : ''}`} key={slot}>
                  <div className="calendar-agenda-time"><Clock3 size={15} aria-hidden="true" /> {timeLabel(slot)}</div>
                  <div className="calendar-agenda-details">
                    {slotAppointments.length === 0 ? <span className="calendar-agenda-empty">{shiftNames.join(', ') || 'No appointment'}</span> : slotAppointments.map((appointment) => (
                      <div className="calendar-patient-slot" key={appointment.id}>
                        <strong>{appointment.patient_name}</strong>
                        <span><Stethoscope size={14} aria-hidden="true" /> {appointment.doctor_name || 'Orthopedic specialist'}</span>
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
