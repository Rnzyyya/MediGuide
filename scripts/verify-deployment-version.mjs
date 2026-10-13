import { pathToFileURL } from 'node:url'

const SHA = /^[a-f0-9]{40}$/i
const FIELDS = ['schema_version', 'component', 'commit_sha', 'source', 'dirty']

function validSha(sha) {
  return typeof sha === 'string' && sha.length === 40 && SHA.test(sha)
}

function check(condition, label) {
  if (!condition) throw new Error(`${label} failed.`)
}

function originOnly(value) {
  let url
  try { url = new URL(value) } catch { throw new Error('Invalid deployment origin.') }
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  check((url.protocol === 'https:' || (url.protocol === 'http:' && loopback)) &&
    !url.username && !url.password && !url.search && !url.hash && url.pathname === '/', 'HTTPS origin-only input')
  return url.origin
}

function validateRelease(data, component, expected) {
  check(data && typeof data === 'object' && !Array.isArray(data) &&
    Object.keys(data).length === FIELDS.length && FIELDS.every((field) => Object.hasOwn(data, field)), `${component} metadata fields`)
  check(data.schema_version === 1 && data.component === component, `${component} metadata schema`)
  check(validSha(data.commit_sha), `${component} known full commit`)
  const provider = component === 'frontend' ? 'vercel' : 'render'
  check((data.source === provider && data.dirty === null) ||
    (component === 'frontend' && data.source === 'git' && data.dirty === false), `${component} provider or clean Git source`)
  check(data.commit_sha.toLowerCase() === expected, `${component} expected commit match`)
}

async function boundedJson(response) {
  check(response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json', 'JSON content type')
  const reader = response.body?.getReader()
  check(reader, 'JSON response body')
  const chunks = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      check(size <= 65536, 'Bounded metadata response')
      chunks.push(value)
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    await reader.cancel().catch(() => {})
    throw new Error('Invalid or oversized deployment JSON.')
  } finally { reader.releaseLock() }
}

export async function verifyDeploymentVersion({ apiUrl, frontendUrl, expectedCommit, expectedBackendCommit = expectedCommit, request = fetch, timeoutMs = 60000 }) {
  check(validSha(expectedCommit), 'Expected full commit input')
  check(validSha(expectedBackendCommit), 'Expected backend full commit input')
  check(Number.isInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 120000, 'Bounded timeout')
  const api = originOnly(apiUrl)
  const frontend = originOnly(frontendUrl)
  const expected = expectedCommit.toLowerCase()
  const expectedBackend = expectedBackendCommit.toLowerCase()
  async function get(url) {
    let response
    try {
      response = await request(url, {
        method: 'GET', credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(timeoutMs),
      })
    } catch { throw new Error('Deployment GET failed; stopped without retry.') }
    if (response.status !== 200 || response.redirected) {
      await response.body?.cancel()
      throw new Error('Deployment endpoint unavailable; stopped without retry.')
    }
    try {
      check(response.headers.get('cache-control')?.split(',').some((value) => value.trim().toLowerCase() === 'no-store'), 'Uncached deployment metadata')
      return await boundedJson(response)
    } catch (error) {
      await response.body?.cancel().catch(() => {})
      throw error
    }
  }
  const client = await get(`${frontend}/release.json`)
  validateRelease(client, 'frontend', expected)
  const health = await get(`${api}/api/health`)
  check(health?.status === 'ok', 'API health')
  validateRelease(health.release, 'backend', expectedBackend)
  return {
    commits: { frontend: expected, backend: expectedBackend }, components: ['frontend', 'backend'],
    reportedCommitMatch: true, sameCommit: expected === expectedBackend, requests: 2, clinicalValidation: false,
  }
}

export async function main(args = process.argv.slice(2)) {
  if (args.length !== 3 && args.length !== 4) {
    console.error('Usage: node scripts/verify-deployment-version.mjs <api-origin> <frontend-origin> <full-frontend-sha> [full-backend-sha]')
    return 1
  }
  try {
    const result = await verifyDeploymentVersion({ apiUrl: args[0], frontendUrl: args[1], expectedCommit: args[2], expectedBackendCommit: args[3] })
    console.log(`[PASS] Frontend reports ${result.commits.frontend}; backend reports ${result.commits.backend}.`)
    console.log(`Expected commits match; same commit: ${result.sameCommit}. Two read-only GETs; no clinic writes.`)
    console.log('Reported release identity is not a cryptographic attestation or clinical/behavior validation.')
    return 0
  } catch (error) {
    console.error(`[FAIL] ${error.message}`)
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main()
