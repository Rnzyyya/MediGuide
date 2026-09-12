import { useEffect, useState } from 'react'
import { Loader2, RotateCcw } from 'lucide-react'
import { listClinicStaff, restoreClinicStaff } from '../services/appointmentService'

export default function ArchivedStaff({ setStatusMessage }) {
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const data = await listClinicStaff({ archived: true })
      setMembers(data.staff || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function restore(member) {
    setBusyId(member.user_id)
    setError('')
    try {
      await restoreClinicStaff(member.user_id)
      setMembers((current) => current.filter((item) => item.user_id !== member.user_id))
      setStatusMessage(`${member.full_name || member.email} restored to Staff as inactive. Clinic access remains disabled.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="archive-group">
      <h3>Staff</h3>
      {loading && <p role="status">Loading archived staff...</p>}
      {error && <div role="alert"><p>{error}</p><button type="button" className="admin-action-btn" onClick={load} disabled={loading || Boolean(busyId)}>Retry</button></div>}
      {!loading && !error && members.length === 0 && <p className="appointment-empty">No archived staff accounts.</p>}
      {members.map((member) => (
        <article className="archive-row" key={member.user_id}>
          <div>
            <strong>{member.full_name || member.email}</strong>
            <span>{member.email}</span>
            <small>{member.role.replaceAll('_', ' ')} | Access disabled</small>
          </div>
          <button type="button" className="admin-action-btn" disabled={Boolean(busyId) || loading} onClick={() => restore(member)} aria-label={`Restore ${member.full_name || member.email} as inactive`}>
            {busyId === member.user_id ? <Loader2 size={15} className="spinning" /> : <RotateCcw size={15} />}
            Restore as inactive
          </button>
        </article>
      ))}
    </div>
  )
}
