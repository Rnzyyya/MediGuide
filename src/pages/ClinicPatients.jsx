import { useEffect, useRef, useState } from 'react'
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FilePlus2,
  Loader2,
  Plus,
  Save,
  Search,
  Stethoscope,
  User,
  X,
} from 'lucide-react'
import {
  archivePatient,
  archivePatientDocument,
  archivePatientEncounter,
  createPatient,
  createPatientDocument,
  createPatientEncounter,
  createEncounterAmendment,
  getPatient,
  listPatients,
  restorePatientDocument,
  restorePatientEncounter,
  updatePatient,
  updatePatientDocument,
  updatePatientEncounter,
} from '../services/appointmentService'
import { useViewScope } from '../hooks/useViewScope'

const EMPTY_PATIENT = {
  full_name: '', date_of_birth: '', gender: '', complete_address: '',
  contact_number: '', email: '', company_name: '', hmo_provider: '',
  hmo_card_number: '', height_cm: '', weight_kg: '', clinical_notes: '',
}
const EMPTY_ENCOUNTER = {
  visit_date: new Date().toISOString().slice(0, 10), doctor_id: '',
  chief_complaint: '', diagnosis: '', treatment_plan: '', clinical_notes: '', status: 'draft',
}
const EMPTY_DOCUMENT = { title: '', document_type: 'diagnostic_result', file_url: '', notes: '', encounter_id: '' }
const EMPTY_AMENDMENT = { reason: '', amendment: '' }

function dateLabel(value) {
  if (!value) return 'Not provided'
  return new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
}

function dateTimeLabel(value) {
  if (!value) return 'Time unavailable'
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(new Date(value))
}

export default function ClinicPatients({ doctors, role, setError, setStatusMessage, guardMutation, writeBlocked }) {
  const isDoctor = role === 'doctor'
  const canWriteClinical = ['doctor', 'clinic_admin', 'super_admin'].includes(role)
  const canEditSharedClinicalNotes = ['clinic_admin', 'super_admin'].includes(role)
  const detailTabs = canWriteClinical ? ['profile', 'visits', 'documents'] : ['profile', 'visits']
  const [patients, setPatients] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [record, setRecord] = useState(null)
  const [profileForm, setProfileForm] = useState(EMPTY_PATIENT)
  const [encounterForm, setEncounterForm] = useState(EMPTY_ENCOUNTER)
  const [editingEncounterId, setEditingEncounterId] = useState('')
  const [amendingEncounterId, setAmendingEncounterId] = useState('')
  const [amendmentForm, setAmendmentForm] = useState(EMPTY_AMENDMENT)
  const [documentForm, setDocumentForm] = useState(EMPTY_DOCUMENT)
  const [editingDocumentId, setEditingDocumentId] = useState('')
  const [detailTab, setDetailTab] = useState('profile')
  const [showNewPatient, setShowNewPatient] = useState(false)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const listLoadId = useRef(0)
  const detailLoadId = useRef(0)
  const viewScope = useViewScope()
  const detailHeadingRef = useRef(null)
  const registerButtonRef = useRef(null)
  const [focusDetail, setFocusDetail] = useState(false)

  useEffect(() => {
    if (!focusDetail || !(selectedId || showNewPatient)) return
    detailHeadingRef.current?.focus({ preventScroll: true })
    detailHeadingRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    setFocusDetail(false)
  }, [focusDetail, selectedId, showNewPatient])

  async function loadPatients(page = pagination.page, query = appliedSearch) {
    if (!viewScope.isCurrent()) return
    const requestId = ++listLoadId.current
    setLoading(true)
    setPatients([])
    try {
      const data = await listPatients({ search: query, page })
      if (requestId !== listLoadId.current) return
      if (page > 1 && data.pagination?.pages < page) {
        await loadPatients(data.pagination.pages, query)
        return
      }
      setPatients(data.patients || [])
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 })
    } catch (error) {
      if (requestId === listLoadId.current) setError(error.message)
    } finally {
      if (requestId === listLoadId.current) setLoading(false)
    }
  }

  async function loadPatient(patientId, { focus = false } = {}) {
    if (!viewScope.isCurrent()) return
    const requestId = ++detailLoadId.current
    setDetailLoading(true)
    setFocusDetail(false)
    setRecord(null)
    setSelectedId('')
    setProfileForm(EMPTY_PATIENT)
    setEncounterForm(EMPTY_ENCOUNTER)
    setDocumentForm(EMPTY_DOCUMENT)
    setEditingEncounterId('')
    setAmendingEncounterId('')
    setAmendmentForm(EMPTY_AMENDMENT)
    setEditingDocumentId('')
    try {
      const data = await getPatient(patientId)
      if (requestId !== detailLoadId.current) return
      setSelectedId(patientId)
      setRecord(data)
      setProfileForm({ ...EMPTY_PATIENT, ...data.patient })
      setFocusDetail(focus)
    } catch (error) {
      if (requestId === detailLoadId.current) setError(error.message)
    } finally {
      if (requestId === detailLoadId.current) setDetailLoading(false)
    }
  }

  useEffect(() => {
    loadPatients(1, '')
    return () => {
      listLoadId.current += 1
      detailLoadId.current += 1
    }
  }, [])

  async function submitSearch(event) {
    event.preventDefault()
    const query = search.trim()
    setAppliedSearch(query)
    await loadPatients(1, query)
  }

  async function saveProfile(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = { ...profileForm }
      if (!canEditSharedClinicalNotes) delete payload.clinical_notes
      if (selectedId) {
        await updatePatient(selectedId, payload)
        if (!viewScope.isCurrent()) return
        setStatusMessage('Patient profile updated.')
        await loadPatient(selectedId)
      } else {
        const data = await createPatient(payload)
        if (!viewScope.isCurrent()) return
        setStatusMessage('Patient profile created.')
        setShowNewPatient(false)
        await loadPatients(1, appliedSearch)
        await loadPatient(data.patient.id)
      }
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function submitEncounter(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = { ...encounterForm }
      if (isDoctor) delete payload.doctor_id
      if (editingEncounterId) {
        await updatePatientEncounter(editingEncounterId, payload)
        if (!viewScope.isCurrent()) return
        setStatusMessage('Clinical encounter updated.')
      } else {
        await createPatientEncounter(selectedId, payload)
        if (!viewScope.isCurrent()) return
        setStatusMessage('Clinical encounter added.')
      }
      setEncounterForm(EMPTY_ENCOUNTER)
      setEditingEncounterId('')
      await loadPatient(selectedId)
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function submitAmendment(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await createEncounterAmendment(amendingEncounterId, { ...amendmentForm })
      if (!viewScope.isCurrent()) return
      setStatusMessage('Attributed amendment added. The completed record was not overwritten.')
      setAmendingEncounterId('')
      setAmendmentForm(EMPTY_AMENDMENT)
      await loadPatient(selectedId)
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function submitDocument(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      if (editingDocumentId) {
        await updatePatientDocument(editingDocumentId, { ...documentForm })
      } else {
        await createPatientDocument(selectedId, { ...documentForm })
      }
      if (!viewScope.isCurrent()) return
      setDocumentForm(EMPTY_DOCUMENT)
      setEditingDocumentId('')
      setStatusMessage(editingDocumentId ? 'Patient document updated.' : 'Patient document added.')
      await loadPatient(selectedId)
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function archiveRecord(type, id) {
    if (!window.confirm(`Archive this ${type}?`)) return
    setError('')
    try {
      if (type === 'patient record') {
        await archivePatient(id, 'Archived by clinic staff')
        if (!viewScope.isCurrent()) return
        setSelectedId('')
        setRecord(null)
        await loadPatients(1, appliedSearch)
      } else if (type === 'encounter') {
        await archivePatientEncounter(id, 'Archived by clinic staff')
        await loadPatient(selectedId)
      } else {
        await archivePatientDocument(id, 'Archived by clinic staff')
        await loadPatient(selectedId)
      }
      setStatusMessage(`${type[0].toUpperCase()}${type.slice(1)} archived.`)
    } catch (error) {
      setError(error.message)
    }
  }

  function startEncounterEdit(encounter) {
    setAmendingEncounterId('')
    setAmendmentForm(EMPTY_AMENDMENT)
    setEditingEncounterId(encounter.id)
    setEncounterForm({
      visit_date: encounter.visit_date || '', doctor_id: encounter.doctor_id || '',
      chief_complaint: encounter.chief_complaint || '', diagnosis: encounter.diagnosis || '',
      treatment_plan: encounter.treatment_plan || '', clinical_notes: encounter.clinical_notes || '',
      status: encounter.status || 'draft',
    })
  }

  function startDocumentEdit(document) {
    setEditingDocumentId(document.id)
    setDocumentForm({
      encounter_id: document.encounter_id || '',
      title: document.title || '',
      document_type: document.document_type || 'other',
      file_url: document.file_url || '',
      notes: document.notes || '',
    })
  }

  async function restoreRecord(type, id) {
    setError('')
    try {
      if (type === 'encounter') await restorePatientEncounter(id)
      if (type === 'document') await restorePatientDocument(id)
      if (!viewScope.isCurrent()) return
      setStatusMessage(`${type[0].toUpperCase()}${type.slice(1)} restored.`)
      await loadPatient(selectedId)
    } catch (error) {
      setError(error.message)
    }
  }

  const activeProfile = profileForm

  return (
    <section className="appointment-section patient-records-section">
      <div className="clinic-section-heading">
        <div className="appointment-section__title"><User size={18} aria-hidden="true" /><h2>Patient Records</h2></div>
        {!isDoctor && <button ref={registerButtonRef} className="admin-action-btn admin-action-btn--primary" type="button" onClick={() => { detailLoadId.current += 1; setDetailLoading(false); setSelectedId(''); setRecord(null); setProfileForm(EMPTY_PATIENT); setShowNewPatient(true); setDetailTab('profile'); setFocusDetail(true) }}><Plus size={16} aria-hidden="true" /> Register patient</button>}
      </div>

      <form className="patient-search" onSubmit={submitSearch}>
        <Search size={17} aria-hidden="true" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, contact number, or email" />
        <button className="admin-action-btn" type="submit">Search</button>
      </form>

      <div className="patient-records-layout">
        <div className="patient-directory">
          <div className="patient-directory__summary"><strong>{pagination.total}</strong><span>patient records</span></div>
          <div className="patient-directory__list">
            {loading && <p role="status">Loading patient records...</p>}
            {patients.map((patient) => (
              <button className={selectedId === patient.id ? 'active' : ''} type="button" key={patient.id} onClick={() => { setShowNewPatient(false); loadPatient(patient.id, { focus: true }) }}>
                <strong>{patient.full_name}</strong>
                <span>{patient.contact_number}</span>
                <small>{patient.appointment_count || 0} visits · Last: {dateLabel(patient.last_visit)}</small>
              </button>
            ))}
            {!loading && patients.length === 0 && <p className="appointment-empty">No matching patient records.</p>}
          </div>
          <nav className="patient-pagination" aria-label="Patient record pages">
            <button type="button" aria-label="Previous patient page" disabled={loading || pagination.page <= 1} onClick={() => loadPatients(pagination.page - 1)}><ChevronLeft size={16} aria-hidden="true" /></button>
            <span aria-live="polite">{pagination.page} / {pagination.pages}</span>
            <button type="button" aria-label="Next patient page" disabled={loading || pagination.page >= pagination.pages} onClick={() => loadPatients(pagination.page + 1)}><ChevronRight size={16} aria-hidden="true" /></button>
          </nav>
        </div>

        <div className="patient-detail">
          {(selectedId || showNewPatient) ? (
            <>
              <div className="patient-detail__header">
                <div><h3 ref={detailHeadingRef} tabIndex={-1}>{showNewPatient ? 'New patient' : record?.patient?.full_name}</h3><span>{showNewPatient ? 'Create a clinic patient profile' : `Patient no. ${selectedId.slice(0, 8).toUpperCase()}`}</span></div>
                {!showNewPatient && !isDoctor && <button type="button" disabled={writeBlocked} className="admin-action-btn" onClick={guardMutation(() => archiveRecord('patient record', selectedId))}><Archive size={15} aria-hidden="true" /> Archive</button>}
              </div>
              {!showNewPatient && (
                <div className="patient-detail-tabs">
                  {detailTabs.map((tab) => <button type="button" className={detailTab === tab ? 'active' : ''} onClick={() => setDetailTab(tab)} key={tab}>{tab === 'profile' ? 'Profile' : tab === 'visits' ? 'Visits' : 'Documents'}</button>)}
                </div>
              )}

              {(detailTab === 'profile' || showNewPatient) && (
                <form className="patient-profile-form" onSubmit={guardMutation(saveProfile)}>
                  <label><span>Full name *</span><input required value={activeProfile.full_name || ''} onChange={(event) => setProfileForm({ ...activeProfile, full_name: event.target.value })} /></label>
                  <label><span>Contact number *</span><input required value={activeProfile.contact_number || ''} onChange={(event) => setProfileForm({ ...activeProfile, contact_number: event.target.value })} /></label>
                  <label><span>Date of birth</span><input type="date" value={activeProfile.date_of_birth || ''} onChange={(event) => setProfileForm({ ...activeProfile, date_of_birth: event.target.value })} /></label>
                  <label><span>Gender</span><select value={activeProfile.gender || ''} onChange={(event) => setProfileForm({ ...activeProfile, gender: event.target.value })}><option value="">Not specified</option><option>Male</option><option>Female</option><option>Prefer not to say</option><option>Other</option></select></label>
                  <label className="span-2"><span>Complete address</span><input value={activeProfile.complete_address || ''} onChange={(event) => setProfileForm({ ...activeProfile, complete_address: event.target.value })} /></label>
                  <label><span>Email</span><input type="email" value={activeProfile.email || ''} onChange={(event) => setProfileForm({ ...activeProfile, email: event.target.value })} /></label>
                  <label><span>Company/workplace</span><input value={activeProfile.company_name || ''} onChange={(event) => setProfileForm({ ...activeProfile, company_name: event.target.value })} /></label>
                  <label><span>HMO provider</span><input value={activeProfile.hmo_provider || ''} onChange={(event) => setProfileForm({ ...activeProfile, hmo_provider: event.target.value })} /></label>
                  <label><span>HMO card number</span><input value={activeProfile.hmo_card_number || ''} onChange={(event) => setProfileForm({ ...activeProfile, hmo_card_number: event.target.value })} /></label>
                  <label><span>Height (cm)</span><input type="number" min="1" step="0.1" value={activeProfile.height_cm || ''} onChange={(event) => setProfileForm({ ...activeProfile, height_cm: event.target.value })} /></label>
                  <label><span>Weight (kg)</span><input type="number" min="1" step="0.1" value={activeProfile.weight_kg || ''} onChange={(event) => setProfileForm({ ...activeProfile, weight_kg: event.target.value })} /></label>
                  {canEditSharedClinicalNotes && <label className="span-2"><span>Clinical notes</span><textarea value={activeProfile.clinical_notes || ''} onChange={(event) => setProfileForm({ ...activeProfile, clinical_notes: event.target.value })} /></label>}
                  <div className="patient-form-actions span-2">{showNewPatient && <button type="button" className="admin-action-btn" onClick={() => { setShowNewPatient(false); setFocusDetail(false); registerButtonRef.current?.focus() }}><X size={15} aria-hidden="true" /> Cancel</button>}<button className="appointment-primary-btn" disabled={saving || writeBlocked}>{saving ? <Loader2 size={16} className="spinning" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />} Save profile</button></div>
                </form>
              )}

              {detailTab === 'visits' && !showNewPatient && (
                <div className="patient-record-tab">
                  {canWriteClinical && !amendingEncounterId && <form className="clinical-record-form" onSubmit={guardMutation(submitEncounter)}>
                    <input required type="date" value={encounterForm.visit_date} onChange={(event) => setEncounterForm({ ...encounterForm, visit_date: event.target.value })} />
                    {!isDoctor && <select value={encounterForm.doctor_id} onChange={(event) => setEncounterForm({ ...encounterForm, doctor_id: event.target.value })}><option value="">Attending physician</option>{doctors.map((doctor) => <option value={doctor.id} key={doctor.id}>{doctor.name}</option>)}</select>}
                    <input placeholder="Chief complaint" value={encounterForm.chief_complaint} onChange={(event) => setEncounterForm({ ...encounterForm, chief_complaint: event.target.value })} />
                    <textarea placeholder="Diagnosis (completed by physician)" value={encounterForm.diagnosis} onChange={(event) => setEncounterForm({ ...encounterForm, diagnosis: event.target.value })} />
                    <textarea placeholder="Treatment plan" value={encounterForm.treatment_plan} onChange={(event) => setEncounterForm({ ...encounterForm, treatment_plan: event.target.value })} />
                    <select value={encounterForm.status} onChange={(event) => setEncounterForm({ ...encounterForm, status: event.target.value })}><option value="draft">Draft</option><option value="completed">Completed</option></select>
                    <button className="appointment-primary-btn" disabled={saving || writeBlocked}><Stethoscope size={16} aria-hidden="true" /> {editingEncounterId ? 'Update encounter' : 'Add encounter'}</button>
                  </form>}
                  {canWriteClinical && amendingEncounterId && (
                    <form className="clinical-amendment-form" onSubmit={guardMutation(submitAmendment)}>
                      <strong>Add an amendment</strong>
                      <span>The completed encounter stays unchanged. Your correction will be attributed and timestamped.</span>
                      <input
                        required
                        minLength={3}
                        maxLength={500}
                        placeholder="Reason for amendment"
                        value={amendmentForm.reason}
                        onChange={(event) => setAmendmentForm({ ...amendmentForm, reason: event.target.value })}
                      />
                      <textarea
                        required
                        minLength={3}
                        maxLength={5000}
                        rows={3}
                        placeholder="Correction or additional clinical information"
                        value={amendmentForm.amendment}
                        onChange={(event) => setAmendmentForm({ ...amendmentForm, amendment: event.target.value })}
                      />
                      <div className="patient-form-actions">
                        <button type="button" className="admin-action-btn" onClick={() => { setAmendingEncounterId(''); setAmendmentForm(EMPTY_AMENDMENT) }}><X size={15} aria-hidden="true" /> Cancel</button>
                        <button className="appointment-primary-btn" disabled={saving || writeBlocked}>{saving ? <Loader2 size={16} className="spinning" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />} Add amendment</button>
                      </div>
                    </form>
                  )}
                  <div className="clinical-record-list">
                    {(record?.encounters || []).map((encounter) => {
                      const amendments = (record?.amendments || []).filter((item) => item.encounter_id === encounter.id)
                      return <div className="clinical-record-row" key={encounter.id}>
                        <div>
                          <strong>{dateLabel(encounter.visit_date)} · {encounter.doctor_name || 'Clinic staff'}</strong>
                          <span>{encounter.chief_complaint || 'No chief complaint'}</span>
                          {canWriteClinical && <small>{encounter.diagnosis || 'Diagnosis not recorded'}</small>}
                          {canWriteClinical && amendments.map((item) => <div className="clinical-amendment" key={item.id}>
                            <strong>Amendment: {item.reason}</strong>
                            <span>{item.amendment}</span>
                            <small>{item.author_email} · {dateTimeLabel(item.created_at)}</small>
                          </div>)}
                        </div>
                        {canWriteClinical && <div>
                          {encounter.status === 'completed'
                            ? <button type="button" onClick={() => { setEditingEncounterId(''); setAmendingEncounterId(encounter.id); setAmendmentForm(EMPTY_AMENDMENT) }}>Amend</button>
                            : <button type="button" onClick={() => startEncounterEdit(encounter)}>Edit</button>}
                          <button type="button" disabled={writeBlocked} onClick={guardMutation(() => archiveRecord('encounter', encounter.id))}>Archive</button>
                        </div>}
                      </div>
                    })}
                    {(record?.encounters || []).length === 0 && <p className="appointment-empty">No clinical encounters recorded.</p>}
                    {(record?.archived_encounters || []).length > 0 && <strong className="archived-subheading">Archived encounters</strong>}
                    {(record?.archived_encounters || []).map((encounter) => <div className="clinical-record-row clinical-record-row--archived" key={encounter.id}><div><strong>{dateLabel(encounter.visit_date)}</strong><span>{encounter.chief_complaint || 'Archived encounter'}</span></div>{canWriteClinical && <div><button type="button" disabled={writeBlocked} onClick={guardMutation(() => restoreRecord('encounter', encounter.id))}>Restore</button></div>}</div>)}
                  </div>
                </div>
              )}

              {canWriteClinical && detailTab === 'documents' && !showNewPatient && (
                <div className="patient-record-tab">
                  <form className="document-record-form" onSubmit={guardMutation(submitDocument)}>
                    <input required placeholder="Document title" value={documentForm.title} onChange={(event) => setDocumentForm({ ...documentForm, title: event.target.value })} />
                    <select aria-label="Linked encounter" required={isDoctor} value={documentForm.encounter_id} onChange={(event) => setDocumentForm({ ...documentForm, encounter_id: event.target.value })}><option value="">Linked encounter</option>{(record?.encounters || []).map((encounter) => <option value={encounter.id} key={encounter.id}>{dateLabel(encounter.visit_date)} - {encounter.chief_complaint || 'Consultation'}</option>)}</select>
                    <select value={documentForm.document_type} onChange={(event) => setDocumentForm({ ...documentForm, document_type: event.target.value })}><option value="diagnostic_result">Diagnostic result</option><option value="doctor_request">Doctor request</option><option value="hmo_card">HMO card</option><option value="company_id">Company ID</option><option value="other">Other</option></select>
                    <input required type="url" placeholder="Secure file or image link" value={documentForm.file_url} onChange={(event) => setDocumentForm({ ...documentForm, file_url: event.target.value })} />
                    <input placeholder="Notes" value={documentForm.notes} onChange={(event) => setDocumentForm({ ...documentForm, notes: event.target.value })} />
                    <button className="appointment-primary-btn" disabled={saving || writeBlocked}><FilePlus2 size={16} aria-hidden="true" /> {editingDocumentId ? 'Update document' : 'Add document'}</button>
                  </form>
                  <div className="document-record-list">
                    {(record?.documents || []).map((document) => <div className="document-record-row" key={document.id}><ClipboardList size={18} aria-hidden="true" /><div><strong>{document.title}</strong><span>{document.document_type.replaceAll('_', ' ')} · {dateLabel(document.created_at?.slice(0, 10))}</span></div><button type="button" onClick={() => startDocumentEdit(document)}>Edit</button><a href={document.file_url} target="_blank" rel="noreferrer" aria-label={`Open ${document.title}`}><ExternalLink size={16} aria-hidden="true" /></a><button type="button" disabled={writeBlocked} aria-label={`Archive ${document.title}`} onClick={guardMutation(() => archiveRecord('document', document.id))}><Archive size={15} aria-hidden="true" /></button></div>)}
                    {(record?.documents || []).length === 0 && <p className="appointment-empty">No patient documents recorded.</p>}
                    {(record?.archived_documents || []).length > 0 && <strong className="archived-subheading">Archived documents</strong>}
                    {(record?.archived_documents || []).map((document) => <div className="document-record-row document-record-row--archived" key={document.id}><Archive size={17} aria-hidden="true" /><div><strong>{document.title}</strong><span>{document.archive_reason || 'Archived'}</span></div><button type="button" disabled={writeBlocked} onClick={guardMutation(() => restoreRecord('document', document.id))}>Restore</button></div>)}
                  </div>
                </div>
              )}
            </>
          ) : <div className="patient-detail-empty" role={detailLoading ? 'status' : undefined}><User size={28} aria-hidden="true" /><strong>{detailLoading ? 'Loading patient...' : 'Select a patient'}</strong>{!detailLoading && <span>Open a profile to review visits and documents.</span>}</div>}
        </div>
      </div>
    </section>
  )
}
