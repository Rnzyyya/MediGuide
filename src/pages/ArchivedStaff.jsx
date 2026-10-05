import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2, RotateCcw } from 'lucide-react'
import { listClinicStaff, restoreClinicStaff } from '../services/appointmentService'
import { useViewScope } from '../hooks/useViewScope'

export default function ArchivedStaff({ setStatusMessage, guardMutation, writeBlocked }) {
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const loadId = useRef(0)
  const viewScope = useViewScope()

  async function load(nextPage = page) {
    if (!viewScope.isCurrent()) return
    const requestId = ++loadId.current
    setLoading(true)
    setMembers([])
    setError('')
    try {
      const data = await listClinicStaff({ archived: true, page: nextPage })
      if (requestId !== loadId.current) return
      if (!Array.isArray(data.staff) || typeof data.has_more !== 'boolean') {
        throw new Error('The clinic service needs an update before it can show all archived staff.')
      }
      if (nextPage > 1 && data.staff.length === 0) {
        await load(nextPage - 1)
        return
      }
      setPage(nextPage)
      setMembers(data.staff)
      setHasMore(data.has_more)
    } catch (err) {
      if (requestId === loadId.current) setError(err.message)
    } finally {
      if (requestId === loadId.current) setLoading(false)
    }
  }

  useEffect(() => {
    load()
    return () => { loadId.current += 1 }
  }, [])

  async function restore(member) {
    setBusyId(member.user_id)
    setError('')
    try {
      await restoreClinicStaff(member.user_id)
      if (!viewScope.isCurrent()) return
      setStatusMessage(`${member.full_name || member.email} restored to Staff as inactive. Clinic access remains disabled.`)
      await load(page)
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
      {error && <div role="alert"><p>{error}</p><button type="button" className="admin-action-btn" onClick={() => load(page)} disabled={loading || Boolean(busyId)}>Retry</button></div>}
      {!loading && !error && members.length === 0 && <p className="appointment-empty">No archived staff accounts.</p>}
      {members.map((member) => (
        <article className="archive-row" key={member.user_id}>
          <div>
            <strong>{member.full_name || member.email}</strong>
            <span>{member.email}</span>
            <small>{member.role.replaceAll('_', ' ')} | Access disabled</small>
          </div>
          <button type="button" className="admin-action-btn" disabled={Boolean(busyId) || writeBlocked || loading} onClick={guardMutation(() => restore(member))} aria-label={`Restore ${member.full_name || member.email} as inactive`}>
            {busyId === member.user_id ? <Loader2 size={15} className="spinning" aria-hidden="true" /> : <RotateCcw size={15} aria-hidden="true" />}
            Restore as inactive
          </button>
        </article>
      ))}
      {(page > 1 || hasMore) && (
        <nav className="admin-pagination" aria-label="Staff archive pages">
          <button className="admin-action-btn" type="button" disabled={loading || Boolean(busyId) || page === 1} onClick={() => load(page - 1)}><ChevronLeft size={16} aria-hidden="true" /> Previous</button>
          <span aria-live="polite">Page {page}</span>
          <button className="admin-action-btn" type="button" disabled={loading || Boolean(busyId) || !hasMore} onClick={() => load(page + 1)}>Next <ChevronRight size={16} aria-hidden="true" /></button>
        </nav>
      )}
    </div>
  )
}
