import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Copy,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Link as LinkIcon,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  Stethoscope,
  Upload,
  User,
  XCircle,
} from 'lucide-react'
import {
  cancelAppointment,
  createAppointment,
  listAppointments,
  listAppointmentDocuments,
  listClinicMessages,
  listDoctors,
  listSchedules,
  sendClinicMessage,
  updateAppointment,
  uploadAppointmentDocument,
} from '../services/appointmentService'
import { normalizeAppointmentPrefill } from '../services/chatBookingHandoff'
import { appointmentReminderWindow, buildAppointmentCalendar } from '../services/appointmentReminder'
import { PARTNER_CLINIC } from '../services/facilityService'
import { bookingFailureOutcome, createBookingRequestKey, createBookingSubmissionGuard } from '../services/bookingSubmission'
import config from '../config'
import AppointmentTimePicker from '../components/AppointmentTimePicker'
import PrivacyDialog from '../components/PrivacyDialog'
import {
  appointmentTimeGroups,
  dailyCapacityMessage,
  bookingStepError,
  buildAppointmentPayload,
  createAppointmentDraft,
  createInitialAppointmentForm,
  selectAppointmentDate,
  selectAppointmentDoctor,
  selectAppointmentTime,
  selectAppointmentType,
  selectPaymentType,
  selectedAppointmentDocuments,
} from '../services/appointmentForm'
import './appointments.css'

const LEGACY_CONTACT_STORAGE_KEY = 'mediguide_contact_number'
const PATIENT_SESSION_KEY = 'orthoguide_patient_appointment_access'
const BOOKING_DRAFT_KEY = 'orthoguide_appointment_draft_v1'
const SCHEDULE_CACHE_KEY = 'orthoguide_public_schedule_cache_v1'
const SCHEDULE_CACHE_MAX_AGE = 5 * 60 * 1000
const SCHEDULE_RETRY_DELAY = 4000
const SCHEDULE_RETRY_LIMIT = 12
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024
const ACCEPTED_DOCUMENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
])

const STATUS_LABELS = {
  pending: 'Pending review',
  approved: 'Approved',
  confirmed: 'Confirmed',
  declined: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Completed',
}

const BOOKING_STEPS = ['Visit details', 'Patient information', 'Review']

function todayValue() {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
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

function messageTimeLabel(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function downloadCalendarReminder(appointment) {
  const content = buildAppointmentCalendar(appointment, PARTNER_CLINIC)
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `orthoguide-appointment-${appointment.preferred_date}.ics`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

function AppointmentReminder({ appointment }) {
  const reminder = appointmentReminderWindow(appointment, todayValue())
  if (!reminder) return null
  return (
    <div className="appointment-reminder" role="status">
      <CalendarCheck size={18} aria-hidden="true" />
      <div>
        <strong>{reminder.label}</strong>
        <span>{dateLabel(appointment.preferred_date)} at {timeLabel(appointment.preferred_time)}. Please confirm any schedule changes with the clinic.</span>
      </div>
    </div>
  )
}

function sortMessages(messages) {
  return [...messages].sort((first, second) => {
    const firstTime = new Date(first.created_at || 0).getTime()
    const secondTime = new Date(second.created_at || 0).getTime()
    return firstTime - secondTime || String(first.id).localeCompare(String(second.id))
  })
}

function DocumentUploadField({ inputKey, label, file, onChange }) {
  return (
    <label className="appointment-field document-upload-field">
      <span>{label}</span>
      <div className="document-upload-control">
        <Upload size={17} aria-hidden="true" />
        <input
          key={inputKey}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(event) => onChange(event.target.files?.[0] || null)}
        />
      </div>
      <small>{file ? file.name : 'JPG, PNG, WebP, or PDF. Maximum 10 MB.'}</small>
    </label>
  )
}

function initialForm() {
  const storedContact = storedPatientAccess().contactNumber || ''
  return createInitialAppointmentForm({
    today: todayValue(),
    contactNumber: storedContact,
  })
}

function storedPatientAccess() {
  try {
    return JSON.parse(window.sessionStorage.getItem(PATIENT_SESSION_KEY) || '{}')
  } catch {
    return {}
  }
}

function readScheduleCache() {
  try {
    const cached = JSON.parse(window.sessionStorage.getItem(SCHEDULE_CACHE_KEY) || '{}')
    if (!cached.savedAt || Date.now() - cached.savedAt > SCHEDULE_CACHE_MAX_AGE) return null
    return cached
  } catch {
    return null
  }
}

function Appointments() {
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [timeNow, setTimeNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setTimeNow(new Date()), 30000)
    return () => window.clearInterval(timer)
  }, [])
  const location = useLocation()
  const navigate = useNavigate()
  const [chatPrefill] = useState(() => normalizeAppointmentPrefill(location.state?.chatBookingDraft))
  const [showChatPrefillNotice, setShowChatPrefillNotice] = useState(Boolean(chatPrefill))
  const [startupCache] = useState(readScheduleCache)
  const [doctors, setDoctors] = useState(startupCache?.doctors || [])
  const [schedules, setSchedules] = useState(startupCache?.schedules || [])
  const [appointments, setAppointments] = useState([])
  const [messagesByAppointment, setMessagesByAppointment] = useState({})
  const [documentsByAppointment, setDocumentsByAppointment] = useState({})
  const [documentFiles, setDocumentFiles] = useState({})
  const [fileInputVersion, setFileInputVersion] = useState(0)
  const [form, setForm] = useState(() => createInitialAppointmentForm({
    today: todayValue(),
    contactNumber: storedPatientAccess().contactNumber || '',
    storedDraft: window.sessionStorage.getItem(BOOKING_DRAFT_KEY),
    chatPrefill,
  }))
  const [activeView, setActiveView] = useState('book')
  const [bookingStep, setBookingStep] = useState(0)
  const storedAccess = storedPatientAccess()
  const [lookupContact, setLookupContact] = useState(storedAccess.contactNumber || form.contact_number)
  const [lookupAccessCode, setLookupAccessCode] = useState(storedAccess.accessCode || '')
  const [showLookupAccessCode, setShowLookupAccessCode] = useState(false)
  const [newAccessCode, setNewAccessCode] = useState('')
  const [messageDrafts, setMessageDrafts] = useState({})
  const [isLookupLoading, setIsLookupLoading] = useState(false)
  const [sendingMessageId, setSendingMessageId] = useState('')
  const messageThreadRefs = useRef({})
  const appointmentRefreshSequenceRef = useRef(0)
  const bookingStepHeadingRef = useRef(null)
  const appointmentContentRef = useRef(null)
  const errorRef = useRef(null)
  const [editingAppointmentId, setEditingAppointmentId] = useState('')
  const [reschedulingId, setReschedulingId] = useState('')
  const reschedulePendingRef = useRef(false)
  const [rescheduleForm, setRescheduleForm] = useState({
    schedule_id: '',
    doctor_id: '',
    preferred_date: '',
    preferred_time: '',
  })
  const [isLoading, setIsLoading] = useState(!startupCache)
  const [isSaving, setIsSaving] = useState(false)
  const [submissionGuard] = useState(() => createBookingSubmissionGuard(
    window.sessionStorage, config.BOOKING_IDEMPOTENCY_ENABLED ? createBookingRequestKey : null,
  ))
  const [submissionUnconfirmed, setSubmissionUnconfirmed] = useState(submissionGuard.blocked)
  const recoveryRef = useRef(null)
  const accessPanelRef = useRef(null)
  const [submissionStatus, setSubmissionStatus] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [error, setError] = useState('')
  const [scheduleNotice, setScheduleNotice] = useState('')
  const scheduleRetryTimerRef = useRef(null)
  const scheduleRetryCountRef = useRef(0)

  useEffect(() => {
    if (chatPrefill) navigate('/appointments', { replace: true, state: null })
  }, [chatPrefill, navigate])

  useEffect(() => {
    window.sessionStorage.setItem(
      BOOKING_DRAFT_KEY,
      JSON.stringify(createAppointmentDraft(form)),
    )
  }, [form])

  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  useEffect(() => {
    if (submissionUnconfirmed) recoveryRef.current?.focus()
  }, [submissionUnconfirmed])

  useEffect(() => {
    if (newAccessCode) accessPanelRef.current?.focus()
  }, [newAccessCode])

  useEffect(() => {
    window.localStorage.removeItem(LEGACY_CONTACT_STORAGE_KEY)
    loadStartupData({ autoRetry: true })
    if (storedAccess.contactNumber && storedAccess.accessCode) {
      refreshAppointments(storedAccess.contactNumber, storedAccess.accessCode)
        .catch((err) => setError(err.message))
    }

    return () => window.clearTimeout(scheduleRetryTimerRef.current)
  }, [])

  const selectedDoctor = useMemo(
    () => doctors.find((doctor) => doctor.id === form.doctor_id),
    [doctors, form.doctor_id],
  )
  const preferredTimeGroups = useMemo(() => appointmentTimeGroups(schedules, {
      doctorId: form.doctor_id, date: form.preferred_date,
      today: todayValue(),
      currentMinutes: timeNow.getHours() * 60 + timeNow.getMinutes(),
    }), [schedules, form.doctor_id, form.preferred_date, timeNow])
  const editingAppointment = useMemo(
    () => appointments.find((appointment) => appointment.id === editingAppointmentId),
    [appointments, editingAppointmentId],
  )
  const rescheduleTimeGroups = useMemo(() => appointmentTimeGroups(schedules, {
      doctorId: rescheduleForm.doctor_id, date: rescheduleForm.preferred_date,
      existingAppointment: editingAppointment,
      today: todayValue(),
      currentMinutes: timeNow.getHours() * 60 + timeNow.getMinutes(),
    }), [schedules, rescheduleForm.doctor_id, rescheduleForm.preferred_date, editingAppointment, timeNow])

  useEffect(() => {
    if (isLoading || isSaving || submissionUnconfirmed || !form.preferred_time) return
    const stillAvailable = preferredTimeGroups.some(({ shift, times }) => (
      shift.id === form.schedule_id && times.includes(form.preferred_time)
    ))
    if (!stillAvailable) setForm((current) => ({ ...current, schedule_id: '', preferred_time: '' }))
  }, [preferredTimeGroups, isLoading, isSaving, submissionUnconfirmed, form.schedule_id, form.preferred_time])

  async function loadStartupData({ autoRetry = false } = {}) {
    window.clearTimeout(scheduleRetryTimerRef.current)
    const isFirstAttempt = scheduleRetryCountRef.current === 0
    if (!startupCache && isFirstAttempt) setIsLoading(true)
    if (isFirstAttempt) setScheduleNotice('')

    try {
      const [doctorData, scheduleData] = await Promise.all([
        listDoctors(),
        listSchedules({ availableOnly: true }),
      ])
      const nextDoctors = doctorData.doctors || []
      const nextSchedules = scheduleData.schedules || []
      setDoctors(nextDoctors)
      setSchedules(nextSchedules)
      window.sessionStorage.setItem(SCHEDULE_CACHE_KEY, JSON.stringify({
        doctors: nextDoctors,
        schedules: nextSchedules,
        savedAt: Date.now(),
      }))
      scheduleRetryCountRef.current = 0
      setScheduleNotice('')
    } catch (err) {
      const hasSavedSchedule = startupCache || doctors.length > 0 || schedules.length > 0
      scheduleRetryCountRef.current += 1

      if (autoRetry && scheduleRetryCountRef.current <= SCHEDULE_RETRY_LIMIT) {
        setScheduleNotice(
          hasSavedSchedule
            ? 'Showing the recently loaded schedule while the live clinic service reconnects automatically.'
            : 'Connecting to the live clinic schedule automatically. You can continue filling in your details.',
        )
        scheduleRetryTimerRef.current = window.setTimeout(
          () => loadStartupData({ autoRetry: true }),
          SCHEDULE_RETRY_DELAY,
        )
      } else {
        setScheduleNotice('The live clinic schedule is temporarily unavailable. Try again when you are ready.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  function retryScheduleNow() {
    scheduleRetryCountRef.current = 0
    loadStartupData({ autoRetry: true })
  }

  async function refreshAppointments(contact = lookupContact, accessCode = lookupAccessCode) {
    const trimmedContact = contact.trim()
    const trimmedAccessCode = accessCode.trim().toUpperCase()
    if (!trimmedContact || !trimmedAccessCode) {
      throw new Error('Enter both your contact number and appointment access code.')
    }

    const requestSequence = appointmentRefreshSequenceRef.current + 1
    appointmentRefreshSequenceRef.current = requestSequence
    setIsLookupLoading(true)

    try {
      const data = await listAppointments({
        contactNumber: trimmedContact,
        accessCode: trimmedAccessCode,
      })
      const nextAppointments = data.appointments || []
      const appointmentDetails = await Promise.all(
        nextAppointments.map((appointment) => (
          Promise.all([
            listClinicMessages(appointment.id, { accessCode: trimmedAccessCode })
              .catch(() => ({ messages: [] })),
            listAppointmentDocuments(appointment.id, { accessCode: trimmedAccessCode })
              .catch(() => ({ documents: [] })),
          ])
        )),
      )

      if (requestSequence !== appointmentRefreshSequenceRef.current) return

      const nextMessages = {}
      const nextDocuments = {}
      nextAppointments.forEach((appointment, index) => {
        nextMessages[appointment.id] = sortMessages(appointmentDetails[index][0].messages || [])
        nextDocuments[appointment.id] = appointmentDetails[index][1].documents || []
      })
      setAppointments(nextAppointments)
      setLookupContact(trimmedContact)
      setLookupAccessCode(trimmedAccessCode)
      setMessagesByAppointment(nextMessages)
      setDocumentsByAppointment(nextDocuments)
      window.sessionStorage.setItem(PATIENT_SESSION_KEY, JSON.stringify({
        contactNumber: trimmedContact,
        accessCode: trimmedAccessCode,
      }))
    } finally {
      if (requestSequence === appointmentRefreshSequenceRef.current) {
        setIsLookupLoading(false)
      }
    }
  }

  async function handleAppointmentLookup() {
    if (isLookupLoading) return
    setError('')
    setStatusMessage('')
    try {
      await refreshAppointments()
      setStatusMessage('Appointment records loaded.')
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    Object.values(messageThreadRefs.current).forEach((thread) => {
      if (thread) thread.scrollTop = thread.scrollHeight
    })
  }, [messagesByAppointment])

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function moveToBookingStep(nextStep) {
    if (nextStep > bookingStep) {
      const validationError = bookingStepError(bookingStep, form, {
        doctorRequired: doctors.length > 0,
        today: todayValue(),
      })
      if (validationError) {
        setError(validationError)
        return
      }
    }
    setError('')
    setBookingStep(nextStep)
    window.requestAnimationFrame(() => bookingStepHeadingRef.current?.focus())
  }

  function clearChatPrefill() {
    setForm((current) => ({
      ...current,
      concern: '',
      symptom_description: '',
    }))
    setShowChatPrefillNotice(false)
  }

  function selectDocument(documentType, file) {
    setError('')
    if (!file) {
      setDocumentFiles((current) => {
        const next = { ...current }
        delete next[documentType]
        return next
      })
      return
    }
    if (!ACCEPTED_DOCUMENT_TYPES.has(file.type)) {
      setError('Upload only JPG, PNG, WebP, or PDF documents.')
      return
    }
    if (file.size > MAX_DOCUMENT_SIZE) {
      setError('Each document must be 10 MB or smaller.')
      return
    }
    setDocumentFiles((current) => ({ ...current, [documentType]: file }))
  }

  function changePaymentType(paymentType) {
    setForm((current) => selectPaymentType(current, paymentType))
    if (paymentType !== 'hmo') {
      setDocumentFiles((current) => {
        const next = { ...current }
        delete next.hmo_card_front
        delete next.hmo_card_back
        return next
      })
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSaving || submissionGuard.blocked) return

    let payload
    try {
      for (const step of [0, 1, 2]) {
        const validationError = bookingStepError(step, form, {
          doctorRequired: doctors.length > 0,
          today: todayValue(),
        })
        if (validationError) {
          setBookingStep(step)
          throw new Error(validationError)
        }
      }
      payload = buildAppointmentPayload(form)
    } catch (err) {
      setError(err.message)
      return
    }

    try {
      if (!submissionGuard.begin(payload, selectedAppointmentDocuments(documentFiles, payload.payment_type))) return
    } catch {
      setError('A secure booking request could not be prepared. Please reload the page before sending.')
      return
    }
    await sendPreparedBooking(submissionGuard.payload, submissionGuard.files)
  }

  async function retrySubmittedBooking() {
    if (!submissionGuard.beginRetry()) return
    await sendPreparedBooking(submissionGuard.payload, submissionGuard.files, true)
  }

  async function sendPreparedBooking(payload, files, retry = false) {
    let data
    setIsSaving(true)
    setSubmissionStatus(retry ? 'Retrying original request...' : 'Sending request...')
    setError('')
    setStatusMessage('')
    try {
      data = await createAppointment(payload, { requestKey: submissionGuard.requestKey })
    } catch (err) {
      const outcome = retry ? 'uncertain' : bookingFailureOutcome(err)
      submissionGuard.finish(outcome, err)
      setSubmissionUnconfirmed(submissionGuard.blocked)
      if (outcome === 'slot') {
        setForm((current) => ({ ...current, schedule_id: '', preferred_time: '' }))
        setBookingStep(0)
        setError(err.code === 'doctor_daily_limit_reached'
          ? 'This doctor has reached the daily patient limit. Choose another date. Your other details are still here.'
          : 'That shift or time is no longer available. Choose a shift and time again. Your other details are still here.')
        try {
          const result = await listSchedules({ availableOnly: true })
          setSchedules(result.schedules || [])
        } catch {
          setSchedules([])
          setScheduleNotice('The latest clinic schedule could not be loaded. Retry before choosing a new time.')
        }
      } else if (outcome === 'rejected') {
        setError(err.message)
      }
      setIsSaving(false)
      setSubmissionStatus('')
      if (outcome === 'uncertain') window.requestAnimationFrame(() => recoveryRef.current?.focus())
      return
    }

    if (!data?.appointment?.id || !data.access_code) {
      submissionGuard.finish('uncertain')
      setSubmissionUnconfirmed(true)
      setIsSaving(false)
      setSubmissionStatus('')
      window.requestAnimationFrame(() => recoveryRef.current?.focus())
      return
    }

    submissionGuard.finish('saved')
    setSubmissionUnconfirmed(false)

    try {
      const accessCode = data.access_code
      setNewAccessCode(accessCode)
      setStatusMessage('Appointment request sent. Keep the access code below.')
      setLookupContact(payload.contact_number)
      setLookupAccessCode(accessCode)
      try {
        window.sessionStorage.setItem(PATIENT_SESSION_KEY, JSON.stringify({
          contactNumber: payload.contact_number,
          accessCode,
        }))
      } catch { /* The confirmed booking and code remain available on this page. */ }
      setAppointments((current) => [data.appointment, ...current])
      const failedDocuments = []
      for (const [index, [documentType, file]] of files.entries()) {
        setSubmissionStatus(`Uploading document ${index + 1} of ${files.length}...`)
        try {
          await uploadAppointmentDocument(
            data.appointment.id,
            documentType,
            file,
            accessCode,
          )
        } catch (uploadError) {
          failedDocuments.push(file.name)
        }
      }
      if (failedDocuments.length > 0) {
        setStatusMessage(
          `Appointment request sent, but ${failedDocuments.length} document${failedDocuments.length === 1 ? '' : 's'} could not be uploaded. Keep your access code and contact the clinic.`,
        )
      }
      setDocumentFiles({})
      setFileInputVersion((current) => current + 1)
      try { window.sessionStorage.removeItem(BOOKING_DRAFT_KEY) } catch { /* Continue showing the saved booking. */ }
      setForm({
        ...initialForm(),
        contact_number: payload.contact_number,
        patient_name: payload.patient_name,
        date_of_birth: payload.date_of_birth,
        gender: payload.gender,
        complete_address: payload.complete_address,
        email: payload.email,
        company_name: payload.company_name,
        payment_type: payload.payment_type,
        hmo_provider: payload.hmo_provider,
        hmo_card_number: payload.hmo_card_number,
        doctor_id: payload.doctor_id,
      })
      setShowChatPrefillNotice(false)
      setBookingStep(0)
      setActiveView('appointments')
      window.requestAnimationFrame(() => appointmentContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' }))
      setSubmissionStatus('Refreshing appointment status...')
      const [scheduleResult, appointmentResult] = await Promise.allSettled([
        listSchedules({ availableOnly: true }),
        refreshAppointments(payload.contact_number, accessCode),
      ])
      if (scheduleResult.status === 'fulfilled') {
        setSchedules(scheduleResult.value.schedules || [])
      } else {
        setScheduleNotice('Your request was saved, but the latest clinic schedule could not be loaded. Retry from Book a Visit later.')
      }
      if (appointmentResult.status === 'rejected') {
        setStatusMessage((current) => `${current} The appointment list could not refresh, but your request is saved. Use your access code to load it again.`)
      }
    } catch (err) {
      setStatusMessage('Appointment request sent. Keep your access code below. Some follow-up details could not load; use My Appointments to retry.')
    } finally {
      setIsSaving(false)
      setSubmissionStatus('')
    }
  }

  function startReschedule(appointment) {
    if (reschedulePendingRef.current) return
    setEditingAppointmentId(appointment.id)
    setRescheduleForm({
      schedule_id: '',
      doctor_id: appointment.doctor_id || '',
      preferred_date: appointment.preferred_date || todayValue(),
      preferred_time: appointment.preferred_time?.slice(0, 5) || '',
    })
  }

  async function saveReschedule(appointmentId) {
    if (reschedulePendingRef.current) return
    setError('')
    setStatusMessage('')
    try {
      if (!rescheduleForm.schedule_id) {
        throw new Error("Choose one of the doctor's available shifts.")
      }
      if (!rescheduleForm.preferred_time) {
        throw new Error('Choose your preferred appointment time.')
      }
      if (!rescheduleTimeGroups.some(({ shift, times }) => shift.id === rescheduleForm.schedule_id && times.includes(rescheduleForm.preferred_time))) {
        throw new Error('That time is no longer available. Choose another time.')
      }
      reschedulePendingRef.current = true
      setReschedulingId(appointmentId)
      await updateAppointment(appointmentId, {
        schedule_id: rescheduleForm.schedule_id,
        preferred_time: rescheduleForm.preferred_time.length === 5
          ? `${rescheduleForm.preferred_time}:00`
          : rescheduleForm.preferred_time,
      }, { accessCode: lookupAccessCode })
      setEditingAppointmentId('')
      setStatusMessage('Reschedule request sent.')
      const results = await Promise.allSettled([
        refreshAppointments(lookupContact),
        listSchedules({ availableOnly: true }).then((data) => setSchedules(data.schedules || [])),
      ])
      if (results.some((result) => result.status === 'rejected')) {
        setStatusMessage('Reschedule request saved, but some details could not refresh. Load your appointment again before making another change.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      reschedulePendingRef.current = false
      setReschedulingId('')
    }
  }

  async function changeStatus(appointmentId, status) {
    setError('')
    setStatusMessage('')
    try {
      await updateAppointment(
        appointmentId,
        { status },
        { accessCode: lookupAccessCode },
      )
      setStatusMessage(status === 'confirmed' ? 'Appointment confirmed.' : 'Appointment updated.')
      await refreshAppointments(lookupContact)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleCancel(appointmentId) {
    setError('')
    setStatusMessage('')
    try {
      await cancelAppointment(appointmentId, lookupAccessCode)
      setStatusMessage('Appointment cancelled.')
      await refreshAppointments(lookupContact)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleMessageSubmit(appointment) {
    const draft = (messageDrafts[appointment.id] || '').trim()
    if (!draft || sendingMessageId) return

    setError('')
    setStatusMessage('')
    setSendingMessageId(appointment.id)
    try {
      await sendClinicMessage({
        appointment_id: appointment.id,
        sender: 'user',
        patient_name: appointment.patient_name,
        contact_number: appointment.contact_number,
        message: draft,
      }, { accessCode: lookupAccessCode })
      setMessageDrafts((current) => ({
        ...current,
        [appointment.id]: current[appointment.id]?.trim() === draft ? '' : current[appointment.id],
      }))
      setStatusMessage('Message sent to the clinic.')
      try {
        await refreshAppointments(appointment.contact_number)
      } catch {
        setStatusMessage('Message sent to the clinic. The conversation could not refresh; load the appointment again to see the latest messages.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSendingMessageId('')
    }
  }

  async function copyAccessCode() {
    try {
      await navigator.clipboard.writeText(newAccessCode)
      setStatusMessage('Access code copied.')
    } catch {
      setError('Could not copy the access code automatically. Select the code above and copy it manually.')
    }
  }

  return (
    <div className="page appointment-page patient-appointment-page">
      <header className="appointment-header">
        <div className="appointment-header__icon">
          <CalendarCheck size={24} aria-hidden="true" />
        </div>
        <div>
          <h1>Appointments</h1>
          <p>Book orthopedic care and stay connected with AIC Health Hub San Pablo.</p>
        </div>
        <button type="button" className="privacy-header-button" onClick={() => setPrivacyOpen(true)} aria-label="Privacy & Data" title="Privacy & Data"><ShieldCheck size={20} aria-hidden="true" /></button>
      </header>

      <div className="appointment-content" ref={appointmentContentRef}>
        {isLoading && (
          <div className="appointment-alert appointment-alert--info">
            <Loader2 size={16} className="spinning" aria-hidden="true" />
            Loading clinic schedule.
          </div>
        )}

        {submissionUnconfirmed && (
          <section className="booking-recovery" role="alert" ref={recoveryRef} tabIndex={-1} aria-labelledby="booking-recovery-title" aria-busy={isSaving}>
            <h2 id="booking-recovery-title">Request status not confirmed</h2>
            <p>The clinic may have saved your request, but we could not confirm the result. Do not send another request yet. If you have an access code, check My Appointments. Otherwise, contact the clinic to confirm whether your request was saved.</p>
            {['', 'busy', 'wait'].includes(submissionGuard.retryReason) ? (
              <>
                <p>Retry sends the original details and checks for the same booking. Keep this page open until the result is confirmed.</p>
                <button type="button" className="appointment-primary-btn" disabled={!submissionGuard.canRetry || isSaving} onClick={retrySubmittedBooking}>
                  {isSaving ? <Loader2 size={17} className="spinning" aria-hidden="true" /> : <RefreshCw size={17} aria-hidden="true" />}
                  {isSaving ? 'Checking request...' : submissionGuard.retryReason === 'wait' ? 'Please wait before retrying' : 'Retry original request'}
                </button>
              </>
            ) : (
              <p>The original request cannot be retried from this page. Contact the clinic before starting another request.</p>
            )}
            <a href={`tel:${PARTNER_CLINIC.phone}`}><Phone size={16} aria-hidden="true" /> Call {PARTNER_CLINIC.phoneDisplay}</a>
            <button type="button" className="booking-secondary-btn" disabled={isSaving} onClick={() => {
              if (!submissionGuard.confirmNotSaved()) return
              setSubmissionUnconfirmed(false)
              setForm((current) => ({ ...current, consent_to_data_processing: false }))
              setActiveView('book')
              setStatusMessage('You can review and send your request again. Reconfirm consent before sending.')
              window.requestAnimationFrame(() => bookingStepHeadingRef.current?.focus())
            }}>Clinic confirmed no request was saved</button>
          </section>
        )}

        {isSaving && activeView !== 'book' && (
          <div className="appointment-alert appointment-alert--info" role="status">
            <Loader2 size={16} className="spinning" aria-hidden="true" />
            {submissionStatus}
          </div>
        )}

        {!isLoading && scheduleNotice && (
          <div className="appointment-alert appointment-alert--info appointment-alert--retry" role="status">
            <span className="appointment-alert__message">
              <Loader2 size={16} className="spinning" aria-hidden="true" />
              {scheduleNotice}
            </span>
            <button type="button" onClick={retryScheduleNow}>
              <RefreshCw size={15} aria-hidden="true" />
              Retry now
            </button>
          </div>
        )}

        {error && (
          <div className="appointment-alert appointment-alert--error" role="alert" ref={errorRef} tabIndex={-1}>
            <AlertCircle size={16} aria-hidden="true" />
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="appointment-alert appointment-alert--success" role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            {statusMessage}
          </div>
        )}

        {newAccessCode && (
          <section className="patient-access-panel" aria-live="polite" ref={accessPanelRef} tabIndex={-1} aria-label="Your private appointment access code">
            <div>
              <strong>Your private appointment access code</strong>
              <p>Use this with your contact number to view, change, or message about this appointment.</p>
            </div>
            <div className="patient-access-code">
              <code>{newAccessCode}</code>
              <button type="button" onClick={copyAccessCode} title="Copy access code" aria-label="Copy access code">
                <Copy size={17} aria-hidden="true" />
              </button>
            </div>
            <p>Store it somewhere private. For security, the clinic cannot display this code again.</p>
          </section>
        )}

        <nav className="appointment-view-tabs" aria-label="Appointment views">
          <button
            className={activeView === 'book' ? 'active' : ''}
            type="button"
            onClick={() => setActiveView('book')}
            aria-current={activeView === 'book' ? 'page' : undefined}
          >
            <CalendarCheck size={18} aria-hidden="true" />
            Book a Visit
          </button>
          <button
            className={activeView === 'appointments' ? 'active' : ''}
            type="button"
            onClick={() => setActiveView('appointments')}
            aria-current={activeView === 'appointments' ? 'page' : undefined}
          >
            <ClipboardCheck size={18} aria-hidden="true" />
            My Appointments
          </button>
        </nav>

        {activeView === 'book' && (
        <section className="appointment-section booking-section">
          <div className="appointment-section__title">
            <Stethoscope size={18} aria-hidden="true" />
            <h2>Book a Visit</h2>
          </div>

          <form className="appointment-form" onSubmit={handleSubmit}>
            <fieldset className="booking-form-fields" disabled={isSaving || submissionUnconfirmed}>
            <div className="booking-scope" aria-label="Booking scope">
              <strong>Orthopedic physician consultation</strong>
              <span>AIC Health Hub San Pablo City</span>
            </div>

            <ol className="booking-stepper" aria-label="Booking progress">
              {BOOKING_STEPS.map((step, index) => (
                <li
                  className={`${index === bookingStep ? 'current' : ''} ${index < bookingStep ? 'complete' : ''}`.trim()}
                  key={step}
                  aria-current={index === bookingStep ? 'step' : undefined}
                >
                  <span>{index < bookingStep ? <CheckCircle2 size={16} aria-hidden="true" /> : index + 1}</span>
                  <strong>{step}</strong>
                </li>
              ))}
            </ol>

            <div
              className="booking-step-heading"
              ref={bookingStepHeadingRef}
              tabIndex={-1}
            >
              <span>Step {bookingStep + 1} of {BOOKING_STEPS.length}</span>
              <h3>{BOOKING_STEPS[bookingStep]}</h3>
            </div>

            {bookingStep === 0 && showChatPrefillNotice && (
              <div className="appointment-prefill-notice" role="status">
                <div>
                  <strong>Patient-reviewed chat summary added</strong>
                  <span>Review and edit the chief complaint and symptoms below before submitting.</span>
                </div>
                <button type="button" onClick={clearChatPrefill}>
                  <XCircle size={16} aria-hidden="true" /> Clear summary
                </button>
              </div>
            )}

            {bookingStep === 0 && (
            <div className="booking-step-panel">
            <label className="appointment-field">
              <span>Doctor *</span>
              <select
                value={form.doctor_id}
                onChange={(event) => setForm((current) => (
                  selectAppointmentDoctor(current, event.target.value)
                ))}
                required={doctors.length > 0}
              >
                <option value="">Select doctor</option>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name} - {doctor.specialty}
                  </option>
                ))}
              </select>
            </label>

            <div className="appointment-date-row">
              <label className="appointment-field">
                <span>Date *</span>
                <input
                  type="date"
                  min={todayValue()}
                  value={form.preferred_date}
                  onChange={(event) => setForm((current) => (
                    selectAppointmentDate(current, event.target.value)
                  ))}
                  required
                />
              </label>

            </div>
            <AppointmentTimePicker
              groups={preferredTimeGroups}
              doctors={doctors}
              value={form}
              disabled={isLoading || isSaving}
              onChange={(shift, time) => setForm((current) => selectAppointmentTime(current, shift, time))}
              formatTime={timeLabel}
              emptyMessage={isLoading ? 'Loading appointment times...' : !form.preferred_date ? 'Choose a date to see available times.' : dailyCapacityMessage(schedules, { doctorId: form.doctor_id, date: form.preferred_date }) || 'No available times for this date. Choose another date or doctor.'}
            />

            <div className="appointment-grid">
              <label className="appointment-field">
                <span>Consultation type *</span>
                <select
                  value={form.consultation_mode}
                  onChange={(event) => updateForm('consultation_mode', event.target.value)}
                  required
                >
                  <option value="face_to_face">Face-to-face</option>
                  <option value="online">Online consultation</option>
                </select>
              </label>

              <label className="appointment-field">
                <span>Appointment type *</span>
                <select
                  value={form.appointment_type}
                  onChange={(event) => setForm((current) => (
                    selectAppointmentType(current, event.target.value)
                  ))}
                  required
                >
                  <option value="new">New patient consultation</option>
                  <option value="follow_up">Follow-up appointment</option>
                </select>
              </label>
            </div>

            {form.appointment_type === 'follow_up' && (
              <label className="appointment-field">
                <span>Previous attending doctor</span>
                <input
                  type="text"
                  value={form.previous_doctor_name}
                  onChange={(event) => updateForm('previous_doctor_name', event.target.value)}
                />
              </label>
            )}

            <label className="appointment-field">
              <span>Chief complaint or reason for visit *</span>
              <input
                type="text"
                value={form.concern}
                onChange={(event) => updateForm('concern', event.target.value)}
                required
              />
            </label>

            <label className="appointment-field">
              <span>Symptoms before visit</span>
              <textarea
                value={form.symptom_description}
                onChange={(event) => updateForm('symptom_description', event.target.value)}
                rows={4}
              />
            </label>
            </div>
            )}

            {bookingStep === 1 && (
            <div className="booking-step-panel">
            <label className="appointment-field">
              <span>Full name *</span>
              <div className="appointment-input-icon">
                <User size={16} aria-hidden="true" />
                <input
                  type="text"
                  value={form.patient_name}
                  onChange={(event) => updateForm('patient_name', event.target.value)}
                  autoComplete="name"
                  pattern=".*\S\s+\S.*"
                  title="Enter at least a first and last name"
                  required
                />
              </div>
            </label>

            <div className="appointment-grid">
              <label className="appointment-field">
                <span>Date of birth *</span>
                <input
                  type="date"
                  max={todayValue()}
                  value={form.date_of_birth}
                  onChange={(event) => updateForm('date_of_birth', event.target.value)}
                  required
                />
              </label>

              <label className="appointment-field">
                <span>Gender</span>
                <select
                  value={form.gender}
                  onChange={(event) => updateForm('gender', event.target.value)}
                >
                  <option value="">Select gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                  <option value="Other">Other</option>
                </select>
              </label>
            </div>

            <label className="appointment-field">
              <span>Complete address</span>
              <textarea
                value={form.complete_address}
                onChange={(event) => updateForm('complete_address', event.target.value)}
                rows={2}
                autoComplete="street-address"
              />
            </label>

            <label className="appointment-field">
              <span>Mobile phone number *</span>
              <div className="appointment-input-icon">
                <Phone size={16} aria-hidden="true" />
                <input
                  type="tel"
                  value={form.contact_number}
                  onChange={(event) => updateForm('contact_number', event.target.value)}
                  required
                />
              </div>
            </label>

            <label className="appointment-field">
              <span>Company or workplace (optional)</span>
              <input
                type="text"
                value={form.company_name}
                onChange={(event) => updateForm('company_name', event.target.value)}
                autoComplete="organization"
              />
            </label>

            <div className="appointment-grid">
              <label className="appointment-field">
                <span>Payment or HMO</span>
                <select
                  value={form.payment_type}
                  onChange={(event) => changePaymentType(event.target.value)}
                >
                  <option value="self_pay">I will pay personally</option>
                  <option value="hmo">I have an HMO</option>
                </select>
              </label>

              {form.payment_type === 'hmo' && (
                <label className="appointment-field">
                  <span>HMO provider</span>
                  <input
                    type="text"
                    value={form.hmo_provider}
                    onChange={(event) => updateForm('hmo_provider', event.target.value)}
                  />
                </label>
              )}
            </div>

            {form.payment_type === 'hmo' && (
              <>
                <label className="appointment-field">
                  <span>HMO card number</span>
                  <input
                    type="text"
                    value={form.hmo_card_number}
                    onChange={(event) => updateForm('hmo_card_number', event.target.value)}
                  />
                </label>
                <div className="appointment-grid document-upload-grid">
                  <DocumentUploadField
                    inputKey={`${fileInputVersion}-hmo-front`}
                    label="HMO card front"
                    file={documentFiles.hmo_card_front}
                    onChange={(file) => selectDocument('hmo_card_front', file)}
                  />
                  <DocumentUploadField
                    inputKey={`${fileInputVersion}-hmo-back`}
                    label="HMO card back"
                    file={documentFiles.hmo_card_back}
                    onChange={(file) => selectDocument('hmo_card_back', file)}
                  />
                </div>
              </>
            )}

            <div className="appointment-grid document-upload-grid">
              <DocumentUploadField
                inputKey={`${fileInputVersion}-company-id`}
                label="Company ID (optional)"
                file={documentFiles.company_id}
                onChange={(file) => selectDocument('company_id', file)}
              />
              <DocumentUploadField
                inputKey={`${fileInputVersion}-doctor-referral`}
                label="Doctor referral/request (optional)"
                file={documentFiles.doctor_referral}
                onChange={(file) => selectDocument('doctor_referral', file)}
              />
            </div>

            <label className="appointment-field">
              <span>Email</span>
              <div className="appointment-input-icon">
                <Mail size={16} aria-hidden="true" />
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) => updateForm('email', event.target.value)}
                />
              </div>
            </label>
            </div>
            )}

            {bookingStep === 2 && (
            <div className="booking-step-panel">
            <div className="booking-review" aria-label="Appointment review">
              <section className="booking-review-section">
                <div className="booking-review-section__heading">
                  <CalendarCheck size={17} aria-hidden="true" />
                  <h4>Visit</h4>
                  <button type="button" onClick={() => moveToBookingStep(0)}>Edit</button>
                </div>
                <dl>
                  <div><dt>Doctor</dt><dd>{selectedDoctor?.name || 'Orthopedic specialist'}</dd></div>
                  <div><dt>Schedule</dt><dd>{dateLabel(form.preferred_date)} at {timeLabel(form.preferred_time)}</dd></div>
                  <div><dt>Consultation</dt><dd>{form.consultation_mode === 'online' ? 'Online consultation' : 'Face-to-face'}</dd></div>
                  <div><dt>Appointment</dt><dd>{form.appointment_type === 'follow_up' ? 'Follow-up appointment' : 'New patient consultation'}</dd></div>
                  {form.previous_doctor_name && (
                    <div><dt>Previous doctor</dt><dd>{form.previous_doctor_name}</dd></div>
                  )}
                  <div className="booking-review-wide"><dt>Reason for visit</dt><dd>{form.concern}</dd></div>
                  {form.symptom_description && (
                    <div className="booking-review-wide"><dt>Symptoms</dt><dd>{form.symptom_description}</dd></div>
                  )}
                </dl>
              </section>

              <section className="booking-review-section">
                <div className="booking-review-section__heading">
                  <User size={17} aria-hidden="true" />
                  <h4>Patient</h4>
                  <button type="button" onClick={() => moveToBookingStep(1)}>Edit</button>
                </div>
                <dl>
                  <div><dt>Full name</dt><dd>{form.patient_name}</dd></div>
                  <div><dt>Date of birth</dt><dd>{dateLabel(form.date_of_birth)}</dd></div>
                  <div><dt>Mobile</dt><dd>{form.contact_number}</dd></div>
                  <div><dt>Email</dt><dd>{form.email || 'Not provided'}</dd></div>
                  <div><dt>Payment</dt><dd>{form.payment_type === 'hmo' ? 'HMO' : 'Personal payment'}</dd></div>
                  {form.payment_type === 'hmo' && (
                    <div><dt>HMO provider</dt><dd>{form.hmo_provider || 'Not provided'}</dd></div>
                  )}
                  {selectedAppointmentDocuments(documentFiles, form.payment_type).length > 0 && (
                    <div className="booking-review-wide">
                      <dt>Files</dt>
                      <dd>{selectedAppointmentDocuments(documentFiles, form.payment_type).map(([, file]) => file.name).join(', ')}</dd>
                    </div>
                  )}
                </dl>
              </section>
            </div>

            <div className="privacy-notice">
              <strong>Appointment privacy notice</strong>
              <p>
                OrthoGuide collects the details in this form so AIC Health Hub San Pablo can
                review, schedule, and communicate about your orthopedic visit. Only
                authorized clinic staff and the system providers needed to operate the
                service should process it.
              </p>
              <p>
                Use your private access code to retrieve the record. Closed appointments
                are marked for staff-run retention cleanup after 12 months, not automatic
                deletion. Archiving does not erase records. Contact the clinic about
                access, correction or deletion and separate patient-record retention.
              </p>
              <button type="button" className="privacy-text-button" onClick={() => setPrivacyOpen(true)}>Read Privacy &amp; Data</button>
              <label className="privacy-consent">
                <input
                  type="checkbox"
                  checked={form.consent_to_data_processing}
                  onChange={(event) => updateForm(
                    'consent_to_data_processing',
                    event.target.checked,
                  )}
                  required
                />
                <span>I have read this notice and consent to processing my data for this appointment.</span>
              </label>
            </div>
            </div>
            )}

            {isSaving && <p className="booking-submit-progress" role="status">{submissionStatus}</p>}
            <div className="booking-step-actions">
              {bookingStep > 0 && (
                <button
                  className="booking-secondary-btn"
                  type="button"
                  onClick={() => moveToBookingStep(bookingStep - 1)}
                  disabled={isSaving}
                >
                  <ArrowLeft size={17} aria-hidden="true" />
                  Back
                </button>
              )}
              {bookingStep < BOOKING_STEPS.length - 1 ? (
                <button
                  className="appointment-primary-btn"
                  type="button"
                  onClick={() => moveToBookingStep(bookingStep + 1)}
                >
                  Continue
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              ) : (
                <button className="appointment-primary-btn" type="submit" disabled={isSaving || submissionUnconfirmed}>
                  {isSaving ? <Loader2 size={18} className="spinning" aria-hidden="true" /> : <CalendarCheck size={18} aria-hidden="true" />}
                  {isSaving ? submissionStatus.startsWith('Uploading') ? 'Uploading...' : 'Sending...' : 'Send Request'}
                </button>
              )}
            </div>
            </fieldset>
          </form>
        </section>
        )}

        {activeView === 'appointments' && (
        <section className="appointment-section status-section">
          <div className="appointment-section__title">
            <RefreshCw size={18} aria-hidden="true" />
            <h2>Status Updates</h2>
          </div>

          <div className="lookup-fields">
            <input
              type="tel"
              value={lookupContact}
              onChange={(event) => setLookupContact(event.target.value)}
              placeholder="Contact number"
              aria-label="Contact number"
              autoComplete="tel"
            />
            <div className="access-code-input">
              <KeyRound className="access-code-leading-icon" size={16} aria-hidden="true" />
              <input
                type={showLookupAccessCode ? 'text' : 'password'}
                value={lookupAccessCode}
                onChange={(event) => setLookupAccessCode(event.target.value.toUpperCase())}
                placeholder="Appointment access code"
                aria-label="Appointment access code"
                aria-describedby="appointment-access-help"
                autoComplete="off"
              />
              <button
                className="access-code-toggle"
                type="button"
                aria-label={showLookupAccessCode ? 'Hide appointment access code' : 'Show appointment access code'}
                aria-pressed={showLookupAccessCode}
                onClick={() => setShowLookupAccessCode((current) => !current)}
              >
                {showLookupAccessCode ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </div>
            <button
              type="button"
              aria-busy={isLookupLoading}
              disabled={isLookupLoading}
              onClick={handleAppointmentLookup}
            >
              {isLookupLoading
                ? <Loader2 size={17} className="spinning" aria-hidden="true" />
                : <RefreshCw size={17} aria-hidden="true" />}
              <span>{isLookupLoading ? 'Loading...' : 'Load appointment'}</span>
            </button>
          </div>
          <p className="appointment-recovery-help" id="appointment-access-help">
            Lost your access code? It cannot be shown again here. <Link to="/map">Contact the clinic</Link> for help with your appointment after identity verification.
          </p>

          <div className="appointment-list">
            {appointments.length === 0 ? (
              <p className="appointment-empty">No appointment records loaded.</p>
            ) : (
              appointments.map((appointment) => (
                <article className="appointment-card" key={appointment.id}>
                  <div className="appointment-card__top">
                    <div>
                      <h3>{appointment.concern}</h3>
                      <p>{appointment.doctor_name || 'Orthopedic specialist'}</p>
                    </div>
                    <span className={`status-pill status-pill--${appointment.status}`}>
                      {STATUS_LABELS[appointment.status] || appointment.status}
                    </span>
                  </div>

                  <div className="appointment-meta">
                    <span><CalendarDays size={15} aria-hidden="true" /> {dateLabel(appointment.preferred_date)}</span>
                    <span><Clock3 size={15} aria-hidden="true" /> {timeLabel(appointment.preferred_time)}</span>
                    <span><Phone size={15} aria-hidden="true" /> {appointment.contact_number}</span>
                  </div>

                  <AppointmentReminder appointment={appointment} />

                  {appointment.symptom_description && (
                    <p className="appointment-note">{appointment.symptom_description}</p>
                  )}

                  {appointment.attachment_url && (
                    <a className="appointment-link" href={appointment.attachment_url} target="_blank" rel="noreferrer">
                      <LinkIcon size={15} aria-hidden="true" />
                      Attached reference
                    </a>
                  )}

                  {(documentsByAppointment[appointment.id] || []).length > 0 && (
                    <div className="appointment-documents">
                      <strong>Uploaded documents</strong>
                      {(documentsByAppointment[appointment.id] || []).map((document) => (
                        <a
                          className="appointment-link"
                          href={document.signed_url}
                          key={document.id}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <FileText size={15} aria-hidden="true" />
                          {document.label}
                        </a>
                      ))}
                    </div>
                  )}

                  {appointment.clinic_reply && (
                    <div className="clinic-reply">
                      <strong>Clinic reply</strong>
                      <p>{appointment.clinic_reply}</p>
                    </div>
                  )}

                  {editingAppointmentId === appointment.id ? (
                    <div className="reschedule-box">
                      <select
                        aria-label="Doctor"
                        disabled={Boolean(reschedulingId)}
                        value={rescheduleForm.doctor_id}
                        onChange={(event) => setRescheduleForm((current) => ({
                          ...current,
                          doctor_id: event.target.value,
                          schedule_id: '',
                          preferred_time: '',
                        }))}
                      >
                        <option value="">Select doctor</option>
                        {doctors.map((doctor) => (
                          <option key={doctor.id} value={doctor.id}>
                            {doctor.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        aria-label="Appointment date"
                        disabled={Boolean(reschedulingId)}
                        min={todayValue()}
                        value={rescheduleForm.preferred_date}
                        onChange={(event) => setRescheduleForm((current) => ({
                          ...current,
                          preferred_date: event.target.value,
                          schedule_id: '',
                          preferred_time: '',
                        }))}
                      />
                      <AppointmentTimePicker
                        groups={rescheduleTimeGroups}
                        doctors={doctors}
                        value={rescheduleForm}
                        disabled={Boolean(reschedulingId)}
                        onChange={(shift, time) => setRescheduleForm((current) => selectAppointmentTime(current, shift, time))}
                        formatTime={timeLabel}
                        emptyMessage={!rescheduleForm.preferred_date ? 'Choose a date to see available times.' : dailyCapacityMessage(schedules, { doctorId: rescheduleForm.doctor_id, date: rescheduleForm.preferred_date }) || 'No available times for this date. Choose another date or doctor.'}
                      />
                      <div className="appointment-actions">
                        <button type="button" disabled={Boolean(reschedulingId)} aria-busy={reschedulingId === appointment.id} onClick={() => saveReschedule(appointment.id)}>
                          {reschedulingId === appointment.id ? <Loader2 size={16} className="spinning" aria-hidden="true" /> : <CalendarCheck size={16} aria-hidden="true" />}
                          {reschedulingId === appointment.id ? 'Saving...' : 'Save'}
                        </button>
                        <button type="button" disabled={Boolean(reschedulingId)} onClick={() => setEditingAppointmentId('')}>
                          <XCircle size={16} aria-hidden="true" />
                          Close
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="appointment-actions">
                      {['approved', 'confirmed'].includes(appointment.status) && (
                        <button type="button" onClick={() => {
                          downloadCalendarReminder(appointment)
                          setStatusMessage('Calendar reminder downloaded. Open the file to add it to your device calendar.')
                        }}>
                          <CalendarPlus size={16} aria-hidden="true" />
                          Add to calendar
                        </button>
                      )}
                      {appointment.status === 'approved' && (
                        <button type="button" onClick={() => changeStatus(appointment.id, 'confirmed')}>
                          <CheckCircle2 size={16} aria-hidden="true" />
                          Confirm
                        </button>
                      )}
                      {!['cancelled', 'completed', 'declined'].includes(appointment.status) && (
                        <>
                          <button type="button" onClick={() => startReschedule(appointment)}>
                            <CalendarDays size={16} aria-hidden="true" />
                            Reschedule
                          </button>
                          <button type="button" onClick={() => handleCancel(appointment.id)}>
                            <XCircle size={16} aria-hidden="true" />
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  <div
                    className="message-thread"
                    role="log"
                    aria-label="Appointment conversation"
                    aria-live="polite"
                    aria-relevant="additions text"
                    ref={(element) => {
                      messageThreadRefs.current[appointment.id] = element
                    }}
                  >
                    {(messagesByAppointment[appointment.id] || []).map((message) => (
                      <div
                        className={`thread-message thread-message--${message.sender}`}
                        key={message.id}
                      >
                        <div className="thread-message__meta">
                          <span>{message.sender === 'clinic' ? 'Clinic' : 'You'}</span>
                          <time dateTime={message.created_at}>{messageTimeLabel(message.created_at)}</time>
                        </div>
                        <p>{message.message}</p>
                      </div>
                    ))}
                  </div>

                  <div className="message-compose">
                    <MessageSquare size={17} aria-hidden="true" />
                    <input
                      type="text"
                      value={messageDrafts[appointment.id] || ''}
                      onChange={(event) => setMessageDrafts((current) => ({
                        ...current,
                        [appointment.id]: event.target.value,
                      }))}
                      placeholder="Message the clinic"
                      aria-label="Message the clinic"
                    />
                    <button
                      type="button"
                      aria-label="Send message to clinic"
                      aria-busy={sendingMessageId === appointment.id}
                      disabled={Boolean(sendingMessageId) || !(messageDrafts[appointment.id] || '').trim()}
                      onClick={() => handleMessageSubmit(appointment)}
                    >
                      {sendingMessageId === appointment.id
                        ? <Loader2 size={16} className="spinning" aria-hidden="true" />
                        : <Send size={16} aria-hidden="true" />}
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
        )}
      </div>
      <PrivacyDialog open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  )
}

export default Appointments
