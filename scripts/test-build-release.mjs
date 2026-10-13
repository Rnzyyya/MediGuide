import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { frontendRelease, releaseManifestPlugin } from './build-release.mjs'

const COMMIT = 'a'.repeat(40)
const unknown = { schema_version: 1, component: 'frontend', commit_sha: null, source: 'unknown', dirty: null }

test('provider metadata is strictly allowlisted and normalized without reading Git', () => {
  const result = frontendRelease({ VERCEL_GIT_COMMIT_SHA: COMMIT.toUpperCase(), SECRET: 'do-not-publish', VERCEL_URL: 'private' }, () => { throw new Error('Should not read Git') })
  assert.deepEqual(result, { ...unknown, commit_sha: COMMIT, source: 'vercel' })
  assert.doesNotMatch(JSON.stringify(result), /do-not-publish|private|SECRET|VERCEL_URL/)
})

test('malformed or empty provider SHA stays unknown even when Git has a commit', () => {
  for (const sha of ['', 'a'.repeat(7), `${COMMIT}\n`, ` ${COMMIT}`, 'z'.repeat(40), null, 123]) {
    assert.deepEqual(frontendRelease({ VERCEL_GIT_COMMIT_SHA: sha }, () => ({ sha: COMMIT, dirty: false })), unknown)
  }
})

test('local builds disclose dirty tracked or untracked source without claiming provider identity', () => {
  for (const dirty of [true, false]) {
    assert.deepEqual(frontendRelease({}, () => ({ sha: COMMIT, dirty })), { ...unknown, commit_sha: COMMIT, source: 'git', dirty })
  }
})

test('unavailable or invalid local Git does not break the build or invent a version', () => {
  assert.deepEqual(frontendRelease({}, () => { throw new Error('secret details') }), unknown)
  for (const metadata of [{ sha: 'short', dirty: false }, { sha: COMMIT, dirty: null }, { sha: `${COMMIT}\n`, dirty: false }]) {
    assert.deepEqual(frontendRelease({}, () => metadata), unknown)
  }
})

test('build-only plugin emits an independent JSON asset with no environment dump', () => {
  const plugin = releaseManifestPlugin({ env: { VERCEL_GIT_COMMIT_SHA: COMMIT, SECRET: 'hidden' } })
  const files = []
  assert.equal(plugin.apply, 'build')
  plugin.generateBundle.call({ emitFile: (file) => files.push(file) })
  assert.equal(files.length, 1)
  assert.equal(files[0].fileName, 'release.json')
  assert.equal(files[0].type, 'asset')
  assert.deepEqual(JSON.parse(files[0].source), { ...unknown, commit_sha: COMMIT, source: 'vercel' })
})

test('PWA version endpoints bypass offline cache while ordinary assets still use the worker', async () => {
  const listeners = {}
  let cacheReads = 0
  const source = await readFile(new URL('../public/serviceWorker.js', import.meta.url), 'utf8')
  runInNewContext(source, {
    self: { location: { origin: 'https://site.example.invalid' }, addEventListener: (name, handler) => { listeners[name] = handler } },
    URL, console: { log() {} }, caches: { match: async () => { cacheReads++; return new Response('cached asset') } },
  })
  for (const path of ['/release.json', '/release.json?check=1', '/api/health']) {
    listeners.fetch({ request: new Request(`https://site.example.invalid${path}`), respondWith() { assert.fail('Must bypass worker cache') } })
  }
  assert.equal(cacheReads, 0)
  let handled
  listeners.fetch({ request: new Request('https://site.example.invalid/assets/app.js'), respondWith(result) { handled = result } })
  assert.equal(await (await handled).text(), 'cached asset')
  assert.equal(cacheReads, 1)
})
