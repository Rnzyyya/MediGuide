import test from 'node:test'
import assert from 'node:assert/strict'
import { doctorAccountStatus } from '../src/services/doctorAccountStatus.js'

test('missing or failed lookup is not treated as an unlinked account', () => {
  assert.equal(doctorAccountStatus('doctor-1', null).label, 'Account status unavailable')
})
test('profiles without staff accounts are labelled explicitly', () => {
  assert.equal(doctorAccountStatus('doctor-1', []).label, 'No linked staff account')
  assert.equal(doctorAccountStatus('doctor-1', [{ doctor_id: 'other', role: 'doctor', is_active: true }]).label, 'No linked staff account')
})
test('only active doctor-role accounts count as linked access', () => {
  for (const member of [{ role: 'doctor', is_active: false }, { role: 'secretary', is_active: true }]) {
    assert.equal(doctorAccountStatus('doctor-1', [{ doctor_id: 'doctor-1', ...member }]).label, 'Access disabled')
  }
  assert.equal(doctorAccountStatus('doctor-1', [{ doctor_id: 'doctor-1', role: 'doctor', is_active: true }]).label, 'Linked account')
})
test('archived staff cannot supply active access', () => {
  assert.equal(doctorAccountStatus('doctor-1', [{ doctor_id: 'doctor-1', role: 'doctor', is_active: true, archived_at: '2026-09-01' }]).label, 'No linked staff account')
})
