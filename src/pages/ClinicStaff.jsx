import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Save, ShieldCheck, UserPlus, XCircle } from 'lucide-react'
import {
  approveClinicStaffRequest,
  createClinicStaff,
  declineClinicStaffRequest,
  listClinicStaff,
  listClinicStaffRequests,
  updateClinicStaff,
} from '../services/appointmentService'

const ROLES = [
  ['super_admin', 'Super admin'],
  ['clinic_admin', 'Clinic admin'],
  ['doctor', 'Doctor'],
  ['secretary', 'Secretary'],
]

export default function ClinicStaff({ doctors, setError, setStatusMessage }) {
  const [staff, setStaff] = useState([])
  const [requests, setRequests] = useState([])
  const [requestEdits, setRequestEdits] = useState({})
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
  const [form, setForm] = useState({ email: '', full_name: '', role: 'clinic_admin', doctor_id: '' })

  async function loadStaff() {
    setLoading(true)
    try {
      const [staffData, requestData] = await Promise.all([
        listClinicStaff(),
        listClinicStaffRequests(),
      ])
      setStaff(staffData.staff || [])
      setRequests(requestData.requests || [])
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadStaff() }, [])

  async function addStaff(event) {
    event.preventDefault()
    setSavingId('new')
    setError('')
    try {
      await createClinicStaff(form)
      setForm({ email: '', full_name: '', role: 'clinic_admin', doctor_id: '' })
      setStatusMessage('Clinic staff access added.')
      await loadStaff()
    } catch (error) {
      setError(error.message)
    } finally {
      setSavingId('')
    }
  }

  async function saveStaff(member, changes) {
    setSavingId(member.user_id)
    setError('')
    try {
      await updateClinicStaff(member.user_id, changes)
      setStatusMessage('Clinic staff access updated.')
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
        setStatusMessage(`${request.full_name} was approved as ${edit.role.replaceAll('_', ' ')}.`)
      } else {
        await declineClinicStaffRequest(request.user_id)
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
      <div className="appointment-section__title"><ShieldCheck size={18} /><h2>Staff Access</h2></div>
      <div className="staff-request-list">
        <div className="clinic-section-heading">
          <div><strong>Pending approval</strong><span>Assign a role before granting clinic access.</span></div>
          <span className="status-pill status-pill--pending">{requests.filter((request) => request.status === 'pending').length} pending</span>
        </div>
        {requests.filter((request) => request.status === 'pending').map((request) => {
          const edit = requestEdit(request)
          return (
            <article className="staff-request-card" key={request.user_id}>
              <div><strong>{request.full_name}</strong><span>{request.email}</span></div>
              <select value={edit.role} onChange={(event) => updateRequestEdit(request.user_id, 'role', event.target.value)}>
                {ROLES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              </select>
              <select value={edit.doctor_id} disabled={edit.role !== 'doctor'} onChange={(event) => updateRequestEdit(request.user_id, 'doctor_id', event.target.value)}>
                <option value="">Link doctor profile</option>
                {doctors.map((doctor) => <option value={doctor.id} key={doctor.id}>{doctor.name}</option>)}
              </select>
              <div className="staff-request-actions">
                <button type="button" className="admin-action-btn admin-action-btn--primary" onClick={() => reviewRequest(request, 'approve')} disabled={savingId === request.user_id}>
                  {savingId === request.user_id ? <Loader2 size={15} className="spinning" /> : <CheckCircle2 size={15} />} Approve
                </button>
                <button type="button" className="admin-action-btn" onClick={() => reviewRequest(request, 'decline')} disabled={savingId === request.user_id}>
                  <XCircle size={15} /> Decline
                </button>
              </div>
            </article>
          )
        })}
        {!loading && requests.every((request) => request.status !== 'pending') && <p className="appointment-empty">No pending staff requests.</p>}
      </div>
      <form className="staff-create-form" onSubmit={addStaff}>
        <input required type="email" placeholder="Staff email address" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        <input placeholder="Full name" value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} />
        <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
          {ROLES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
        <select value={form.doctor_id} onChange={(event) => setForm({ ...form, doctor_id: event.target.value })} disabled={form.role !== 'doctor'}>
          <option value="">Link doctor profile</option>
          {doctors.map((doctor) => <option value={doctor.id} key={doctor.id}>{doctor.name}</option>)}
        </select>
        <button className="appointment-primary-btn" disabled={savingId === 'new'}>
          {savingId === 'new' ? <Loader2 size={16} className="spinning" /> : <UserPlus size={16} />} Add staff
        </button>
      </form>
      <p className="archive-intro">Invited staff appear above after completing account setup. Direct access can still be assigned to an existing authentication account. Deactivate access instead of deleting staff history.</p>
      <div className="staff-table-wrap">
        <table className="clinic-data-table">
          <thead><tr><th>Staff</th><th>Role</th><th>Doctor profile</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {staff.map((member) => (
              <tr key={member.user_id}>
                <td><strong>{member.full_name || member.email}</strong><small>{member.email}</small></td>
                <td>
                  <select value={member.role} onChange={(event) => setStaff((current) => current.map((item) => item.user_id === member.user_id ? { ...item, role: event.target.value } : item))}>
                    {ROLES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                  </select>
                </td>
                <td>
                  <select value={member.doctor_id || ''} disabled={member.role !== 'doctor'} onChange={(event) => setStaff((current) => current.map((item) => item.user_id === member.user_id ? { ...item, doctor_id: event.target.value } : item))}>
                    <option value="">Not linked</option>
                    {doctors.map((doctor) => <option value={doctor.id} key={doctor.id}>{doctor.name}</option>)}
                  </select>
                </td>
                <td><span className={`status-pill ${member.is_active ? 'status-pill--approved' : 'status-pill--cancelled'}`}>{member.is_active ? 'Active' : 'Inactive'}</span></td>
                <td className="staff-row-actions">
                  <button type="button" className="admin-action-btn" onClick={() => saveStaff(member, { role: member.role, doctor_id: member.doctor_id || null })} disabled={savingId === member.user_id}>{savingId === member.user_id ? <Loader2 size={15} className="spinning" /> : <Save size={15} />}</button>
                  <button type="button" className="admin-action-btn" onClick={() => saveStaff(member, { is_active: !member.is_active })}><CheckCircle2 size={15} /> {member.is_active ? 'Deactivate' : 'Activate'}</button>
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
