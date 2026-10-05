import { useEffect, useRef, useState } from 'react'
import { Archive, CheckCircle2, Loader2, Save, ShieldCheck, XCircle } from 'lucide-react'
import {
  archiveClinicStaff,
  approveClinicStaffRequest,
  declineClinicStaffRequest,
  listClinicStaff,
  listClinicStaffRequests,
  updateClinicStaff,
} from '../services/appointmentService'
import { useViewScope } from '../hooks/useViewScope'

const ROLES = [
  ['super_admin', 'Super admin'],
  ['clinic_admin', 'Clinic admin'],
  ['doctor', 'Doctor'],
  ['secretary', 'Secretary'],
]

export default function ClinicStaff({ doctors, setError, setStatusMessage, guardMutation, writeBlocked }) {
  const [staff, setStaff] = useState([])
  const [requests, setRequests] = useState([])
  const [requestEdits, setRequestEdits] = useState({})
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
  const savingAccess = Boolean(savingId) || writeBlocked
  const viewScope = useViewScope()
  const loadId = useRef(0)

  async function loadStaff() {
    if (!viewScope.isCurrent()) return
    const requestId = ++loadId.current
    setLoading(true)
    try {
      const [staffData, requestData] = await Promise.all([
        listClinicStaff(),
        listClinicStaffRequests(),
      ])
      if (!viewScope.isCurrent() || requestId !== loadId.current) return
      setStaff(staffData.staff || [])
      setRequests(requestData.requests || [])
    } catch (error) {
      if (viewScope.isCurrent() && requestId === loadId.current) setError(error.message)
    } finally {
      if (viewScope.isCurrent() && requestId === loadId.current) setLoading(false)
    }
  }

  useEffect(() => {
    loadStaff()
    return () => { loadId.current += 1 }
  }, [])

  async function saveStaff(member, changes) {
    setSavingId(member.user_id)
    setError('')
    try {
      await updateClinicStaff(member.user_id, changes)
      if (!viewScope.isCurrent()) return
      setStatusMessage('Clinic staff access updated.')
      await loadStaff()
    } catch (error) {
      setError(error.message)
    } finally {
      setSavingId('')
    }
  }

  async function archiveDoctorStaff(member) {
    const label = member.full_name || member.email
    if (!window.confirm(`Archive doctor staff access for ${label}?`)) return
    setSavingId(member.user_id)
    setError('')
    try {
      await archiveClinicStaff(member.user_id, 'Doctor staff access archived')
      if (!viewScope.isCurrent()) return
      setStatusMessage('Doctor staff access archived.')
      await loadStaff()
    } catch (error) {
      setError(error.message)
    } finally {
      setSavingId('')
    }
  }

  function requestEdit(request) {
    return requestEdits[request.user_id] || { role: 'secretary', doctor_id: '' }
  }

  function updateRequestEdit(userId, field, value) {
    setRequestEdits((current) => ({
      ...current,
      [userId]: { role: 'secretary', doctor_id: '', ...(current[userId] || {}), [field]: value },
    }))
  }

  async function reviewRequest(request, decision) {
    const edit = requestEdit(request)
    if (decision === 'decline' && !window.confirm(`Decline access for ${request.full_name}?`)) return
    setSavingId(request.user_id)
    setError('')
    try {
      if (decision === 'approve') {
        await approveClinicStaffRequest(request.user_id, edit)
        if (!viewScope.isCurrent()) return
        setStatusMessage(`${request.full_name} was approved as ${edit.role.replaceAll('_', ' ')}.`)
      } else {
        await declineClinicStaffRequest(request.user_id)
        if (!viewScope.isCurrent()) return
        setStatusMessage(`${request.full_name}'s access request was declined.`)
      }
      await loadStaff()
    } catch (error) {
      setError(error.message)
    } finally {
      setSavingId('')
    }
  }

  return (
    <section className="appointment-section">
      <div className="appointment-section__title"><ShieldCheck size={18} aria-hidden="true" /><h2>Staff Access</h2></div>
      <div className="staff-request-list">
        <div className="clinic-section-heading">
          <div className="staff-request-heading-copy"><strong>Pending approval</strong><span>Assign a role before granting clinic access.</span></div>
          <span className="status-pill status-pill--pending">{requests.filter((request) => request.status === 'pending').length} pending</span>
        </div>
        {requests.filter((request) => request.status === 'pending').map((request) => {
          const edit = requestEdit(request)
          return (
            <article className="staff-request-card" key={request.user_id}>
              <div><strong>{request.full_name}</strong><span>{request.email}</span></div>
              <select aria-label={`Role for ${request.full_name}`} disabled={savingAccess} value={edit.role} onChange={(event) => updateRequestEdit(request.user_id, 'role', event.target.value)}>
                {ROLES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              </select>
              <select aria-label={`Doctor profile for ${request.full_name}`} value={edit.doctor_id} disabled={savingAccess || edit.role !== 'doctor'} onChange={(event) => updateRequestEdit(request.user_id, 'doctor_id', event.target.value)}>
                <option value="">Create doctor profile later</option>
                {doctors.map((doctor) => <option value={doctor.id} key={doctor.id}>{doctor.name}</option>)}
              </select>
              <div className="staff-request-actions">
                <button type="button" className="admin-action-btn admin-action-btn--primary" onClick={guardMutation(() => reviewRequest(request, 'approve'))} disabled={savingAccess}>
                  {savingId === request.user_id ? <Loader2 size={15} className="spinning" aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />} Approve
                </button>
                <button type="button" className="admin-action-btn" onClick={guardMutation(() => reviewRequest(request, 'decline'))} disabled={savingAccess}>
                  <XCircle size={15} aria-hidden="true" /> Decline
                </button>
              </div>
            </article>
          )
        })}
        {!loading && requests.every((request) => request.status !== 'pending') && <p className="appointment-empty">No pending staff requests.</p>}
      </div>
      <p className="archive-intro">Staff create an account from the Staff Access page. Approve each verified request here and assign only the role needed for their work.</p>
      {loading && <p role="status">Loading staff access.</p>}
      <div className="staff-table-wrap" role="region" aria-label="Staff access records" tabIndex={0}>
        <table className="clinic-data-table clinic-staff-table" role="table" aria-label="Clinic staff access">
          <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Staff</th><th scope="col" role="columnheader">Role</th><th scope="col" role="columnheader">Doctor profile</th><th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Actions</th></tr></thead>
          <tbody role="rowgroup">
            {staff.map((member) => (
              <tr key={member.user_id} role="row">
                <td role="cell" data-label="Staff"><strong>{member.full_name || member.email}</strong><small>{member.email}</small></td>
                <td role="cell" data-label="Role">
                  <select aria-label={`Role for ${member.full_name || member.email}`} disabled={savingAccess} value={member.role} onChange={(event) => setStaff((current) => current.map((item) => item.user_id === member.user_id ? { ...item, role: event.target.value } : item))}>
                    {ROLES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                  </select>
                </td>
                <td role="cell" data-label="Doctor profile">
                  <select aria-label={`Doctor profile for ${member.full_name || member.email}`} value={member.doctor_id || ''} disabled={savingAccess || member.role !== 'doctor'} onChange={(event) => setStaff((current) => current.map((item) => item.user_id === member.user_id ? { ...item, doctor_id: event.target.value } : item))}>
                    <option value="">Not linked</option>
                    {doctors.map((doctor) => <option value={doctor.id} key={doctor.id}>{doctor.name}</option>)}
                  </select>
                </td>
                <td role="cell" data-label="Status"><span className={`status-pill ${member.is_active ? 'status-pill--approved' : 'status-pill--cancelled'}`}>{member.is_active ? 'Active' : 'Inactive'}</span></td>
                <td role="cell" data-label="Actions" className="staff-row-actions">
                  <button type="button" className="admin-action-btn" aria-label={`Save access for ${member.full_name || member.email}`} title="Save staff access" onClick={guardMutation(() => saveStaff(member, { role: member.role, doctor_id: member.doctor_id || null }))} disabled={savingAccess}>{savingId === member.user_id ? <Loader2 size={15} className="spinning" aria-hidden="true" /> : <Save size={15} aria-hidden="true" />}</button>
                  <button type="button" className="admin-action-btn" disabled={savingAccess} onClick={guardMutation(() => saveStaff(member, { is_active: !member.is_active }))}><CheckCircle2 size={15} aria-hidden="true" /> {member.is_active ? 'Deactivate' : 'Activate'}</button>
                  {member.role === 'doctor' && (
                    <button type="button" className="admin-action-btn admin-action-btn--danger" onClick={guardMutation(() => archiveDoctorStaff(member))} disabled={savingAccess}>
                      <Archive size={15} aria-hidden="true" /> Archive
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && staff.length === 0 && <p className="appointment-empty">No clinic staff records.</p>}
      </div>
    </section>
  )
}
