import { useId } from 'react'
import { Clock3 } from 'lucide-react'
import { appointmentTimeSelectionError, doctorDayCapacity } from '../services/appointmentForm'

export default function AppointmentTimePicker({ groups, doctors, value, onChange, formatTime, disabled = false, emptyMessage }) {
  const id = useId()
  const selectedGroups = groups.filter(({ shift }) => shift.doctor_id === value.doctor_id
    && shift.schedule_date === value.preferred_date)
  const ready = selectedGroups.length > 0
  const times = selectedGroups.flatMap((group) => group.times).sort()
  const firstTime = times[0]
  const lastTime = times.at(-1)
  const timeError = !disabled && ready && value.preferred_time
    ? appointmentTimeSelectionError(value, selectedGroups) : ''
  const capacity = ready ? doctorDayCapacity(selectedGroups[0].shift) : null
  return (
    <fieldset className="appointment-time-picker" disabled={disabled}>
      <legend id={`${id}-label`}>Preferred time *</legend>
      <div className="appointment-input-icon appointment-manual-time">
        <Clock3 size={16} aria-hidden="true" />
        <input
          type="time"
          step={60}
          min={firstTime}
          max={lastTime}
          value={value.preferred_time || ''}
          onChange={(event) => onChange(event.target.value)}
          disabled={!ready}
          required
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-help${timeError ? ` ${id}-error` : ''}`}
          aria-invalid={timeError ? true : undefined}
        />
      </div>
      <p id={`${id}-help`} className="appointment-time-limits">
        {ready ? `Preferred start: ${formatTime(firstTime)} - ${formatTime(lastTime)}`
          : !value.doctor_id ? 'Select a doctor and date.' : emptyMessage}
      </p>
      {timeError && <p id={`${id}-error`} className="appointment-time-error" role="alert">{timeError}</p>}
      {selectedGroups.map(({ shift }) => (
        <div className="appointment-time-group" key={shift.id}>
          <p className="appointment-time-group__heading">
            <strong>{doctors.find((doctor) => doctor.id === shift.doctor_id)?.name || shift.doctor_name || 'Orthopedic specialist'}</strong>
            <span>{formatTime(shift.start_time)} - {formatTime(shift.end_time)}</span>
          </p>
        </div>
      ))}
      {capacity && <p className="appointment-time-group__capacity">
        {capacity.booked} of {capacity.limit} daily patient places reserved
      </p>}
    </fieldset>
  )
}
