import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createAdminLayoutFixture } from './admin-layout-fixture.mjs'

const page = readFileSync('src/pages/ClinicAdmin.jsx', 'utf8')
const css = readFileSync('src/pages/appointments.css', 'utf8')

test('archive categories expose accessible tabs and mount only the selected records', () => {
  assert.match(page, /role="tablist" aria-label="Archived record categories"/)
  assert.match(page, /role="tab" id=\{`archive-tab-\$\{category.id\}`\}/)
  assert.match(page, /aria-selected=\{archiveGroup === category.id\}/)
  assert.match(page, /tabIndex=\{archiveGroup === category.id \? 0 : -1\}/)
  assert.match(page, /role="tabpanel"/)
  for (const group of ['appointments', 'schedules', 'patients', 'doctors']) {
    assert.ok(page.includes(`{archiveGroup === '${group}' && <div className="archive-group">`))
  }
  for (const key of ['Home', 'End', 'ArrowLeft', 'ArrowRight']) assert.ok(page.includes(`event.key === '${key}'`))
})

test('archive loads only one paginated category and isolates delayed results and feedback', () => {
  const start = page.indexOf("if (activeTab === 'archive') {")
  const end = page.indexOf("if (['requests', 'appointments'].includes(activeTab))", start)
  const load = page.slice(start, end)
  assert.doesNotMatch(load, /Promise\.all|while\s*\(/)
  assert.match(load, /if \(archiveGroup === 'staff'\) return/)
  assert.match(load, /const data = await loaders\[archiveGroup\]\(\)/)
  assert.match(load, /if \(!isCurrentLoad\(\)\) return/)
  assert.match(load, /changeArchivePage\(archiveGroup, page - 1\)/)
  assert.match(page, /const workspaceView = activeTab === 'archive' \? `archive:\$\{archiveGroup\}` : activeTab/)
  assert.match(page, /useViewScope\(workspaceView, adminSession\)/)
  assert.match(page, /\[activeTab, archiveGroup, adminSession\]/)
  assert.match(page, /isLoading: isLoading && activeTab !== 'archive'/)
})

test('archive staff remains super-admin-only and category controls stay reachable on phones', () => {
  assert.match(page, /category.id !== 'staff' \|\| adminRole === 'super_admin'/)
  assert.match(page, /archiveGroup === 'staff' && adminRole === 'super_admin' && <ArchivedStaff/)
  assert.match(css, /\.archive-category-toolbar\s*\{[^}]*position: sticky;[^}]*top: 0;/s)
  assert.match(css, /\.archive-category-tabs\s*\{[^}]*flex-wrap: wrap;/s)
  assert.match(css, /\.archive-row small\s*\{[^}]*overflow-wrap: anywhere;/s)
})

test('large synthetic archives use bounded, independent pages across every category', async () => {
  const server = createAdminLayoutFixture({ archiveRecordCount: 65 })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const get = async path => (await fetch(base + path)).json()
  try {
    for (const group of ['appointments', 'schedules', 'patients', 'doctors', 'staff']) {
      const first = await get(`/api/${group}?archived=true&page=1`)
      const second = await get(`/api/${group}?archived=true&page=2`)
      const last = await get(`/api/${group}?archived=true&page=4`)
      assert.equal(first[group].length, 20)
      assert.equal(second[group].length, 20)
      assert.equal(last[group].length, 5)
      assert.equal(first.has_more, true)
      assert.equal(last.has_more, false)
      const id = group === 'staff' ? 'user_id' : 'id'
      assert.ok(first[group].every(record => !second[group].some(other => other[id] === record[id])))
      if (group === 'patients') assert.deepEqual(last.pagination, { page: 4, pages: 4, total: 65 })
    }
    assert.equal((await fetch(base + '/api/appointments?archived=true&page=0')).status, 400)
    assert.deepEqual(await get('/_fixture/mutation-counts'), {})
    assert.ok(Object.keys(await get('/_fixture/read-counts')).some(path => path.includes('page=4')))
  } finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
})

test('archive fixture validates size/role and can represent an empty archive', async () => {
  for (const archiveRecordCount of [-1, 501, 1.5]) assert.throws(() => createAdminLayoutFixture({ archiveRecordCount }), RangeError)
  assert.throws(() => createAdminLayoutFixture({ role: 'unknown' }), RangeError)
  const server = createAdminLayoutFixture({ archiveRecordCount: 0, role: 'clinic_admin' })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const base = `http://127.0.0.1:${server.address().port}`
    const data = await (await fetch(base + '/api/appointments?archived=true')).json()
    assert.deepEqual(data.appointments, [])
    assert.equal(data.has_more, false)
    const session = await (await fetch(base + '/api/admin/session')).json()
    assert.equal(session.user.role, 'clinic_admin')
  } finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
})
