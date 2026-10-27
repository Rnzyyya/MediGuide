import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  Archive,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock3,
  Eye,
  EyeOff,
  FileText,
  Hourglass,
  LockKeyhole,
  LogIn,
  LogOut,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react'
import {
  archiveAppointment,
  archiveDoctor,
  archiveSchedule,
  cleanupExpiredAppointmentData,
  previewRetentionCleanup,
  createDoctor,
  createSchedule,
  deleteAppointment,
  deleteDoctor,
  deletePatient,
  deleteSchedule,
  listAppointments,
  listClinicStaff,
  listDoctorCandidates,
  listDoctors,
  listPatients,
  listSchedules,
  restoreAppointment,
  restoreDoctor,
  restorePatient,
  restoreSchedule,
  sendClinicMessage,
  checkPendingClinicReply,
  getClinicReplyActorId,
  updateAppointment,
  updateDoctor,
  updateSchedule,
} from '../services/appointmentService'
import {
  clearAdminSession,
  cancelClinicMfa,
  completeConfirmedStaffSignup,
  completeClinicInvite,
  getAdminSession,
  getClinicInviteSession,
  getClinicSignupSession,
  getPasswordRecoveryToken,
  isAdminAuthConfigured,
  requestClinicAdminPasswordReset,
  refreshAdminIdentity,
  registerClinicStaff,
  signInClinicAdmin,
  signOutClinicAdmin,
  subscribeToAdminSession,
  updateClinicAdminPassword,
} from '../services/adminAuth'
import ClinicCalendar from './ClinicCalendar'
import ClinicMfa from './ClinicMfa'
import { saveAdminSession } from '../services/adminSessionStore'
import { collectCalendarAppointments, collectCalendarSchedules } from '../services/calendarPaging'
import ClinicPatients from './ClinicPatients'
import ClinicStaff from './ClinicStaff'
import ChatbotInsights from './ChatbotInsights'
import ArchivedStaff from './ArchivedStaff'
import DeleteRecordDialog from './DeleteRecordDialog'
import RetentionCleanupDialog from './RetentionCleanupDialog'
import { doctorAccountStatus } from '../services/doctorAccountStatus'
import { getWorkspaceFeedback } from '../services/workspaceFeedback'
import { applyClinicShiftPreset, ORTHOPEDIC_CLINIC_HOURS } from '../services/clinicSchedule'
import { dailyPatientLimitError, doctorDayCapacity, MAX_DAILY_PATIENTS, shiftTimeError } from '../services/appointmentForm'
import { getAdminWorkspacePath, getAllowedAdminSections, normalizeAdminRole } from '../services/adminAccess'
import { useViewScope } from '../hooks/useViewScope'
import { useMutationGate } from '../hooks/useMutationGate'
import { staffWriteRecovery } from '../services/staffWriteRecovery'
import StaffWriteRecoveryNotice from './StaffWriteRecoveryNotice'
import './appointments.css'

const APPOINTMENT_STATUS_OPTIONS = [
  { value: '', label: 'All active appointments' },
  { value: 'approved', label: 'Approved' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed' },
]

const APPOINTMENT_RECORD_STATUSES = new Set(['approved', 'confirmed', 'completed'])
const DOCTOR_SPECIALTIES = ['Physician', 'Orthopedic Specialist']
const INITIAL_ARCHIVE_PAGES = { patients: 1, appointments: 1, doctors: 1, schedules: 1 }
const ARCHIVE_CATEGORIES = [
  { id: 'appointments', label: 'Appointments' },
  { id: 'schedules', label: 'Availability' },
  { id: 'patients', label: 'Patients' },
  { id: 'doctors', label: 'Doctors' },
  { id: 'staff', label: 'Staff' },
]
const WORKSPACE_STATUS_DISMISS_MS = 5000

function ArchivePagination({ label, page, hasMore, loading, onPageChange }) {
  if (page === 1 && !hasMore) return null
  return (
    <nav className="admin-pagination" aria-label={`${label} archive pages`}>
      <button className="admin-action-btn" type="button" disabled={loading || page === 1} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft size={16} aria-hidden="true" /> Previous
      </button>
      <span aria-live="polite">Page {page}</span>
      <button className="admin-action-btn" type="button" disabled={loading || !hasMore} onClick={() => onPageChange(page + 1)}>
        Next <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  )
}

const STATUS_LABELS = {
  pending: 'Pending',
  approved: 'Approved',
  confirmed: 'Confirmed',
  completed: 'Completed',
  declined: 'Declined',
  cancelled: 'Cancelled',
}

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

function retryTimeLabel(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return minutes > 0
    ? `${minutes}:${String(seconds).padStart(2, '0')}`
    : `${seconds}s`
}

function sortMessages(messages) {
  return [...messages].sort((first, second) => {
    const firstTime = new Date(first.created_at || 0).getTime()
    const secondTime = new Date(second.created_at || 0).getTime()
    return firstTime - secondTime || String(first.id).localeCompare(String(second.id))
  })
}

function PasswordInput({ value, onChange, visible, onToggle, autoComplete }) {
  return (
    <div className="password-input">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        minLength={8}
        required
      />
      <button
        type="button"
        onClick={onToggle}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
      </button>
    </div>
  )
}

function ClinicAdmin({ portalMode = 'staff' }) {
  const [adminSession, setAdminSession] = useState(getAdminSession)
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [registrationForm, setRegistrationForm] = useState({ fullName: '', email: '', password: '', confirmation: '' })
  const [authMode, setAuthMode] = useState('signin')
  const [recoveryToken, setRecoveryToken] = useState(getPasswordRecoveryToken)
  const [inviteSession, setInviteSession] = useState(getClinicInviteSession)
  const [signupSession, setSignupSession] = useState(getClinicSignupSession)
  const [resetForm, setResetForm] = useState({ password: '', confirmation: '' })
  const [inviteForm, setInviteForm] = useState({ fullName: '', password: '', confirmation: '' })
  const [visiblePasswords, setVisiblePasswords] = useState({})
  const [pendingProfile, setPendingProfile] = useState(null)
  const [pendingMfa, setPendingMfa] = useState(null)
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const [loginRetrySeconds, setLoginRetrySeconds] = useState(0)
  const [doctors, setDoctors] = useState([])
  const [doctorCandidates, setDoctorCandidates] = useState([])
  const [doctorStaff, setDoctorStaff] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [schedules, setSchedules] = useState([])
  const [calendarSchedules, setCalendarSchedules] = useState([])
  const [archivedAppointments, setArchivedAppointments] = useState([])
  const [archivedPatients, setArchivedPatients] = useState([])
  const [archivedDoctors, setArchivedDoctors] = useState([])
  const [archivedSchedules, setArchivedSchedules] = useState([])
  const [archivePages, setArchivePages] = useState(INITIAL_ARCHIVE_PAGES)
  const [archiveHasMore, setArchiveHasMore] = useState({})
  const [messagesByAppointment, setMessagesByAppointment] = useState({})
  const [documentsByAppointment, setDocumentsByAppointment] = useState({})
  const [expandedThreads, setExpandedThreads] = useState({})
  const [statusFilter, setStatusFilter] = useState('')
  const [listPageState, setListPageState] = useState({ section: '', status: '', page: 1 })
  const [hasMoreAppointments, setHasMoreAppointments] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState(() => todayValue().slice(0, 7))
  const loadGeneration = useRef(0)
  const [replyDrafts, setReplyDrafts] = useState({})
  const [appointmentEdits, setAppointmentEdits] = useState({})
  const [appointmentAction, setAppointmentAction] = useState(null)
  const messageThreadRefs = useRef({})
  const [doctorForm, setDoctorForm] = useState({
    staff_user_id: '',
    specialty: 'Orthopedic Specialist',
    phone: '',
    daily_patient_limit: MAX_DAILY_PATIENTS,
  })
  const [doctorEdits, setDoctorEdits] = useState({})
  const [scheduleForm, setScheduleForm] = useState({
    doctor_id: '',
    schedule_date: todayValue(),
    start_time: '09:00',
    end_time: '10:00',
    slot_label: 'Consultation slot',
    is_available: true,
  })
  const [shiftNotice, setShiftNotice] = useState(null)
  const shiftEndRef = useRef(null)
  const [isLoading, setIsLoading] = useState(Boolean(adminSession))
  const [isSaving, setIsSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [isCleaningRetention, setIsCleaningRetention] = useState(false)
  const [retentionPreview, setRetentionPreview] = useState(null)
  const retentionPendingRef = useRef(false)
  const retentionTriggerRef = useRef(null)
  const retentionGeneration = useRef(0)
  const [statusMessage, publishStatusMessage] = useState('')
  const [error, publishError] = useState('')
  const adminRole = normalizeAdminRole(adminSession)
  const allowedSections = useMemo(() => getAllowedAdminSections(adminSession), [adminSession])
  const requestedSection = searchParams.get('section') || 'appointments'
  const activeTab = allowedSections.some((section) => section.id === requestedSection)
    ? requestedSection
    : allowedSections[0]?.id || 'appointments'
  const archiveCategories = ARCHIVE_CATEGORIES.filter(category => category.id !== 'staff' || adminRole === 'super_admin')
  const requestedArchiveGroup = searchParams.get('archive') || 'appointments'
  const archiveGroup = archiveCategories.some(category => category.id === requestedArchiveGroup) ? requestedArchiveGroup : 'appointments'
  const workspaceView = activeTab === 'archive' ? `archive:${archiveGroup}` : activeTab
  const viewScope = useViewScope(workspaceView, adminSession)
  const setStatusMessage = useMemo(() => viewScope.guard(publishStatusMessage), [viewScope])
  const setError = useMemo(() => viewScope.guard(publishError), [viewScope])
  const previousActiveTab = useRef(activeTab)
  const workspaceContentRef = useRef(null)
  const archiveTabRefs = useRef({})
  const { pending: mutationPending, guard: guardStaffMutation } = useMutationGate()
  const workspaceFeedback = getWorkspaceFeedback({ error, mutationPending, isLoading: isLoading && activeTab !== 'archive', statusMessage })
  const writeRecovery = useSyncExternalStore(staffWriteRecovery.subscribe, staffWriteRecovery.getSnapshot, staffWriteRecovery.getSnapshot)
  const writeBlocked = writeRecovery.status === 'uncertain'
  const [workspaceRevision, setWorkspaceRevision] = useState(0)
  const [replyCheckPending, setReplyCheckPending] = useState(false)
  const [replyCheckNotice, setReplyCheckNotice] = useState('')
  const replyCheckPendingRef = useRef(false)

  function clearWorkspaceDrafts(message) {
    setReplyDrafts({})
    setAppointmentEdits({})
    setDoctorEdits({})
    setDoctorForm({ staff_user_id: '', specialty: 'Orthopedic Specialist', phone: '' })
    setScheduleForm((current) => ({ ...current, schedule_date: todayValue(), start_time: '09:00', end_time: '10:00' }))
    setShiftNotice(null)
    setDeleteTarget(null)
    setRetentionPreview(null)
    setWorkspaceRevision((current) => current + 1)
    setError('')
    setStatusMessage(message)
    workspaceContentRef.current?.focus({ preventScroll: true })
    loadAdminData()
  }
  function acknowledgeStaffWrite(confirmation) {
    if (mutationPending || replyCheckPendingRef.current || !staffWriteRecovery.acknowledge(confirmation)) return
    clearWorkspaceDrafts('Verification acknowledged. Unsent drafts cleared; nothing was resent.')
  }
  async function checkEarlierReply() {
    if (mutationPending || replyCheckPendingRef.current) return
    replyCheckPendingRef.current = true
    setReplyCheckPending(true)
    setReplyCheckNotice('')
    try {
      await checkPendingClinicReply()
      clearWorkspaceDrafts('Earlier reply confirmed saved. Unsent drafts cleared; nothing was resent.')
    } catch (err) {
      if (viewScope.isCurrent()) setReplyCheckNotice(err.message)
    } finally {
      replyCheckPendingRef.current = false
      setReplyCheckPending(false)
    }
  }
  useEffect(() => { setReplyCheckNotice('') }, [activeTab, adminSession, writeBlocked])
  useEffect(() => { retentionGeneration.current += 1; setRetentionPreview(null) }, [activeTab, adminSession])
  useEffect(() => { setShiftNotice(null) }, [activeTab])
  useEffect(() => {
    if (shiftNotice?.type !== 'success') return
    const timer = window.setTimeout(() => setShiftNotice(null), 5000)
    return () => window.clearTimeout(timer)
  }, [shiftNotice])
  const listPage = listPageState.section === activeTab && listPageState.status === statusFilter
    ? listPageState.page
    : 1

  function changeCalendarMonth(nextMonth) {
    loadGeneration.current += 1
    setAppointments([])
    setCalendarSchedules([])
    setIsLoading(true)
    setCalendarMonth(nextMonth)
  }

  function changeListPage(nextPage, nextStatus = statusFilter) {
    loadGeneration.current += 1
    setAppointments([])
    setMessagesByAppointment({})
    setDocumentsByAppointment({})
    setIsLoading(true)
    setListPageState({ section: activeTab, status: nextStatus, page: nextPage })
  }

  function changeArchivePage(group, nextPage) {
    loadGeneration.current += 1
    setIsLoading(true)
    if (group === 'patients') setArchivedPatients([])
    if (group === 'appointments') setArchivedAppointments([])
    if (group === 'doctors') setArchivedDoctors([])
    if (group === 'schedules') setArchivedSchedules([])
    setArchivePages((current) => ({ ...current, [group]: nextPage }))
    workspaceContentRef.current?.scrollTo({ top: 0, behavior: 'instant' })
  }

  function changeArchiveGroup(group) {
    if (group === archiveGroup || !archiveCategories.some(category => category.id === group)) return
    loadGeneration.current += 1
    setIsLoading(group !== 'staff')
    setArchivedAppointments([])
    setArchivedPatients([])
    setArchivedDoctors([])
    setArchivedSchedules([])
    const next = new URLSearchParams(searchParams)
    next.set('archive', group)
    setSearchParams(next)
  }

  function handleArchiveTabKey(event, index) {
    const last = archiveCategories.length - 1
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? last
      : event.key === 'ArrowRight' ? (index + 1) % archiveCategories.length
        : event.key === 'ArrowLeft' ? (index + last) % archiveCategories.length : null
    if (nextIndex === null) return
    event.preventDefault()
    const group = archiveCategories[nextIndex].id
    changeArchiveGroup(group)
    archiveTabRefs.current[group]?.focus()
  }

  useEffect(() => {
    if (!adminSession) return
    const workspacePath = getAdminWorkspacePath(adminSession)
    if (
      (portalMode === 'super_admin' && adminRole !== 'super_admin')
      || (portalMode !== 'super_admin' && adminRole === 'super_admin')
    ) {
      navigate(`${workspacePath}?section=${activeTab}`, { replace: true })
    }
  }, [activeTab, adminRole, adminSession, navigate, portalMode])

  useEffect(() => {
    if (!signupSession?.accessToken) return
    let cancelled = false
    setIsAuthenticating(true)
    setError('')
    completeConfirmedStaffSignup(signupSession.accessToken)
      .then((result) => {
        if (cancelled) return
        setPendingProfile({
          full_name: result.request?.full_name || result.user?.user_metadata?.full_name,
          email: result.request?.email || result.user?.email,
        })
        setSignupSession(null)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setIsAuthenticating(false)
      })
    return () => { cancelled = true }
  }, [signupSession])

  useEffect(() => {
    if (adminSession && requestedSection !== activeTab) {
      setSearchParams({ section: activeTab }, { replace: true })
    }
  }, [activeTab, adminSession, requestedSection, setSearchParams])

  useEffect(() => {
    if (!adminSession) {
      previousActiveTab.current = activeTab
      return
    }
    if (previousActiveTab.current !== activeTab) {
      previousActiveTab.current = activeTab
      setStatusMessage('')
      setError('')
      workspaceContentRef.current?.scrollTo({ top: 0, behavior: 'instant' })
      workspaceContentRef.current?.focus({ preventScroll: true })
    }
  }, [activeTab, adminSession])

  useEffect(() => {
    if (activeTab !== 'archive') return
    setStatusMessage('')
    setError('')
    setDeleteTarget(null)
    workspaceContentRef.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [activeTab, archiveGroup, adminSession])

  useEffect(() => {
    if (!adminSession || !statusMessage || mutationPending || isLoading) return undefined
    const timeoutId = window.setTimeout(() => {
      setStatusMessage('')
    }, WORKSPACE_STATUS_DISMISS_MS)
    return () => window.clearTimeout(timeoutId)
  }, [adminSession, statusMessage, mutationPending, isLoading])

  useEffect(() => {
    if (loginRetrySeconds <= 0) return undefined
    const timeoutId = window.setTimeout(() => {
      setLoginRetrySeconds((current) => Math.max(0, current - 1))
    }, 1000)
    return () => window.clearTimeout(timeoutId)
  }, [loginRetrySeconds])

  useEffect(() => subscribeToAdminSession(session => {
    setAdminSession(session)
    if (!session) clearClinicWorkspaceData()
  }), [])

  useEffect(() => {
    if (adminSession && activeTab === 'insights') {
      setIsLoading(false)
      setError('')
    } else if (adminSession) {
      loadAdminData()
    } else {
      setIsLoading(false)
    }
  }, [statusFilter, activeTab, archiveGroup, adminSession, calendarMonth, listPage, archivePages])

  useEffect(() => {
    if (adminSession && !adminSession.admin) {
      let cancelled = false
      refreshAdminIdentity()
        .then((session) => {
          if (!cancelled && session) setAdminSession(session)
        })
        .catch(() => {})
      return () => { cancelled = true }
    }
  }, [adminSession])

  useEffect(() => {
    if (!scheduleForm.doctor_id && doctors.length > 0) {
      setScheduleForm((current) => ({ ...current, doctor_id: doctors[0].id }))
    }
  }, [doctors, scheduleForm.doctor_id])

  useEffect(() => {
    Object.values(messageThreadRefs.current).forEach((thread) => {
      if (thread) thread.scrollTop = thread.scrollHeight
    })
  }, [messagesByAppointment, expandedThreads])

  const sortedSchedules = useMemo(() => {
    return [...schedules].sort((a, b) => {
      const first = `${a.schedule_date} ${a.start_time}`
      const second = `${b.schedule_date} ${b.start_time}`
      return first.localeCompare(second)
    })
  }, [schedules])

  async function handleAdminLogin(event) {
    event.preventDefault()
    if (loginRetrySeconds > 0) return
    setIsAuthenticating(true)
    setError('')
    setStatusMessage('')

    try {
      const session = await signInClinicAdmin(
        loginForm.email.trim(),
        loginForm.password,
      )
      setLoginForm({ email: '', password: '' })
      if (session.pending) {
        setPendingProfile(session.user)
        return
      }
      if (session.mfaRequired) {
        setPendingMfa(session.session)
        return
      }
      setAdminSession(session)
    } catch (err) {
      if (err.status === 429) {
        const retrySeconds = Math.max(1, err.retryAfterSeconds || 60)
        setLoginRetrySeconds(retrySeconds)
        setError('Too many unsuccessful sign-in attempts. Wait for the countdown before trying again.')
      } else {
        setError(err.message)
      }
    } finally {
      setIsAuthenticating(false)
    }
  }

  async function handleStaffRegistration(event) {
    event.preventDefault()
    setError('')
    setStatusMessage('')
    const fullName = registrationForm.fullName.trim()
    if (fullName.split(/\s+/).length < 2) {
      setError('Enter your complete name, including at least first and last name.')
      return
    }
    if (registrationForm.password.length < 8) {
      setError('Use at least 8 characters for the password.')
      return
    }
    if (registrationForm.password !== registrationForm.confirmation) {
      setError('The passwords do not match.')
      return
    }

    setIsAuthenticating(true)
    try {
      const result = await registerClinicStaff({
        email: registrationForm.email.trim(),
        fullName,
        password: registrationForm.password,
      })
      setRegistrationForm({ fullName: '', email: '', password: '', confirmation: '' })
      if (result.confirmationRequired) {
        setAuthMode('signin')
        setStatusMessage('Check your email to verify the account. After verification, your access request will be sent for super-admin approval.')
      } else {
        setPendingProfile({ full_name: result.request?.full_name || fullName, email: result.request?.email })
      }
    } catch (err) {
      setError(err.status === 429
        ? 'Too many registration emails were requested. Please wait before trying again or ask the system administrator to configure custom SMTP.'
        : err.message)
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

  async function handleInviteCompletion(event) {
    event.preventDefault()
    setError('')
    setStatusMessage('')
    if (inviteForm.fullName.trim().length < 2) {
      setError('Enter the staff member\'s full name.')
      return
    }
    if (inviteForm.password.length < 8) {
      setError('Use at least 8 characters for the password.')
      return
    }
    if (inviteForm.password !== inviteForm.confirmation) {
      setError('The passwords do not match.')
      return
    }

    setIsAuthenticating(true)
    try {
      const result = await completeClinicInvite(inviteSession.accessToken, {
        fullName: inviteForm.fullName.trim(),
        password: inviteForm.password,
      })
      setPendingProfile({
        full_name: result.request?.full_name || inviteForm.fullName.trim(),
        email: result.request?.email || result.user?.email,
      })
      setInviteSession(null)
      setInviteForm({ fullName: '', password: '', confirmation: '' })
    } catch (err) {
      setError(err.message)
    } finally {
      setIsAuthenticating(false)
    }
  }

  function togglePassword(field) {
    setVisiblePasswords((current) => ({ ...current, [field]: !current[field] }))
  }

  function clearClinicWorkspaceData() {
    loadGeneration.current += 1
    setAppointments([])
    setArchivedAppointments([])
    setArchivedPatients([])
    setArchivedDoctors([])
    setArchivedSchedules([])
    setArchivePages(INITIAL_ARCHIVE_PAGES)
    setArchiveHasMore({})
    setDoctors([])
    setDoctorCandidates([])
    setDoctorStaff(null)
    setSchedules([])
    setCalendarSchedules([])
    setMessagesByAppointment({})
    setDocumentsByAppointment({})
    setReplyDrafts({})
    setExpandedThreads({})
    setAppointmentEdits({})
    setHasMoreAppointments(false)
  }

  async function handleAdminLogout() {
    clearClinicWorkspaceData()
    setAdminSession(null)
    setStatusMessage('')
    setError('')
    await signOutClinicAdmin()
  }

  async function loadAdminData() {
    if (!viewScope.isCurrent()) return
    const generation = ++loadGeneration.current
    const isCurrentLoad = () => viewScope.isCurrent() && generation === loadGeneration.current
    setIsLoading(true)
    setError('')
    try {
      if (activeTab === 'archive') {
        if (archiveGroup === 'staff') return
        const page = archivePages[archiveGroup]
        const loaders = {
          appointments: () => listAppointments({ admin: true, archived: true, page }),
          doctors: () => listDoctors({ admin: true, archived: true, page }),
          schedules: () => listSchedules({ admin: true, archived: true, page }),
          patients: () => listPatients({ archived: true, page }),
        }
        const setters = { appointments: setArchivedAppointments, doctors: setArchivedDoctors, schedules: setArchivedSchedules, patients: setArchivedPatients }
        setters[archiveGroup]([])
        const data = await loaders[archiveGroup]()
        if (!isCurrentLoad()) return
        const records = data[archiveGroup]
        const hasMore = archiveGroup === 'patients'
          ? data.pagination?.page < data.pagination?.pages : data.has_more
        const validPagination = archiveGroup !== 'patients'
          || (Number.isInteger(data.pagination?.page) && Number.isInteger(data.pagination?.pages)
            && data.pagination.page === page && data.pagination.pages >= 1)
        if (!Array.isArray(records) || typeof hasMore !== 'boolean' || !validPagination) {
          throw new Error('The clinic service needs an update before it can show all archived records.')
        }
        if (page > 1 && records.length === 0) {
          changeArchivePage(archiveGroup, page - 1)
          return
        }
        setters[archiveGroup](records)
        setArchiveHasMore(current => ({ ...current, [archiveGroup]: hasMore }))
        return
      }

      if (['requests', 'appointments'].includes(activeTab)) {
        setAppointments([])
        const [doctorData, appointmentData] = await Promise.all([
          listDoctors({ admin: true }),
          listAppointments({
            admin: true,
            view: activeTab,
            page: listPage,
            status: activeTab === 'appointments' ? statusFilter : '',
          }),
        ])
        if (!isCurrentLoad()) return
        if (
          !Array.isArray(appointmentData.appointments)
          || !Array.isArray(appointmentData.messages)
          || !Array.isArray(appointmentData.documents)
          || typeof appointmentData.has_more !== 'boolean'
        ) {
          throw new Error('The clinic service needs an update before it can show all records.')
        }
        const nextAppointments = appointmentData.appointments
        if (listPage > 1 && nextAppointments.length === 0) {
          changeListPage(listPage - 1)
          return
        }
        setDoctors(doctorData.doctors || [])
        setAppointments(nextAppointments)
        setHasMoreAppointments(appointmentData.has_more)

        const nextMessages = {}
        nextAppointments.forEach((appointment) => {
          nextMessages[appointment.id] = []
        })
        const clinicMessages = appointmentData.messages
        clinicMessages.forEach((message) => {
          if (message.appointment_id && nextMessages[message.appointment_id]) {
            nextMessages[message.appointment_id].push(message)
          }
        })
        Object.keys(nextMessages).forEach((appointmentId) => {
          nextMessages[appointmentId] = sortMessages(nextMessages[appointmentId])
        })
        setMessagesByAppointment(nextMessages)
        const nextDocuments = {}
        nextAppointments.forEach((appointment) => {
          nextDocuments[appointment.id] = []
        })
        appointmentData.documents.forEach((document) => {
          if (nextDocuments[document.appointment_id]) {
            nextDocuments[document.appointment_id].push(document)
          }
        })
        setDocumentsByAppointment(nextDocuments)
        return
      }

      if (activeTab === 'calendar') {
        setAppointments([])
        setCalendarSchedules([])
        const [monthAppointments, monthSchedules] = await Promise.all([
          collectCalendarAppointments((page) => listAppointments({ admin: true, month: calendarMonth, page })),
          collectCalendarSchedules((page) => listSchedules({ admin: true, month: calendarMonth, page })),
        ])
        if (isCurrentLoad()) {
          setAppointments(monthAppointments)
          setCalendarSchedules(monthSchedules)
        }
        return
      }

      if (activeTab === 'doctors') {
        setDoctorStaff(null)
        const [doctorData, scheduleData, candidateData, staffData] = await Promise.all([
          listDoctors({ admin: true }),
          listSchedules({ admin: true }),
          listDoctorCandidates(),
          adminRole === 'super_admin' ? listClinicStaff().catch(() => null) : Promise.resolve(null),
        ])
        if (!isCurrentLoad()) return
        setDoctors(doctorData.doctors || [])
        setSchedules(scheduleData.schedules || [])
        setDoctorCandidates(candidateData.candidates || [])
        setDoctorStaff(staffData?.staff ?? null)
        return
      }

      if (['patients', 'staff'].includes(activeTab)) {
        const doctorData = await listDoctors({ admin: true })
        if (!isCurrentLoad()) return
        setDoctors(doctorData.doctors || [])
        return
      }
    } catch (err) {
      if (!isCurrentLoad()) return
      if (err.status === 401) {
        clearAdminSession()
        clearClinicWorkspaceData()
        setAdminSession(null)
      }
      setError(err.message)
    } finally {
      if (isCurrentLoad()) setIsLoading(false)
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
    if (appointmentAction?.appointmentId) return

    const previousStatus = appointments.find((appointment) => appointment.id === appointmentId)?.status
    setError('')
    setStatusMessage('')
    setAppointmentAction({ appointmentId, status })
    setAppointments((current) => current.map((appointment) => (
      appointment.id === appointmentId ? { ...appointment, status } : appointment
    )))

    try {
      await updateAppointment(appointmentId, { status }, { admin: true })
      if (!viewScope.isCurrent()) return
      setStatusMessage(`Appointment marked as ${STATUS_LABELS[status].toLowerCase()}.`)

      const movedOffPage = (
        (activeTab === 'requests' && APPOINTMENT_RECORD_STATUSES.has(status))
        || (activeTab === 'appointments' && !APPOINTMENT_RECORD_STATUSES.has(status))
        || (statusFilter && statusFilter !== status)
      )
      if (movedOffPage) {
        setAppointments((current) => current.filter((appointment) => appointment.id !== appointmentId))
        await loadAdminData()
      }
    } catch (err) {
      if (!viewScope.isCurrent()) return
      if (err.staffWriteUncertain) {
        setError(err.message)
        await loadAdminData()
        return
      }
      setAppointments((current) => current.map((appointment) => (
        appointment.id === appointmentId
          ? { ...appointment, status: previousStatus }
          : appointment
      )))
      setError(err.message)
    } finally {
      setAppointmentAction(null)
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
      if (!viewScope.isCurrent()) return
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
      await sendClinicMessage({
        appointment_id: appointment.id,
        sender: 'clinic',
        message: reply,
      }, { admin: true })
      if (!viewScope.isCurrent()) return
      setReplyDrafts((current) => ({ ...current, [appointment.id]: '' }))
      setStatusMessage('Clinic reply sent.')
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleScheduleSubmit(event) {
    event.preventDefault()
    if (isSaving) return
    const validation = shiftTimeError(scheduleForm.start_time, scheduleForm.end_time)
    if (validation) {
      setShiftNotice({ type: 'error', message: validation })
      shiftEndRef.current?.focus()
      return
    }
    setShiftNotice(null)
    setIsSaving(true)
    setError('')
    setStatusMessage('')

    let saved = false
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
      if (!viewScope.isCurrent()) return
      saved = true
      setShiftNotice({ type: 'success', message: 'Shift saved.' })
      const scheduleData = await listSchedules({ admin: true })
      if (!viewScope.isCurrent()) return
      setSchedules(scheduleData.schedules || [])
    } catch (err) {
      if (!viewScope.isCurrent()) return
      setShiftNotice({ type: 'error', message: saved ? 'Shift saved, but the list could not refresh. Refresh the page before adding it again.' : err.message })
    } finally {
      setIsSaving(false)
    }
  }

  function chooseRegularClinicDay(weekday) {
    setScheduleForm((current) => applyClinicShiftPreset(current, weekday))
    setShiftNotice(null)
  }

  async function toggleAvailability(schedule) {
    setError('')
    setStatusMessage('')
    try {
      await updateSchedule(schedule.id, { is_available: !schedule.is_available })
      if (!viewScope.isCurrent()) return
      setStatusMessage('Availability updated.')
      const scheduleData = await listSchedules({ admin: true })
      if (!viewScope.isCurrent()) return
      setSchedules(scheduleData.schedules || [])
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleAppointmentArchive(appointment) {
    if (!window.confirm(`Archive the closed appointment for ${appointment.patient_name}?`)) return
    setError('')
    setStatusMessage('')
    try {
      await archiveAppointment(appointment.id, 'Closed appointment archived by clinic staff')
      if (!viewScope.isCurrent()) return
      setStatusMessage('Appointment moved to the archive.')
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleScheduleArchive(schedule) {
    if (!window.confirm('Archive this availability record?')) return
    setError('')
    setStatusMessage('')
    try {
      await archiveSchedule(schedule.id, 'Availability archived by clinic staff')
      if (!viewScope.isCurrent()) return
      setStatusMessage('Availability moved to the archive.')
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDoctorSubmit(event) {
    event.preventDefault()
    setIsSaving(true)
    setError('')
    setStatusMessage('')
    try {
      await createDoctor(doctorForm)
      if (!viewScope.isCurrent()) return
      setDoctorForm({ staff_user_id: '', specialty: 'Orthopedic Specialist', phone: '', daily_patient_limit: MAX_DAILY_PATIENTS })
      setStatusMessage('Doctor record created.')
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSaving(false)
    }
  }

  function doctorEditFor(doctor) {
    return {
      name: doctor.name,
      specialty: doctor.specialty || 'Orthopedic Specialist',
      phone: doctor.phone || '',
      daily_patient_limit: doctor.daily_patient_limit ?? MAX_DAILY_PATIENTS,
      ...(doctorEdits[doctor.id] || {}),
    }
  }

  function updateDoctorEdit(doctorId, field, value) {
    setDoctorEdits((current) => ({
      ...current,
      [doctorId]: { ...(current[doctorId] || {}), [field]: value },
    }))
  }

  async function saveDoctor(doctor) {
    setError('')
    setStatusMessage('')
    const limitError = dailyPatientLimitError(doctorEditFor(doctor).daily_patient_limit)
    if (limitError) {
      setError(limitError)
      return
    }
    try {
      await updateDoctor(doctor.id, doctorEditFor(doctor))
      if (!viewScope.isCurrent()) return
      setDoctorEdits((current) => {
        const next = { ...current }
        delete next[doctor.id]
        return next
      })
      setStatusMessage('Doctor record updated.')
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDoctorArchive(doctor) {
    if (!window.confirm(`Archive ${doctor.name}? Their availability will also be archived.`)) return
    setError('')
    setStatusMessage('')
    try {
      await archiveDoctor(doctor.id, 'Doctor archived by clinic staff')
      if (!viewScope.isCurrent()) return
      setStatusMessage('Doctor moved to the archive.')
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleRestore(type, id) {
    setError('')
    setStatusMessage('')
    try {
      if (type === 'appointment') await restoreAppointment(id)
      if (type === 'doctor') await restoreDoctor(id)
      if (type === 'schedule') await restoreSchedule(id)
      if (type === 'patient') await restorePatient(id)
      if (!viewScope.isCurrent()) return
      setStatusMessage('Record restored successfully.')
      await loadAdminData()
    } catch (err) {
      setError(err.message)
    }
  }

  function handlePermanentDelete(type, record) {
    const label = type === 'patient'
      ? record.full_name
      : type === 'appointment'
        ? record.patient_name
        : type === 'doctor'
          ? record.name
          : `${record.doctor_name || 'Orthopedic specialist'} availability`
    setDeleteTarget({ type, record, label })
  }

  async function confirmPermanentDelete({ type, record }) {
    setError('')
    setStatusMessage('')
      if (type === 'patient') await deletePatient(record.id)
      if (type === 'appointment') await deleteAppointment(record.id)
      if (type === 'doctor') await deleteDoctor(record.id)
      if (type === 'schedule') await deleteSchedule(record.id)
      if (!viewScope.isCurrent()) return
      setStatusMessage('Archived record permanently deleted.')
      setDeleteTarget(null)
      await loadAdminData()
  }

  async function handleRetentionPreview() {
    if (retentionPendingRef.current || adminRole !== 'super_admin') return
    retentionPendingRef.current = true
    setIsCleaningRetention(true)
    setError('')
    setStatusMessage('')
    const generation = retentionGeneration.current
    try {
      const preview = await previewRetentionCleanup()
      if (generation === retentionGeneration.current) setRetentionPreview(preview)
    } catch (err) {
      if (generation === retentionGeneration.current) setError(err.message)
    } finally {
      retentionPendingRef.current = false
      setIsCleaningRetention(false)
    }
  }

  async function handleRetentionCleanup(previewToken) {
    if (retentionPendingRef.current) throw new Error('A cleanup operation is already pending.')
    retentionPendingRef.current = true
    setIsCleaningRetention(true)
    setError('')
    setStatusMessage('')
    const generation = retentionGeneration.current
    try {
      const result = await cleanupExpiredAppointmentData(previewToken)
      if (generation !== retentionGeneration.current) return
      await loadAdminData()
      if (generation !== retentionGeneration.current) return
      setRetentionPreview(null)
      setStatusMessage(
        `Cleanup complete: ${result.redacted_appointments || 0} booking(s) redacted, ${result.deleted_messages || 0} message(s), ${result.deleted_documents || 0} upload(s) and ${result.deleted_chatbot_feedback || 0} feedback record(s) removed. Patient and clinical records remain.`,
      )
    } finally {
      retentionPendingRef.current = false
      setIsCleaningRetention(false)
    }
  }

  const adminHeader = (
    <header className="admin-header">
      <div className="appointment-header__icon">
        <ClipboardList size={24} aria-hidden="true" />
      </div>
      <div>
        <h1>AIC Clinic Workspace</h1>
        <p>{adminSession
          ? `Manage San Pablo appointments and patient records | ${adminRole.replaceAll('_', ' ')}`
          : 'Secure access for authorized AIC clinic staff'}</p>
      </div>
      {adminSession && (
        <button
          className="admin-signout-btn"
          type="button"
          onClick={handleAdminLogout}
          aria-label="Sign out of clinic administration"
        >
          <LogOut size={17} aria-hidden="true" />
          <span>Sign out</span>
        </button>
      )}
    </header>
  )

  if (!adminSession) {
    const authConfigured = isAdminAuthConfigured()

    if (pendingMfa) return (
      <div className="page appointment-page admin-page">
        {adminHeader}
        <div className="appointment-content admin-auth-content admin-mfa-content" role="region" aria-label="Authenticator verification content" tabIndex={0}>
          <ClinicMfa initialSession={pendingMfa} onVerified={session => {
            setPendingMfa(null)
            saveAdminSession(session)
            setAdminSession(session)
          }} onCancel={session => {
            setPendingMfa(null)
            cancelClinicMfa(session).catch(() => {})
          }} />
        </div>
      </div>
    )

    return (
      <div className="page appointment-page admin-page">
        {adminHeader}
        <div className="appointment-content admin-auth-content">
          <section className="appointment-section admin-login-panel">
            <div className="admin-login-heading">
              <span className="admin-login-icon">
                {pendingProfile ? <Hourglass size={24} aria-hidden="true" /> : <LockKeyhole size={24} aria-hidden="true" />}
              </span>
              <div>
                <h2>{pendingProfile
                  ? 'Approval pending'
                  : inviteSession
                    ? 'Complete your clinic account'
                    : recoveryToken
                      ? 'Reset clinic staff password'
                      : authMode === 'register'
                        ? 'Request clinic staff access'
                        : portalMode === 'super_admin'
                          ? 'Super-admin sign in'
                          : 'Clinic staff sign in'}</h2>
                <p>
                  {pendingProfile
                    ? `Welcome${pendingProfile.full_name ? `, ${pendingProfile.full_name}` : ''}. Your account setup is complete.`
                    : inviteSession
                      ? 'Set your password and submit your details for approval.'
                      : recoveryToken
                        ? 'Choose a new password for the authorized clinic account.'
                        : authMode === 'register'
                          ? 'Create a verified account. A super admin must approve and assign your role before access is granted.'
                          : 'Use an authorized clinic account to continue.'}
                </p>
              </div>
            </div>

            {!authConfigured && (
              <div className="appointment-alert appointment-alert--info">
                <AlertCircle size={16} aria-hidden="true" />
                Clinic authentication has not been configured for this environment.
              </div>
            )}

            {error && (
              <div className="appointment-alert appointment-alert--error">
                <AlertCircle size={16} aria-hidden="true" />
                {error}
              </div>
            )}

            {statusMessage && (
              <div className="appointment-alert appointment-alert--success">
                <CheckCircle2 size={16} aria-hidden="true" />
                {statusMessage}
              </div>
            )}

            {pendingProfile ? (
              <div className="staff-pending-panel" role="status">
                <Hourglass size={28} aria-hidden="true" />
                <strong>Wait for super-admin confirmation</strong>
                <p>Your clinic access request is pending. You can sign in after a super admin assigns your role.</p>
                {pendingProfile.email && <small>{pendingProfile.email}</small>}
                <button type="button" className="admin-recovery-btn" onClick={() => setPendingProfile(null)}>
                  Back to sign in
                </button>
              </div>
            ) : inviteSession ? (
              <form key="invite" className="admin-login-form" onSubmit={handleInviteCompletion}>
                <label className="appointment-field">
                  <span>Full name</span>
                  <input
                    type="text"
                    value={inviteForm.fullName}
                    onChange={(event) => setInviteForm((current) => ({ ...current, fullName: event.target.value }))}
                    autoComplete="name"
                    required
                  />
                </label>
                <label className="appointment-field">
                  <span>Create password</span>
                  <PasswordInput
                    value={inviteForm.password}
                    onChange={(event) => setInviteForm((current) => ({ ...current, password: event.target.value }))}
                    visible={visiblePasswords.invitePassword}
                    onToggle={() => togglePassword('invitePassword')}
                    autoComplete="new-password"
                  />
                </label>
                <label className="appointment-field">
                  <span>Confirm password</span>
                  <PasswordInput
                    value={inviteForm.confirmation}
                    onChange={(event) => setInviteForm((current) => ({ ...current, confirmation: event.target.value }))}
                    visible={visiblePasswords.inviteConfirmation}
                    onToggle={() => togglePassword('inviteConfirmation')}
                    autoComplete="new-password"
                  />
                </label>
                <button className="appointment-primary-btn" type="submit" disabled={isAuthenticating}>
                  {isAuthenticating ? <Loader2 size={18} className="spinning" aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
                  Complete account
                </button>
              </form>
            ) : recoveryToken ? (
              <form key="recovery" className="admin-login-form" onSubmit={handlePasswordUpdate}>
                <label className="appointment-field">
                  <span>New password</span>
                  <PasswordInput
                    value={resetForm.password}
                    onChange={(event) => setResetForm((current) => ({
                      ...current,
                      password: event.target.value,
                    }))}
                    visible={visiblePasswords.resetPassword}
                    onToggle={() => togglePassword('resetPassword')}
                    autoComplete="new-password"
                  />
                </label>
                <label className="appointment-field">
                  <span>Confirm new password</span>
                  <PasswordInput
                    value={resetForm.confirmation}
                    onChange={(event) => setResetForm((current) => ({
                      ...current,
                      confirmation: event.target.value,
                    }))}
                    visible={visiblePasswords.resetConfirmation}
                    onToggle={() => togglePassword('resetConfirmation')}
                    autoComplete="new-password"
                  />
                </label>
                <button
                  className="appointment-primary-btn"
                  type="submit"
                  disabled={isAuthenticating}
                >
                  {isAuthenticating
                    ? <Loader2 size={18} className="spinning" aria-hidden="true" />
                    : <LockKeyhole size={18} aria-hidden="true" />}
                  Update password
                </button>
              </form>
            ) : authMode === 'register' && portalMode !== 'super_admin' ? (
              <form key="register" className="admin-login-form" onSubmit={handleStaffRegistration}>
                <label className="appointment-field">
                  <span>Full name</span>
                  <input
                    type="text"
                    value={registrationForm.fullName}
                    onChange={(event) => setRegistrationForm((current) => ({ ...current, fullName: event.target.value }))}
                    autoComplete="name"
                    maxLength={160}
                    required
                  />
                </label>
                <label className="appointment-field">
                  <span>Email address</span>
                  <input
                    type="email"
                    value={registrationForm.email}
                    onChange={(event) => setRegistrationForm((current) => ({ ...current, email: event.target.value }))}
                    autoComplete="email"
                    maxLength={254}
                    required
                  />
                </label>
                <label className="appointment-field">
                  <span>Create password</span>
                  <PasswordInput
                    value={registrationForm.password}
                    onChange={(event) => setRegistrationForm((current) => ({ ...current, password: event.target.value }))}
                    visible={visiblePasswords.registrationPassword}
                    onToggle={() => togglePassword('registrationPassword')}
                    autoComplete="new-password"
                  />
                </label>
                <label className="appointment-field">
                  <span>Confirm password</span>
                  <PasswordInput
                    value={registrationForm.confirmation}
                    onChange={(event) => setRegistrationForm((current) => ({ ...current, confirmation: event.target.value }))}
                    visible={visiblePasswords.registrationConfirmation}
                    onToggle={() => togglePassword('registrationConfirmation')}
                    autoComplete="new-password"
                  />
                </label>
                <button className="appointment-primary-btn" type="submit" disabled={!authConfigured || isAuthenticating}>
                  {isAuthenticating ? <Loader2 size={18} className="spinning" aria-hidden="true" /> : <UserPlus size={18} aria-hidden="true" />}
                  Create account
                </button>
                <button className="admin-recovery-btn" type="button" onClick={(event) => {
                  event.preventDefault()
                  setAuthMode('signin')
                }}>
                  Back to sign in
                </button>
              </form>
            ) : (
              <form key="signin" className="admin-login-form" onSubmit={handleAdminLogin}>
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
                  <PasswordInput
                    value={loginForm.password}
                    onChange={(event) => setLoginForm((current) => ({
                      ...current,
                      password: event.target.value,
                    }))}
                    visible={visiblePasswords.loginPassword}
                    onToggle={() => togglePassword('loginPassword')}
                    autoComplete="current-password"
                  />
                </label>
                <button
                  className="appointment-primary-btn"
                  type="submit"
                  disabled={!authConfigured || isAuthenticating || loginRetrySeconds > 0}
                >
                  {isAuthenticating
                    ? <Loader2 size={18} className="spinning" aria-hidden="true" />
                    : <LogIn size={18} aria-hidden="true" />}
                  {loginRetrySeconds > 0
                    ? `Try again in ${retryTimeLabel(loginRetrySeconds)}`
                    : 'Sign in'}
                </button>
                <button
                  className="admin-recovery-btn"
                  type="button"
                  onClick={handlePasswordResetRequest}
                  disabled={!authConfigured || isAuthenticating}
                >
                  Forgot password?
                </button>
                {portalMode !== 'super_admin' && (
                  <button
                    className="admin-recovery-btn"
                    type="button"
                    onClick={(event) => {
                      event.preventDefault()
                      setAuthMode('register')
                      setError('')
                      setStatusMessage('')
                    }}
                    disabled={!authConfigured || isAuthenticating}
                  >
                    Request staff access
                  </button>
                )}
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

      {deleteTarget && <DeleteRecordDialog writeBlocked={writeBlocked} target={deleteTarget} onCancel={() => setDeleteTarget(null)} onConfirm={guardStaffMutation(confirmPermanentDelete)} />}
      {retentionPreview && <RetentionCleanupDialog writeBlocked={writeBlocked} preview={retentionPreview} returnFocusRef={retentionTriggerRef} onCancel={() => setRetentionPreview(null)} onConfirm={guardStaffMutation(handleRetentionCleanup)} />}

      {workspaceFeedback && (
        <div className="admin-workspace-feedback" role="region" aria-label="Clinic workspace feedback" tabIndex={0}>
          <div
            className={`appointment-alert appointment-alert--${workspaceFeedback.type}`}
            role={workspaceFeedback.type === 'error' ? 'alert' : 'status'}
            aria-atomic="true"
          >
            {workspaceFeedback.type === 'info' ? <Loader2 size={16} className="spinning" aria-hidden="true" />
              : workspaceFeedback.type === 'error' ? <AlertCircle size={16} aria-hidden="true" />
                : <CheckCircle2 size={16} aria-hidden="true" />}
            <span>{workspaceFeedback.message}</span>
          </div>
        </div>
      )}

      <div className="appointment-content" role="region" aria-label="Clinic workspace content" tabIndex={0} ref={workspaceContentRef}>

        {writeBlocked && <StaffWriteRecoveryNotice storageUnavailable={writeRecovery.storageUnavailable}
          pending={mutationPending || replyCheckPending} onConfirmed={acknowledgeStaffWrite}
          onCheckReply={staffWriteRecovery.getReplyContext(getClinicReplyActorId()) ? checkEarlierReply : null}
          checkingReply={replyCheckPending} replyCheckNotice={replyCheckNotice} />}

        <fieldset key={workspaceRevision} className="staff-workspace-controls" disabled={mutationPending} aria-busy={mutationPending} aria-label="Clinic record controls">
        {['requests', 'appointments'].includes(activeTab) && (
          <section className="appointment-section">
            <div className="appointment-section__title">
              <Stethoscope size={18} aria-hidden="true" />
              <h2>{activeTab === 'requests' ? 'Pending Requests' : 'Appointments'}</h2>
            </div>

            <div className="admin-toolbar">
              {activeTab === 'appointments' ? (
                <select aria-label="Filter appointment status" value={statusFilter} onChange={(event) => {
                  const nextStatus = event.target.value
                  setStatusFilter(nextStatus)
                  changeListPage(1, nextStatus)
                }}>
                  {APPOINTMENT_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : <p className="archive-intro">Pending, declined, and cancelled appointment submissions.</p>}
              <button className="admin-action-btn" type="button" aria-label="Refresh appointment records" title="Refresh appointment records" onClick={loadAdminData}>
                <RefreshCw size={17} aria-hidden="true" />
              </button>
            </div>

            {activeTab === 'appointments' && adminRole === 'super_admin' && <div className="retention-cleanup-panel">
              <div>
                <strong>Data retention cleanup</strong>
                <p>Review expired booking data before permanent cleanup. Patient and clinical records remain.</p>
              </div>
              <button
                className="admin-action-btn"
                type="button"
                onClick={guardStaffMutation(handleRetentionPreview)}
                ref={retentionTriggerRef}
                disabled={isCleaningRetention}
              >
                {isCleaningRetention ? <Loader2 size={16} className="spinning" aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                Review cleanup
              </button>
            </div>}

            <div className="admin-list">
              {appointments.length === 0 ? (
                <p className="appointment-empty">{activeTab === 'requests' ? 'No appointment requests loaded.' : 'No active appointments loaded.'}</p>
              ) : (
                appointments.map((appointment) => {
                  const edit = editFor(appointment)
                  const threadMessages = messagesByAppointment[appointment.id] || []
                  const isThreadExpanded = Boolean(expandedThreads[appointment.id])
                  const activeAppointmentAction = appointmentAction?.appointmentId === appointment.id
                  const visibleMessages = isThreadExpanded
                    ? threadMessages
                    : threadMessages.slice(-4)

                  const statusActionContent = (status, icon, label) => (
                    appointmentAction?.appointmentId === appointment.id
                      && appointmentAction.status === status
                      ? <><Loader2 size={16} className="spinning" aria-hidden="true" /> Updating</>
                      : <>{icon}{label}</>
                  )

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
                        <span><CalendarDays size={15} aria-hidden="true" /> {dateLabel(appointment.preferred_date)}</span>
                        <span><Clock3 size={15} aria-hidden="true" /> {timeLabel(appointment.preferred_time)}</span>
                        <span><MessageSquare size={15} aria-hidden="true" /> {appointment.contact_number}</span>
                      </div>

                      <div className="appointment-facts">
                        <span>{appointment.consultation_mode === 'online' ? 'Online consultation' : 'Face-to-face'}</span>
                        <span>{appointment.appointment_type === 'follow_up' ? 'Follow-up' : 'New patient'}</span>
                        <span>{appointment.payment_type === 'hmo' ? 'HMO' : 'Self-pay'}</span>
                      </div>

                      {appointment.symptom_description && (
                        <p className="appointment-note">{appointment.symptom_description}</p>
                      )}

                      {(documentsByAppointment[appointment.id] || []).length > 0 && (
                        <div className="appointment-documents">
                          <strong>Patient documents</strong>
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

                      {adminRole !== 'doctor' && <div className="admin-grid">
                        <select
                          aria-label={`Doctor for ${appointment.patient_name}`}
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
                          aria-label={`Appointment date for ${appointment.patient_name}`}
                          min={todayValue()}
                          value={edit.preferred_date}
                          onChange={(event) => updateEdit(appointment.id, 'preferred_date', event.target.value)}
                        />
                        <input
                          type="time"
                          aria-label={`Appointment time for ${appointment.patient_name}`}
                          value={edit.preferred_time}
                          onChange={(event) => updateEdit(appointment.id, 'preferred_time', event.target.value)}
                        />
                        <button
                          className="admin-action-btn admin-action-btn--primary"
                          type="button"
                          onClick={guardStaffMutation(() => saveAppointmentSchedule(appointment))}
                          disabled={writeBlocked}
                        >
                          <CalendarCheck size={16} aria-hidden="true" />
                          Save
                        </button>
                      </div>}

                      <div className="admin-card-actions">
                        <button
                          className={`admin-action-btn${['approved', 'confirmed'].includes(appointment.status) ? ' admin-action-btn--selected-success' : ''}`}
                          type="button"
                          onClick={guardStaffMutation(() => setAppointmentStatus(appointment.id, 'approved'))}
                          disabled={writeBlocked || activeAppointmentAction || ['approved', 'confirmed'].includes(appointment.status)}
                          aria-pressed={['approved', 'confirmed'].includes(appointment.status)}
                        >
                          {statusActionContent('approved', <CheckCircle2 size={16} aria-hidden="true" />, 'Approve')}
                        </button>
                        <button
                          className={`admin-action-btn${appointment.status === 'declined' ? ' admin-action-btn--selected-danger' : ''}`}
                          type="button"
                          onClick={guardStaffMutation(() => setAppointmentStatus(appointment.id, 'declined'))}
                          disabled={writeBlocked || activeAppointmentAction || appointment.status === 'declined'}
                          aria-pressed={appointment.status === 'declined'}
                        >
                          {statusActionContent('declined', <XCircle size={16} aria-hidden="true" />, 'Decline')}
                        </button>
                        <button
                          className={`admin-action-btn${appointment.status === 'completed' ? ' admin-action-btn--selected-success' : ''}`}
                          type="button"
                          onClick={guardStaffMutation(() => setAppointmentStatus(appointment.id, 'completed'))}
                          disabled={writeBlocked || activeAppointmentAction || appointment.status === 'completed'}
                          aria-pressed={appointment.status === 'completed'}
                        >
                          {statusActionContent('completed', <CheckCircle2 size={16} aria-hidden="true" />, 'Complete')}
                        </button>
                        <button
                          className={`admin-action-btn${appointment.status === 'cancelled' ? ' admin-action-btn--selected-danger' : ''}`}
                          type="button"
                          onClick={guardStaffMutation(() => setAppointmentStatus(appointment.id, 'cancelled'))}
                          disabled={writeBlocked || activeAppointmentAction || appointment.status === 'cancelled'}
                          aria-pressed={appointment.status === 'cancelled'}
                        >
                          {statusActionContent('cancelled', <XCircle size={16} aria-hidden="true" />, 'Cancel')}
                        </button>
                        {['completed', 'declined', 'cancelled'].includes(appointment.status) && (
                          <button
                            className="admin-action-btn"
                            type="button"
                            onClick={guardStaffMutation(() => handleAppointmentArchive(appointment))}
                            disabled={writeBlocked}
                          >
                            <Archive size={16} aria-hidden="true" />
                            Archive
                          </button>
                        )}
                      </div>

                      <div className="admin-conversation">
                        <div className="admin-conversation__header">
                          <div>
                            <MessageSquare size={16} aria-hidden="true" />
                            <strong>Conversation</strong>
                            <span>{threadMessages.length}</span>
                          </div>
                          {threadMessages.length > 4 && (
                            <button
                              type="button"
                              onClick={() => setExpandedThreads((current) => ({
                                ...current,
                                [appointment.id]: !current[appointment.id],
                              }))}
                              aria-expanded={isThreadExpanded}
                            >
                              {isThreadExpanded ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                              {isThreadExpanded ? 'Show latest' : 'Show all'}
                            </button>
                          )}
                        </div>

                        {visibleMessages.length > 0 ? (
                          <div
                            className={`message-thread${isThreadExpanded ? ' message-thread--expanded' : ''}`}
                            ref={(element) => {
                              messageThreadRefs.current[appointment.id] = element
                            }}
                          >
                            {visibleMessages.map((message) => (
                              <div
                                className={`thread-message thread-message--${message.sender}`}
                                key={message.id}
                              >
                                <div className="thread-message__meta">
                                  <span>{message.sender === 'clinic' ? 'Clinic' : appointment.patient_name}</span>
                                  <time dateTime={message.created_at}>{messageTimeLabel(message.created_at)}</time>
                                </div>
                                <p>{message.message}</p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="admin-conversation__empty">No messages yet.</p>
                        )}
                      </div>

                      <div className="admin-reply">
                        <textarea
                          value={replyDrafts[appointment.id] || ''}
                          onChange={(event) => setReplyDrafts((current) => ({
                            ...current,
                            [appointment.id]: event.target.value,
                          }))}
                          rows={2}
                          placeholder="Write a clinic reply"
                        />
                        <button
                          className="appointment-primary-btn"
                          type="button"
                          onClick={guardStaffMutation(() => sendReply(appointment))}
                          disabled={writeBlocked}
                        >
                          <Send size={16} aria-hidden="true" />
                          Reply
                        </button>
                      </div>
                    </article>
                  )
                })
              )}
            </div>
            <nav className="admin-pagination" aria-label={`${activeTab === 'requests' ? 'Request' : 'Appointment'} pages`}>
              <button
                className="admin-action-btn"
                type="button"
                disabled={isLoading || listPage === 1}
                onClick={() => changeListPage(listPage - 1)}
              >
                <ChevronLeft size={16} aria-hidden="true" /> Previous
              </button>
              <span aria-live="polite">Page {listPage}</span>
              <button
                className="admin-action-btn"
                type="button"
                disabled={isLoading || !hasMoreAppointments}
                onClick={() => changeListPage(listPage + 1)}
              >
                Next <ChevronRight size={16} aria-hidden="true" />
              </button>
            </nav>
          </section>
        )}

        {activeTab === 'calendar' && (
          <ClinicCalendar
            appointments={appointments}
            schedules={calendarSchedules}
            monthKey={calendarMonth}
            onMonthChange={changeCalendarMonth}
            isLoading={isLoading}
          />
        )}

        {activeTab === 'patients' && (
          <ClinicPatients
            guardMutation={guardStaffMutation}
            writeBlocked={writeBlocked}
            role={adminRole}
            doctors={doctors}
            setError={setError}
            setStatusMessage={setStatusMessage}
          />
        )}

        {activeTab === 'staff' && adminRole === 'super_admin' && (
          <ClinicStaff
            guardMutation={guardStaffMutation}
            writeBlocked={writeBlocked}
            doctors={doctors}
            setError={setError}
            setStatusMessage={setStatusMessage}
          />
        )}

        {activeTab === 'insights' && adminRole === 'super_admin' && (
          <ChatbotInsights onSessionExpired={setAdminSession} />
        )}

        {activeTab === 'doctors' && (
          <section className="appointment-section doctor-directory-section">
            <div className="appointment-section__title">
              <Users size={18} aria-hidden="true" />
              <h2>Doctors</h2>
            </div>

            <form className="admin-form" onSubmit={guardStaffMutation(handleDoctorSubmit)}>
              <div className="admin-grid admin-grid--doctor">
                <label className="appointment-field">
                  <span>Name</span>
                  <select
                    value={doctorForm.staff_user_id}
                    disabled={isSaving || doctorCandidates.length === 0}
                    onChange={(event) => setDoctorForm((current) => ({
                      ...current,
                      staff_user_id: event.target.value,
                    }))}
                    required
                  >
                    <option value="">Select approved doctor account</option>
                    {doctorCandidates.map((candidate) => (
                      <option key={candidate.user_id} value={candidate.user_id}>
                        {candidate.full_name || candidate.email}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="appointment-field">
                  <span>Specialty</span>
                  <select
                    value={doctorForm.specialty}
                    onChange={(event) => setDoctorForm((current) => ({
                      ...current,
                      specialty: event.target.value,
                    }))}
                    required
                  >
                    {DOCTOR_SPECIALTIES.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
                  </select>
                </label>
                <label className="appointment-field">
                  <span>Contact number</span>
                  <input
                    type="tel"
                    value={doctorForm.phone}
                    onChange={(event) => setDoctorForm((current) => ({
                      ...current,
                      phone: event.target.value,
                    }))}
                  />
                </label>
                <label className="appointment-field">
                  <span>Daily patient limit (1-30) *</span>
                  <input
                    type="number"
                    min="1"
                    max={MAX_DAILY_PATIENTS}
                    step="1"
                    value={doctorForm.daily_patient_limit}
                    onChange={(event) => setDoctorForm((current) => ({
                      ...current,
                      daily_patient_limit: event.target.value === '' ? '' : Number(event.target.value),
                    }))}
                    required
                  />
                </label>
              </div>
              <button className="appointment-primary-btn" type="submit" disabled={writeBlocked || isSaving || doctorCandidates.length === 0}>
                {isSaving ? <Loader2 size={18} className="spinning" aria-hidden="true" /> : <UserPlus size={18} aria-hidden="true" />}
                Add Doctor
              </button>
              {!isLoading && doctorCandidates.length === 0 && (
                <p className="appointment-empty">No approved doctor accounts waiting to be linked.</p>
              )}
            </form>

            <div className="schedule-list-panel">
              {doctors.length === 0 ? (
                <p className="appointment-empty">No active doctor records loaded.</p>
              ) : doctors.map((doctor) => {
                const edit = doctorEditFor(doctor)
                const account = doctorAccountStatus(doctor.id, doctorStaff)
                return (
                  <article className="schedule-card" key={doctor.id}>
                    {adminRole === 'super_admin' && (
                      <div className="clinic-section-heading">
                        <span role="status" className={`status-pill status-pill--${account.tone}`}>
                          {isLoading ? 'Checking account...' : account.label}
                        </span>
                        <button type="button" className="admin-action-btn" onClick={() => setSearchParams({ section: 'staff' })}>
                          <Users size={16} aria-hidden="true" /> Staff Access
                        </button>
                      </div>
                    )}
                    <div className="admin-grid admin-grid--doctor-edit">
                      <input
                        aria-label={`Name for ${doctor.name}`}
                        value={edit.name}
                        onChange={(event) => updateDoctorEdit(doctor.id, 'name', event.target.value)}
                      />
                      <select
                        aria-label={`Specialty for ${doctor.name}`}
                        value={edit.specialty}
                        onChange={(event) => updateDoctorEdit(doctor.id, 'specialty', event.target.value)}
                      >
                        {DOCTOR_SPECIALTIES.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
                      </select>
                      <input
                        aria-label={`Contact number for ${doctor.name}`}
                        value={edit.phone}
                        onChange={(event) => updateDoctorEdit(doctor.id, 'phone', event.target.value)}
                      />
                      <label className="appointment-field doctor-daily-limit">
                        <span>Daily patient limit (1-30)</span>
                        <input
                          type="number"
                          min="1"
                          max={MAX_DAILY_PATIENTS}
                          step="1"
                          value={edit.daily_patient_limit}
                          onChange={(event) => updateDoctorEdit(doctor.id, 'daily_patient_limit', event.target.value === '' ? '' : Number(event.target.value))}
                          required
                        />
                      </label>
                    </div>
                    <div className="admin-card-actions admin-card-actions--compact">
                      <button className="admin-action-btn admin-action-btn--primary" type="button" disabled={writeBlocked || isSaving} onClick={guardStaffMutation(() => saveDoctor(doctor))}>
                        <Save size={16} aria-hidden="true" /> Save
                      </button>
                      <button className="admin-action-btn" type="button" disabled={writeBlocked || isSaving} onClick={guardStaffMutation(() => handleDoctorArchive(doctor))}>
                        <Archive size={16} aria-hidden="true" /> Archive
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )}

        {activeTab === 'doctors' && (
          <section className="appointment-section doctor-availability-section">
            <div className="appointment-section__title">
              <CalendarPlus size={18} aria-hidden="true" />
              <h2>Doctor Availability</h2>
            </div>

            <form className="admin-form shift-form" onSubmit={guardStaffMutation(handleScheduleSubmit)}>
              <div className="shift-regular-hours">
                <p>Wednesday &amp; Saturday, {ORTHOPEDIC_CLINIC_HOURS.hours} (Manila)</p>
                <div className="shift-preset-actions" role="group" aria-label="Regular orthopedic hours">
                  {ORTHOPEDIC_CLINIC_HOURS.days.map((day) => (
                    <button
                      key={day.weekday}
                      type="button"
                      className="admin-action-btn"
                      onClick={() => chooseRegularClinicDay(day.weekday)}
                      disabled={writeBlocked || isSaving || !scheduleForm.doctor_id}
                      aria-label={`Use ${day.label} orthopedic hours`}
                      title={`Next ${day.label}, ${ORTHOPEDIC_CLINIC_HOURS.hours} (Manila)`}
                    >
                      <CalendarDays size={16} aria-hidden="true" /> {day.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="shift-form-row">
              <label className="appointment-field">
                <span>Doctor *</span>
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
                <label className="appointment-field">
                  <span>Date *</span>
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
              </div>
              <div className="shift-time-row">
                <label className="appointment-field">
                  <span>Start time *</span>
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
                  <span>End time *</span>
                  <input
                    ref={shiftEndRef}
                    type="time"
                    value={scheduleForm.end_time}
                    onChange={(event) => setScheduleForm((current) => ({
                      ...current,
                      end_time: event.target.value,
                    }))}
                    required
                  />
                </label>
              </div>
              {shiftNotice && <p className={`appointment-alert appointment-alert--${shiftNotice.type}`} role={shiftNotice.type === 'error' ? 'alert' : 'status'}>{shiftNotice.message}</p>}
              <button className="appointment-primary-btn" type="submit" disabled={writeBlocked || isSaving || doctors.length === 0}>
                {isSaving ? <Loader2 size={18} className="spinning" aria-hidden="true" /> : <CalendarPlus size={18} aria-hidden="true" />}
                Save Shift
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
                        {doctorDayCapacity(schedule) && (
                          <p>{schedule.daily_booked_count} / {schedule.daily_patient_limit} daily patient places reserved</p>
                        )}
                      </div>
                      <span className={`status-pill ${!schedule.is_available ? 'status-pill--cancelled' : doctorDayCapacity(schedule)?.full ? 'status-pill--pending' : 'status-pill--approved'}`}>
                        {!schedule.is_available ? 'Closed' : doctorDayCapacity(schedule)?.full ? 'Daily limit reached' : 'Available'}
                      </span>
                    </div>
                    <button
                      className="admin-action-btn"
                      type="button"
                      disabled={writeBlocked || isSaving}
                      onClick={guardStaffMutation(() => toggleAvailability(schedule))}
                    >
                      <RefreshCw size={16} aria-hidden="true" />
                      {schedule.is_available ? 'Close shift' : 'Open shift'}
                    </button>
                    <button
                      className="admin-action-btn"
                      type="button"
                      disabled={writeBlocked || isSaving}
                      onClick={guardStaffMutation(() => handleScheduleArchive(schedule))}
                    >
                      <Archive size={16} aria-hidden="true" />
                      Archive
                    </button>
                  </article>
                ))
              )}
            </div>
          </section>
        )}

        {activeTab === 'archive' && (
          <section className="appointment-section">
            <div className="appointment-section__title">
              <Archive size={18} aria-hidden="true" />
              <h2>Archived Records</h2>
            </div>
            <p className="archive-intro">
              Archived records are hidden from active clinic workflows. Restoring an appointment does not reopen it. Only a super admin can permanently delete archived data.
            </p>
            <div className="archive-category-toolbar">
              <div className="archive-category-tabs" role="tablist" aria-label="Archived record categories">
                {archiveCategories.map((category, index) => (
                  <button key={category.id} type="button" role="tab" id={`archive-tab-${category.id}`}
                    ref={element => { archiveTabRefs.current[category.id] = element }}
                    aria-controls="archive-category-panel" aria-selected={archiveGroup === category.id}
                    tabIndex={archiveGroup === category.id ? 0 : -1}
                    onKeyDown={event => handleArchiveTabKey(event, index)} onClick={() => changeArchiveGroup(category.id)}>
                    {category.label}
                  </button>
                ))}
              </div>
              {archiveGroup !== 'staff' && <ArchivePagination label={archiveCategories.find(category => category.id === archiveGroup).label}
                page={archivePages[archiveGroup]} hasMore={archiveHasMore[archiveGroup]} loading={isLoading}
                onPageChange={page => changeArchivePage(archiveGroup, page)} />}
            </div>
            <div id="archive-category-panel" className="archive-category-panel" role="tabpanel"
              aria-labelledby={`archive-tab-${archiveGroup}`} aria-busy={archiveGroup !== 'staff' && isLoading} tabIndex={0}>
            {isLoading && archiveGroup !== 'staff' && <p role="status">Loading archived records...</p>}

            {archiveGroup === 'staff' && adminRole === 'super_admin' && <ArchivedStaff writeBlocked={writeBlocked} guardMutation={guardStaffMutation} setStatusMessage={setStatusMessage} />}
            {archiveGroup === 'patients' && <div className="archive-group">
              <h3>Patients</h3>
              {!isLoading && archivedPatients.length === 0 ? (
                <p className="appointment-empty">No archived patient records.</p>
              ) : archivedPatients.map((patient) => (
                <article className="archive-row" key={patient.id}>
                  <div>
                    <strong>{patient.full_name}</strong>
                    <span>{patient.contact_number}</span>
                    {patient.archive_reason && <small>{patient.archive_reason}</small>}
                  </div>
                  <div className="archive-row__actions">
                    <button className="admin-action-btn" type="button" disabled={writeBlocked} onClick={guardStaffMutation(() => handleRestore('patient', patient.id))}>
                      <RotateCcw size={16} aria-hidden="true" /> Restore
                    </button>
                    {adminRole === 'super_admin' && <button className="admin-action-btn admin-action-btn--danger" type="button" disabled={writeBlocked} onClick={() => handlePermanentDelete('patient', patient)}>
                      <Trash2 size={16} aria-hidden="true" /> Delete
                    </button>}
                  </div>
                </article>
              ))}
            </div>}

            {archiveGroup === 'appointments' && <div className="archive-group">
              <h3>Appointments</h3>
              {!isLoading && archivedAppointments.length === 0 ? (
                <p className="appointment-empty">No archived appointments.</p>
              ) : archivedAppointments.map((appointment) => (
                <article className="archive-row" key={appointment.id}>
                  <div>
                    <strong>{appointment.patient_name}</strong>
                    <span>{dateLabel(appointment.preferred_date)} - {STATUS_LABELS[appointment.status] || appointment.status}</span>
                    {appointment.archive_reason && <small>{appointment.archive_reason}</small>}
                  </div>
                  <div className="archive-row__actions">
                    <button className="admin-action-btn" type="button" disabled={writeBlocked} onClick={guardStaffMutation(() => handleRestore('appointment', appointment.id))}>
                      <RotateCcw size={16} aria-hidden="true" /> Restore
                    </button>
                    {adminRole === 'super_admin' && <button className="admin-action-btn admin-action-btn--danger" type="button" disabled={writeBlocked} onClick={() => handlePermanentDelete('appointment', appointment)}>
                      <Trash2 size={16} aria-hidden="true" /> Delete
                    </button>}
                  </div>
                </article>
              ))}
            </div>}

            {archiveGroup === 'doctors' && <div className="archive-group">
              <h3>Doctors</h3>
              {!isLoading && archivedDoctors.length === 0 ? (
                <p className="appointment-empty">No archived doctors.</p>
              ) : archivedDoctors.map((doctor) => (
                <article className="archive-row" key={doctor.id}>
                  <div>
                    <strong>{doctor.name}</strong>
                    <span>{doctor.specialty}</span>
                    {doctor.archive_reason && <small>{doctor.archive_reason}</small>}
                  </div>
                  <div className="archive-row__actions">
                    <button className="admin-action-btn" type="button" disabled={writeBlocked} onClick={guardStaffMutation(() => handleRestore('doctor', doctor.id))}>
                      <RotateCcw size={16} aria-hidden="true" /> Restore
                    </button>
                    {adminRole === 'super_admin' && <button className="admin-action-btn admin-action-btn--danger" type="button" disabled={writeBlocked} onClick={() => handlePermanentDelete('doctor', doctor)}>
                      <Trash2 size={16} aria-hidden="true" /> Delete
                    </button>}
                  </div>
                </article>
              ))}
            </div>}

            {archiveGroup === 'schedules' && <div className="archive-group">
              <h3>Availability</h3>
              {!isLoading && archivedSchedules.length === 0 ? (
                <p className="appointment-empty">No archived availability records.</p>
              ) : archivedSchedules.map((schedule) => (
                <article className="archive-row" key={schedule.id}>
                  <div>
                    <strong>{schedule.doctor_name || 'Orthopedic specialist'}</strong>
                    <span>{dateLabel(schedule.schedule_date)} at {timeLabel(schedule.start_time)}{schedule.end_time ? ` - ${timeLabel(schedule.end_time)}` : ''}</span>
                    {schedule.archive_reason && <small>{schedule.archive_reason}</small>}
                  </div>
                  <div className="archive-row__actions">
                    <button className="admin-action-btn" type="button" disabled={writeBlocked} onClick={guardStaffMutation(() => handleRestore('schedule', schedule.id))}>
                      <RotateCcw size={16} aria-hidden="true" /> Restore
                    </button>
                    {adminRole === 'super_admin' && <button className="admin-action-btn admin-action-btn--danger" type="button" disabled={writeBlocked} onClick={() => handlePermanentDelete('schedule', schedule)}>
                      <Trash2 size={16} aria-hidden="true" /> Delete
                    </button>}
                  </div>
                </article>
              ))}
            </div>}
            </div>
          </section>
        )}
        </fieldset>
      </div>
    </div>
  )
}

export default ClinicAdmin
