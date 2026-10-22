import { useId } from 'react'
import { doctorDayCapacity } from '../services/appointmentForm'

export default function AppointmentTimePicker({ groups, doctors, value, onChange, formatTime, disabled = false, emptyMessage }) {
  const name = useId()
  return (
    <fieldset className="appointment-time-picker" disabled={disabled}>
      <legend>Preferred time *</legend>
      {groups.length === 0 ? <p className="appointment-empty">{emptyMessage}</p> : groups.map(({ shift, times }) => (
        <div className="appointment-time-group" key={shift.id}>
          <p className="appointment-time-group__heading">
            <strong>{doctors.find((doctor) => doctor.id === shift.doctor_id)?.name || shift.doctor_name || 'Orthopedic specialist'}</strong>
            <span>{formatTime(shift.start_time)} - {formatTime(shift.end_time)}</span>
          </p>
          {doctorDayCapacity(shift) && (
            <p className="appointment-time-group__capacity">
              {doctorDayCapacity(shift).remaining} daily patient {doctorDayCapacity(shift).remaining === 1 ? 'place' : 'places'} remaining
            </p>
          )}
          <div className="appointment-time-grid">
            {times.map((time) => (
              <label className="appointment-time-choice" key={time}>
                <input
                  type="radio"
                  name={name}
                  value={`${shift.id}/${time}`}
                  checked={value.schedule_id === shift.id && value.preferred_time === time}
                  onChange={() => onChange(shift, time)}
                  aria-label={`${formatTime(time)}, ${doctors.find((doctor) => doctor.id === shift.doctor_id)?.name || shift.doctor_name || 'Orthopedic specialist'}, ${shift.schedule_date}`}
                />
                <span>{formatTime(time)}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  )
}
