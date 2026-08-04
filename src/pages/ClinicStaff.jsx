import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Save, ShieldCheck, UserPlus } from 'lucide-react'
import { createClinicStaff, listClinicStaff, updateClinicStaff } from '../services/appointmentService'

const ROLES = [
  ['super_admin', 'Super admin'],
  ['clinic_admin', 'Clinic admin'],
  ['doctor', 'Doctor'],
  ['secretary', 'Secretary'],
]

export default function ClinicStaff({ doctors, setError, setStatusMessage }) {
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
  const [form, setForm] = useState({ email: '', full_name: '', role: 'clinic_admin', doctor_id: '' })

  async function loadStaff() {
    setLoading(true)
    try {
      const data = await listClinicStaff()
      setStaff(data.staff || [])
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

  return (
    <section className="appointment-section">
      <div className="appointment-section__title"><ShieldCheck size={18} /><h2>Staff Access</h2></div>
      <form className="staff-create-form" onSubmit={addStaff}>
        <input required type="email" placeholder="Supabase user email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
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
      <p className="archive-intro">The email must already exist under Supabase Authentication. Deactivate access instead of deleting staff history.</p>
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
