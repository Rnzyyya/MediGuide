import { useEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowLeft, KeyRound, Loader2, RefreshCw, ShieldCheck } from 'lucide-react'
import { cancelClinicMfa, enrollClinicMfa, getClinicMfaFactors, verifyClinicMfa } from '../services/adminAuth'

export default function ClinicMfa({ initialSession, onVerified, onCancel }) {
  const [session, setSession] = useState(initialSession)
  const [factors, setFactors] = useState(null)
  const [factorId, setFactorId] = useState('')
  const [setup, setSetup] = useState(null)
  const [qrFailed, setQrFailed] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [retrySeconds, setRetrySeconds] = useState(0)
  const deadline = useRef(Math.min(initialSession.expires_at, Date.now() + 10 * 60 * 1000))
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)))
  const mounted = useRef(true)
  const busy = useRef(false)
  const codeInput = useRef(null)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    let active = true
    getClinicMfaFactors(initialSession).then(items => {
      if (!active) return
      const verified = items.filter(item => item.status === 'verified')
      setFactors(verified)
      setFactorId(verified[0]?.id || '')
    }).catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [initialSession])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)))
      setRetrySeconds(value => Math.max(0, value - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!remaining) { setSetup(null); setCode('') }
  }, [remaining])

  useEffect(() => {
    if (factorId && !pending) codeInput.current?.focus()
  }, [factorId, pending])

  async function run(action) {
    if (busy.current || !remaining || retrySeconds) return
    busy.current = true
    setPending(true)
    setError('')
    try {
      await action()
    } catch (err) {
      if (!mounted.current) return
      if (err.mfaSession) setSession(err.mfaSession)
      setError(err.message || 'Verification could not finish. Sign in again.')
      if (err.status === 429) setRetrySeconds(Math.min(300, Math.max(1, err.retryAfterSeconds || 60)))
      setCode('')
    } finally {
      busy.current = false
      if (mounted.current) setPending(false)
    }
  }

  function beginSetup() {
    return run(async () => {
      const enrollment = await enrollClinicMfa(session)
      if (!mounted.current) return
      setQrFailed(false)
      setSetup(enrollment)
      setFactorId(enrollment.id)
    })
  }

  function submit(event) {
    event.preventDefault()
    return run(async () => {
      const verified = await verifyClinicMfa(session, factorId, code)
      if (!mounted.current || Date.now() >= deadline.current) {
        await cancelClinicMfa(verified).catch(() => {})
        return
      }
      setSetup(null)
      setCode('')
      onVerified(verified)
    })
  }

  return (
    <section className="appointment-section admin-login-panel admin-mfa-panel" aria-labelledby="clinic-mfa-title">
      <div className="admin-login-heading">
        <span className="admin-login-icon"><ShieldCheck size={24} aria-hidden="true" /></span>
        <div>
          <h2 id="clinic-mfa-title">{factors?.length ? 'Verify your authenticator' : 'Secure your clinic account'}</h2>
          <p>Every clinic staff account requires an authenticator before workspace access.</p>
        </div>
      </div>
      <p className="admin-mfa-account">{session.user?.email}</p>
      {!remaining ? <p className="appointment-alert appointment-alert--error" role="alert">Verification session expired. Sign in again.</p>
        : <p className="admin-mfa-expiry">Session expires in {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</p>}
      {error && !factorId && <div className="appointment-alert appointment-alert--error" role="alert"><AlertCircle size={16} aria-hidden="true" /><span>{error}</span></div>}
      {remaining > 0 && factors === null && !error && <p role="status"><Loader2 size={16} className="spinning" aria-hidden="true" /> Checking authenticators...</p>}
      {remaining > 0 && factors === null && error && <button type="button" className="admin-action-btn" disabled={pending || retrySeconds > 0} onClick={() => run(async () => {
        const items = await getClinicMfaFactors(session)
        if (!mounted.current) return
        const verified = items.filter(item => item.status === 'verified')
        setFactors(verified)
        setFactorId(verified[0]?.id || '')
      })}><RefreshCw size={16} aria-hidden="true" /> Check again</button>}
      {remaining > 0 && factors?.length === 0 && !setup && <div className="admin-mfa-setup">
        <p>Add this account to your authenticator app. Starting a new setup replaces only unfinished OrthoGuide setups, never an active authenticator.</p>
        <button type="button" className="appointment-primary-btn" disabled={pending || retrySeconds > 0} onClick={beginSetup}>
          {pending ? <Loader2 size={17} className="spinning" aria-hidden="true" /> : <KeyRound size={17} aria-hidden="true" />} Set up authenticator
        </button>
      </div>}
      {remaining > 0 && setup && <div className="admin-mfa-setup">
        {setup.qr && !qrFailed ? <>
          <p>Scan this QR code with your authenticator app, or enter the setup key manually.</p>
          <img className="admin-mfa-qr" src={setup.qr} alt="Authenticator setup QR code. Keep this private." width="208" height="208" onError={() => setQrFailed(true)} />
        </> : <p role="status">The QR code could not be displayed. Add an account manually in your authenticator app using the private setup key below.</p>}
        <label className="appointment-field"><span>Private setup key</span><code className="admin-mfa-secret">{setup.secret}</code></label>
        <p className="admin-mfa-security-note">Keep the key private. Do not send it, your QR code, or verification codes to anyone. Keep your authenticator available for future sign-ins.</p>
      </div>}
      {remaining > 0 && factorId && <form className="admin-login-form" onSubmit={submit}>
        {error && <div className="appointment-alert appointment-alert--error" role="alert"><AlertCircle size={16} aria-hidden="true" /><span>{error}</span></div>}
        <fieldset disabled={pending || retrySeconds > 0} className="admin-mfa-fields">
          {factors?.length > 1 && <label className="appointment-field"><span>Authenticator</span><select value={factorId} onChange={event => { setFactorId(event.target.value); setCode('') }}>
            {factors.map(factor => <option value={factor.id} key={factor.id}>{factor.friendly_name}</option>)}
          </select></label>}
          <label className="appointment-field"><span>Six-digit verification code</span>
            <input ref={codeInput} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required
              value={code} onChange={event => setCode(event.target.value.replace(/[^0-9]/g, '').slice(0, 6))} />
          </label>
          <button className="appointment-primary-btn" type="submit" disabled={code.length !== 6}>
            {pending ? <Loader2 size={17} className="spinning" aria-hidden="true" /> : <ShieldCheck size={17} aria-hidden="true" />} Verify and continue
          </button>
        </fieldset>
      </form>}
      {retrySeconds > 0 && <p role="status">Too many attempts. Try again in {retrySeconds}s.</p>}
      <button type="button" className="admin-recovery-btn" disabled={pending} onClick={() => { setCode(''); setSetup(null); onCancel(session) }}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to sign in
      </button>
      <p className="admin-mfa-security-note">Lost your authenticator? Contact the system owner for identity-verified recovery. A password reset does not bypass MFA.</p>
    </section>
  )
}
