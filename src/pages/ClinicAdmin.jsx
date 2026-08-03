import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Clock3,
  LockKeyhole,
  LogIn,
  LogOut,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Stethoscope,
  Trash2,
  XCircle,
} from 'lucide-react'
import {
  cleanupExpiredAppointmentData,
  createSchedule,
  listAppointments,
  listClinicMessages,
  listDoctors,
  listSchedules,
  sendClinicMessage,
  updateAppointment,
  updateSchedule,
} from '../services/appointmentService'
import {
  clearAdminSession,
  getAdminSession,
  getPasswordRecoveryToken,
  isAdminAuthConfigured,
  requestClinicAdminPasswordReset,
  signInClinicAdmin,
  signOutClinicAdmin,
  updateClinicAdminPassword,
} from '../services/adminAuth'
import './appointments.css'

const STATUS_OPTIONS = [
  { value: '', label: 'All appointments' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed' },
  { value: 'declined', label: 'Declined' },
  { value: 'cancelled', label: 'Cancelled' },
]

const STATUS_LABELS = {
  pending: 'Pending',
  approved: 'Approved',
  confirmed: 'Confirmed',
  completed: 'Completed',
  declined: 'Declined',
  cancelled: 'Cancelled',
}

function todayValue() {
  return new Date().toISOString().slice(0, 10)
}

function timeLabel(value) {
  if (!value) return ''
  const [hourText, minuteText] = value.split(':')
  const hour = Number(hourText)
  const minute = minuteText || '00'
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12
  return `${displayHour}:${minute.padStart(2, '0')} ${suffix}`
}

function dateLabel(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${value}T00:00:00`))
}

function ClinicAdmin() {
  const [adminSession, setAdminSession] = useState(getAdminSession)
  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [recoveryToken, setRecoveryToken] = useState(getPasswordRecoveryToken)
  const [resetForm, setResetForm] = useState({ password: '', confirmation: '' })
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const [activeTab, setActiveTab] = useState('appointments')
  const [doctors, setDoctors] = useState([])
  const [appointments, setAppointments] = useState([])
  const [schedules, setSchedules] = useState([])
  const [messagesByAppointment, setMessagesByAppointment] = useState({})
  const [statusFilter, setStatusFilter] = useState('')
  const [replyDrafts, setReplyDrafts] = useState({})
  const [appointmentEdits, setAppointmentEdits] = useState({})
  const [scheduleForm, setScheduleForm] = useState({
    doctor_id: '',
    schedule_date: todayValue(),
    start_time: '09:00',
    end_time: '10:00',
    slot_label: 'Consultation slot',
    is_available: true,
  })
  const [isLoading, setIsLoading] = useState(Boolean(adminSession))
  const [isSaving, setIsSaving] = useState(false)
  const [isCleaningRetention, setIsCleaningRetention] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (adminSession) {
      loadAdminData()
    } else {
      setIsLoading(false)
    }
  }, [statusFilter, adminSession])

  useEffect(() => {
    if (!scheduleForm.doctor_id && doctors.length > 0) {
      setScheduleForm((current) => ({ ...current, doctor_id: doctors[0].id }))
    }
  }, [doctors, scheduleForm.doctor_id])

  const sortedSchedules = useMemo(() => {
    return [...schedules].sort((a, b) => {
      const first = `${a.schedule_date} ${a.start_time}`
      const second = `${b.schedule_date} ${b.start_time}`
      return first.localeCompare(second)
    })
  }, [schedules])

  async function handleAdminLogin(event) {
    event.preventDefault()
    setIsAuthenticating(true)
    setError('')

    try {
      const session = await signInClinicAdmin(
        loginForm.email.trim(),
        loginForm.password,
      )
      setLoginForm({ email: '', password: '' })
      setAdminSession(session)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsAuthenticating(false)
    }
  }

  async function handlePasswordResetRequest() {
    const email = loginForm.email.trim()
    if (!email) {
      setError('Enter the clinic staff email address first.')
      return
    }

    setIsAuthenticating(true)
    setError('')
    setStatusMessage('')
    try {
      await requestClinicAdminPasswordReset(email)
      setStatusMessage('Password reset email sent. Open the link in that email to choose a new password.')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsAuthenticating(false)
    }
  }

  async function handlePasswordUpdate(event) {
    event.preventDefault()
    setError('')
    setStatusMessage('')

    if (resetForm.password.length < 8) {
      setError('Use at least 8 characters for the new password.')
      return
    }
    if (resetForm.password !== resetForm.confirmation) {
      setError('The new passwords do not match.')
      return
    }

    setIsAuthenticating(true)
    try {
      await updateClinicAdminPassword(recoveryToken, resetForm.password)
      setRecoveryToken('')
      setResetForm({ password: '', confirmation: '' })
      setStatusMessage('Password updated. You can now sign in with the new password.')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsAuthenticating(false)
    }
  }

  async function handleAdminLogout() {
    await signOutClinicAdmin()
    setAdminSession(null)
    setAppointments([])
    setSchedules([])
    setMessagesByAppointment({})
    setStatusMessage('')
    setError('')
  }

  async function loadAdminData() {
    setIsLoading(true)
    setError('')
    try {
      const [doctorData, appointmentData, scheduleData, messageData] = await Promise.all([
        listDoctors(),
        listAppointments({ status: statusFilter, admin: true }),
        listSchedules(),
        listClinicMessages('', { admin: true }),
      ])
      const nextAppointments = appointmentData.appointments || []
      setDoctors(doctorData.doctors || [])
      setAppointments(nextAppointments)
      setSchedules(scheduleData.schedules || [])

      const nextMessages = {}
      nextAppointments.forEach((appointment) => {
        nextMessages[appointment.id] = []
      })
      const clinicMessages = messageData.messages || []
      clinicMessages.forEach((message) => {
        if (message.appointment_id && nextMessages[message.appointment_id]) {
          nextMessages[message.appointment_id].push(message)
        }
      })
      setMessagesByAppointment(nextMessages)
    } catch (err) {
      if (err.status === 401) {
        clearAdminSession()
        setAdminSession(null)
      }
      setError(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  function editFor(appointment) {
    return {
      doctor_id: appointment.doctor_id || '',
      preferred_date: appointment.preferred_date || todayValue(),
      preferred_time: appointment.preferred_time?.slice(0, 5) || '',
      ...(appointmentEdits[appointment.id] || {}),
    }
  }

  function updateEdit(appointmentId, field, value) {
    setAppointmentEdits((current) => ({
      ...current,
      [appointmentId]: {
        ...(current[appointmentId] || {}),
        [field]: value,
      },
    }))
  }

  async function setAppointmentStatus(appointmentId, status) {
    setError('')
    setStatusMessage('')
    try {
      await updateAppointment(appointmentId, { status }, { admin: true })
      setStatusMessage('Appointment status updated.')
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function saveAppointmentSchedule(appointment) {
    const edit = editFor(appointment)
    setError('')
    setStatusMessage('')
    try {
      await updateAppointment(appointment.id, {
        doctor_id: edit.doctor_id,
        preferred_date: edit.preferred_date,
        preferred_time: edit.preferred_time.length === 5 ? `${edit.preferred_time}:00` : edit.preferred_time,
        status: appointment.status === 'cancelled' ? appointment.status : 'approved',
      }, { admin: true })
      setStatusMessage('Appointment schedule saved.')
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function sendReply(appointment) {
    const reply = (replyDrafts[appointment.id] || '').trim()
    if (!reply) return

    setError('')
    setStatusMessage('')
    try {
      await updateAppointment(appointment.id, { clinic_reply: reply }, { admin: true })
      await sendClinicMessage({
        appointment_id: appointment.id,
        sender: 'clinic',
        patient_name: appointment.patient_name,
        contact_number: appointment.contact_number,
        message: reply,
      }, { admin: true })
      setReplyDrafts((current) => ({ ...current, [appointment.id]: '' }))
      setStatusMessage('Clinic reply sent.')
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleScheduleSubmit(event) {
    event.preventDefault()
    setIsSaving(true)
    setError('')
    setStatusMessage('')

    try {
      await createSchedule({
        ...scheduleForm,
        start_time: scheduleForm.start_time.length === 5
          ? `${scheduleForm.start_time}:00`
          : scheduleForm.start_time,
        end_time: scheduleForm.end_time.length === 5
          ? `${scheduleForm.end_time}:00`
          : scheduleForm.end_time,
      })
      setStatusMessage('Availability saved.')
      const scheduleData = await listSchedules()
      setSchedules(scheduleData.schedules || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSaving(false)
    }
  }

  async function toggleAvailability(schedule) {
    setError('')
    setStatusMessage('')
    try {
      await updateSchedule(schedule.id, { is_available: !schedule.is_available })
      setStatusMessage('Availability updated.')
      const scheduleData = await listSchedules()
      setSchedules(scheduleData.schedules || [])
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleRetentionCleanup() {
    setIsCleaningRetention(true)
    setError('')
    setStatusMessage('')
    try {
      const result = await cleanupExpiredAppointmentData()
      setStatusMessage(
        `Retention cleanup complete. ${result.anonymized_appointments || 0} appointment record(s) anonymized and ${result.deleted_messages || 0} message(s) deleted.`,
      )
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    } finally {
      setIsCleaningRetention(false)
    }
  }

  const adminHeader = (
    <header className="admin-header">
      <div className="appointment-header__icon">
        <ClipboardList size={24} />
      </div>
      <div>
        <h1>AIC Clinic Admin</h1>
        <p>Manage San Pablo bookings, availability, and clinic replies.</p>
      </div>
      {adminSession && (
        <button
          className="admin-signout-btn"
          type="button"
          onClick={handleAdminLogout}
          aria-label="Sign out of clinic administration"
        >
          <LogOut size={17} />
          <span>Sign out</span>
        </button>
      )}
    </header>
  )

  if (!adminSession) {
    const authConfigured = isAdminAuthConfigured()

    return (
      <div className="page appointment-page admin-page">
        {adminHeader}
        <div className="appointment-content admin-auth-content">
          <section className="appointment-section admin-login-panel">
            <div className="admin-login-heading">
              <span className="admin-login-icon">
                <LockKeyhole size={24} />
              </span>
              <div>
                <h2>{recoveryToken ? 'Reset clinic staff password' : 'Clinic staff sign in'}</h2>
                <p>
                  {recoveryToken
                    ? 'Choose a new password for the authorized clinic account.'
                    : 'Use an authorized clinic account to continue.'}
                </p>
              </div>
            </div>

            {!authConfigured && (
              <div className="appointment-alert appointment-alert--info">
                <AlertCircle size={16} />
                Clinic authentication has not been configured for this environment.
              </div>
            )}

            {error && (
              <div className="appointment-alert appointment-alert--error">
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            {statusMessage && (
              <div className="appointment-alert appointment-alert--success">
                <CheckCircle2 size={16} />
                {statusMessage}
              </div>
            )}

            {recoveryToken ? (
              <form className="admin-login-form" onSubmit={handlePasswordUpdate}>
                <label className="appointment-field">
                  <span>New password</span>
                  <input
                    type="password"
                    value={resetForm.password}
                    onChange={(event) => setResetForm((current) => ({
                      ...current,
                      password: event.target.value,
                    }))}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </label>
                <label className="appointment-field">
                  <span>Confirm new password</span>
                  <input
                    type="password"
                    value={resetForm.confirmation}
                    onChange={(event) => setResetForm((current) => ({
                      ...current,
                      confirmation: event.target.value,
                    }))}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </label>
                <button
                  className="appointment-primary-btn"
                  type="submit"
                  disabled={isAuthenticating}
                >
                  {isAuthenticating
                    ? <Loader2 size={18} className="spinning" />
                    : <LockKeyhole size={18} />}
                  Update password
                </button>
              </form>
            ) : (
              <form className="admin-login-form" onSubmit={handleAdminLogin}>
                <label className="appointment-field">
                  <span>Email address</span>
                  <input
                    type="email"
                    value={loginForm.email}
                    onChange={(event) => setLoginForm((current) => ({
                      ...current,
                      email: event.target.value,
                    }))}
                    autoComplete="username"
                    required
                  />
                </label>
                <label className="appointment-field">
                  <span>Password</span>
                  <input
                    type="password"
                    value={loginForm.password}
                    onChange={(event) => setLoginForm((current) => ({
                      ...current,
                      password: event.target.value,
                    }))}
                    autoComplete="current-password"
                    required
                  />
                </label>
                <button
                  className="appointment-primary-btn"
                  type="submit"
                  disabled={!authConfigured || isAuthenticating}
                >
                  {isAuthenticating
                    ? <Loader2 size={18} className="spinning" />
                    : <LogIn size={18} />}
                  Sign in
                </button>
                <button
                  className="admin-recovery-btn"
                  type="button"
                  onClick={handlePasswordResetRequest}
                  disabled={!authConfigured || isAuthenticating}
                >
                  Forgot password?
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    )
  }

  return (
    <div className="page appointment-page admin-page">
      {adminHeader}

      <div className="appointment-content">
        {isLoading && (
          <div className="appointment-alert appointment-alert--info">
            <Loader2 size={16} className="spinning" />
            Loading clinic records.
          </div>
        )}

        {error && (
          <div className="appointment-alert appointment-alert--error">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="appointment-alert appointment-alert--success">
            <CheckCircle2 size={16} />
            {statusMessage}
          </div>
        )}

        <div className="admin-tabs">
          <button
            type="button"
            className={activeTab === 'appointments' ? 'active' : ''}
            onClick={() => setActiveTab('appointments')}
          >
            Requests
          </button>
          <button
            type="button"
            className={activeTab === 'availability' ? 'active' : ''}
            onClick={() => setActiveTab('availability')}
          >
            Availability
          </button>
        </div>

        {activeTab === 'appointments' && (
          <section className="appointment-section">
            <div className="appointment-section__title">
              <Stethoscope size={18} />
              <h2>Appointment Requests</h2>
            </div>

            <div className="admin-toolbar">
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button className="admin-action-btn" type="button" onClick={loadAdminData}>
                <RefreshCw size={17} />
              </button>
            </div>

            <div className="retention-cleanup-panel">
              <div>
                <strong>Data retention cleanup</strong>
                <p>Anonymize expired closed appointments and delete related message threads.</p>
              </div>
              <button
                className="admin-action-btn"
                type="button"
                onClick={handleRetentionCleanup}
                disabled={isCleaningRetention}
              >
                {isCleaningRetention ? <Loader2 size={16} className="spinning" /> : <Trash2 size={16} />}
                Run cleanup
              </button>
            </div>

            <div className="admin-list">
              {appointments.length === 0 ? (
                <p className="appointment-empty">No appointment requests loaded.</p>
              ) : (
                appointments.map((appointment) => {
                  const edit = editFor(appointment)

                  return (
                    <article className="admin-appointment-card" key={appointment.id}>
                      <div className="admin-card__top">
                        <div>
                          <h3>{appointment.patient_name}</h3>
                          <p>{appointment.concern}</p>
                        </div>
                        <span className={`status-pill status-pill--${appointment.status}`}>
                          {STATUS_LABELS[appointment.status] || appointment.status}
                        </span>
                      </div>

                      <div className="appointment-meta">
                        <span><CalendarDays size={15} /> {dateLabel(appointment.preferred_date)}</span>
                        <span><Clock3 size={15} /> {timeLabel(appointment.preferred_time)}</span>
                        <span><MessageSquare size={15} /> {appointment.contact_number}</span>
                      </div>

                      {appointment.symptom_description && (
                        <p className="appointment-note">{appointment.symptom_description}</p>
                      )}

                      <div className="admin-grid">
                        <select
                          value={edit.doctor_id}
                          onChange={(event) => updateEdit(appointment.id, 'doctor_id', event.target.value)}
                        >
                          <option value="">Orthopedic specialist</option>
                          {doctors.map((doctor) => (
                            <option key={doctor.id} value={doctor.id}>
                              {doctor.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          min={todayValue()}
                          value={edit.preferred_date}
                          onChange={(event) => updateEdit(appointment.id, 'preferred_date', event.target.value)}
                        />
                        <input
                          type="time"
                          value={edit.preferred_time}
                          onChange={(event) => updateEdit(appointment.id, 'preferred_time', event.target.value)}
                        />
                        <button
                          className="admin-action-btn admin-action-btn--primary"
                          type="button"
                          onClick={() => saveAppointmentSchedule(appointment)}
                        >
                          <CalendarCheck size={16} />
                          Save
                        </button>
                      </div>

                      <div className="admin-card-actions">
                        <button
                          className="admin-action-btn admin-action-btn--primary"
                          type="button"
                          onClick={() => setAppointmentStatus(appointment.id, 'approved')}
                        >
                          <CheckCircle2 size={16} />
                          Approve
                        </button>
                        <button
                          className="admin-action-btn admin-action-btn--danger"
                          type="button"
                          onClick={() => setAppointmentStatus(appointment.id, 'declined')}
                        >
                          <XCircle size={16} />
                          Decline
                        </button>
                        <button
                          className="admin-action-btn"
                          type="button"
                          onClick={() => setAppointmentStatus(appointment.id, 'completed')}
                        >
                          <CheckCircle2 size={16} />
                          Complete
                        </button>
                        <button
                          className="admin-action-btn"
                          type="button"
                          onClick={() => setAppointmentStatus(appointment.id, 'cancelled')}
                        >
                          <XCircle size={16} />
                          Cancel
                        </button>
                      </div>

                      <div className="message-thread">
                        {(messagesByAppointment[appointment.id] || []).map((message) => (
                          <div
                            className={`thread-message thread-message--${message.sender}`}
                            key={message.id}
                          >
                            <span>{message.sender === 'clinic' ? 'Clinic' : appointment.patient_name}</span>
                            <p>{message.message}</p>
                          </div>
                        ))}
                      </div>

                      <div className="admin-reply">
                        <textarea
                          value={replyDrafts[appointment.id] || ''}
                          onChange={(event) => setReplyDrafts((current) => ({
                            ...current,
                            [appointment.id]: event.target.value,
                          }))}
                          rows={3}
                          placeholder="Clinic reply"
                        />
                        <button
                          className="appointment-primary-btn"
                          type="button"
                          onClick={() => sendReply(appointment)}
                        >
                          <Send size={16} />
                          Reply
                        </button>
                      </div>
                    </article>
                  )
                })
              )}
            </div>
          </section>
        )}

        {activeTab === 'availability' && (
          <section className="appointment-section">
            <div className="appointment-section__title">
              <CalendarPlus size={18} />
              <h2>Doctor Availability</h2>
            </div>

            <form className="admin-form" onSubmit={handleScheduleSubmit}>
              <label className="appointment-field">
                <span>Doctor</span>
                <select
                  value={scheduleForm.doctor_id}
                  onChange={(event) => setScheduleForm((current) => ({
                    ...current,
                    doctor_id: event.target.value,
                  }))}
                  required
                >
                  <option value="">Select doctor</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="admin-grid">
                <label className="appointment-field">
                  <span>Date</span>
                  <input
                    type="date"
                    min={todayValue()}
                    value={scheduleForm.schedule_date}
                    onChange={(event) => setScheduleForm((current) => ({
                      ...current,
                      schedule_date: event.target.value,
                    }))}
                    required
                  />
                </label>
                <label className="appointment-field">
                  <span>Start</span>
                  <input
                    type="time"
                    value={scheduleForm.start_time}
                    onChange={(event) => setScheduleForm((current) => ({
                      ...current,
                      start_time: event.target.value,
                    }))}
                    required
                  />
                </label>
                <label className="appointment-field">
                  <span>End</span>
                  <input
                    type="time"
                    value={scheduleForm.end_time}
                    onChange={(event) => setScheduleForm((current) => ({
                      ...current,
                      end_time: event.target.value,
                    }))}
                    required
                  />
                </label>
                <label className="appointment-field">
                  <span>Label</span>
                  <input
                    type="text"
                    value={scheduleForm.slot_label}
                    onChange={(event) => setScheduleForm((current) => ({
                      ...current,
                      slot_label: event.target.value,
                    }))}
                  />
                </label>
              </div>

              <button className="appointment-primary-btn" type="submit" disabled={isSaving}>
                {isSaving ? <Loader2 size={18} className="spinning" /> : <CalendarPlus size={18} />}
                Save Availability
              </button>
            </form>

            <div className="schedule-list-panel">
              {sortedSchedules.length === 0 ? (
                <p className="appointment-empty">No availability records loaded.</p>
              ) : (
                sortedSchedules.map((schedule) => (
                  <article className="schedule-card" key={schedule.id}>
                    <div className="appointment-card__top">
                      <div>
                        <h3>{schedule.doctor_name || 'Orthopedic specialist'}</h3>
                        <p>
                          {dateLabel(schedule.schedule_date)} at {timeLabel(schedule.start_time)} -
                          {' '}{timeLabel(schedule.end_time)}
                        </p>
                      </div>
                      <span className={`status-pill ${schedule.is_available ? 'status-pill--approved' : 'status-pill--cancelled'}`}>
                        {schedule.is_available ? 'Available' : 'Closed'}
                      </span>
                    </div>
                    <button
                      className="admin-action-btn"
                      type="button"
                      onClick={() => toggleAvailability(schedule)}
                    >
                      <RefreshCw size={16} />
                      Toggle
                    </button>
                  </article>
                ))
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

export default ClinicAdmin
