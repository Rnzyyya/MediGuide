import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import test from 'node:test'
import { createAdminLayoutFixture } from './admin-layout-fixture.mjs'

const source = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('cleanup is super-admin-only and opens a preview instead of deleting', async () => {
  const page = await source('../src/pages/ClinicAdmin.jsx')
  assert.match(page, /activeTab === 'appointments' && adminRole === 'super_admin' &&/)
  assert.match(page, /onClick=\{guardStaffMutation\(handleRetentionPreview\)\}/)
  assert.match(page, /generation === retentionGeneration.current/)
  assert.match(page, /retentionPendingRef.current = true/)
  assert.match(page, /returnFocusRef=\{retentionTriggerRef\}/)
  assert.doesNotMatch(page, /anonymized_appointments|Anonymize expired/)
})

test('cleanup request carries explicit confirmation and reviewed token', async () => {
  const service = await source('../src/services/appointmentService.js')
  assert.match(service, /previewRetentionCleanup\(\)[\s\S]*?admin: true, cache: 'no-store'/)
  assert.match(service, /cleanupExpiredAppointmentData\(previewToken\)[\s\S]*?method: 'POST'[\s\S]*?confirm: true, preview_token: previewToken/)
})

test('dialog requires typed confirmation and prevents duplicate or uncertain retries', async () => {
  const dialog = await source('../src/pages/RetentionCleanupDialog.jsx')
  assert.match(dialog, /confirmation !== 'CLEANUP' \|\| !hasRecords \|\| submitting.current \|\| error/)
  assert.match(dialog, /submitting.current = true[\s\S]*?await onConfirm\(preview.preview_token\)/)
  assert.match(dialog, /disabled=\{!hasRecords \|\| confirmation !== 'CLEANUP' \|\| busy \|\| Boolean\(error\) \|\| writeBlocked\}/)
  assert.match(dialog, /lost response may mean cleanup already completed/)
  assert.match(dialog, /not full anonymization/)
  assert.match(dialog, /some uploads may already have been removed/)
})

test('native dialog retains keyboard, focus and short-screen scroll behavior', async () => {
  const dialog = await source('../src/pages/RetentionCleanupDialog.jsx')
  const css = await source('../src/pages/appointments.css')
  assert.match(dialog, /element.showModal\(\)/)
  assert.match(dialog, /previousFocus\?\.isConnected/)
  assert.match(dialog, /if \(!submitting.current\) onCancel\(\)/)
  assert.match(dialog, /role="alert"/)
  assert.match(css, /\.delete-record-dialog\s*\{[^}]*max-height:[^}]*overflow: auto;/s)
})

test('synthetic preview is read-only and cleanup cannot delete fixture records', async () => {
  const server = createAdminLayoutFixture()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = `http://127.0.0.1:${server.address().port}/api/privacy/retention-cleanup`
  try {
    const before = await (await fetch(url)).json()
    assert.equal(before.appointments, 2)
    assert.equal(before.preview_token.length, 64)
    assert.equal((await fetch(url, { method: 'POST' })).status, 405)
    assert.deepEqual(await (await fetch(url)).json(), before)
  } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
})
