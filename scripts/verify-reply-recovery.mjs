import { pathToFileURL } from 'node:url'

function originOnly(value) {
  const url = new URL(value)
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
      url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('Provide an HTTPS origin only (HTTP is allowed only for loopback fixtures).')
  }
  return url.origin
}

function requireCheck(condition, name) {
  if (!condition) throw new Error(`${name} failed.`)
}

function tokens(value) {
  return (value || '').split(',').map((token) => token.trim().toLowerCase())
}

export async function verifyReplyRecovery({ apiUrl, frontendUrl, request = fetch, timeoutMs = 30000 }) {
  const api = originOnly(apiUrl)
  const frontend = originOnly(frontendUrl)
  const unrelated = 'https://unrelated-recovery-check.invalid'
  requireCheck(frontend !== unrelated, 'Distinct untrusted origin')
  requireCheck(Number.isInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 60000, 'Bounded timeout')
  const checks = []
  async function read(path, method = 'GET', headers = {}) {
    try {
      return await request(`${api}${path}`, {
        method, headers, credentials: 'omit', redirect: 'error', cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch {
      // Never echo a remote error, response body, URL or credential into evidence.
      throw new Error('Public verification request failed; no write was attempted.')
    }
  }
  const health = await read('/api/health')
  requireCheck(health.status === 200, 'API health HTTP 200')
  let capability
  try { capability = await health.json() } catch { throw new Error('API health JSON failed.') }
  requireCheck(capability?.status === 'ok' && capability.clinic_reply_atomic === true &&
    capability.clinic_reply_retry_enabled === true, 'Atomic reply and recovery capabilities')
  checks.push('Atomic replies and recovery enabled')

  const receipt = await read('/api/clinic-messages/receipt')
  requireCheck(receipt.status === 401, 'Unauthenticated receipt denial')
  requireCheck(tokens(receipt.headers.get('cache-control')).includes('no-store'), 'Receipt no-store')
  await receipt.body?.cancel()
  checks.push('Unauthenticated receipts denied with no-store')

  const headers = {
    Origin: frontend,
    'Access-Control-Request-Method': 'GET',
    'Access-Control-Request-Headers': 'Authorization, Idempotency-Key',
  }
  const cors = await read('/api/clinic-messages/receipt', 'OPTIONS', headers)
  requireCheck(cors.status >= 200 && cors.status < 300, 'Receipt CORS status')
  requireCheck(cors.headers.get('access-control-allow-origin') === frontend, 'Exact frontend CORS origin')
  requireCheck(tokens(cors.headers.get('access-control-allow-methods')).includes('get'), 'Receipt CORS method')
  const allowedHeaders = tokens(cors.headers.get('access-control-allow-headers'))
  requireCheck(allowedHeaders.includes('authorization') && allowedHeaders.includes('idempotency-key'), 'Receipt CORS headers')
  await cors.body?.cancel()
  checks.push('Frontend receipt GET and required headers permitted')

  const denied = await read('/api/clinic-messages/receipt', 'OPTIONS', { ...headers, Origin: unrelated })
  requireCheck(!denied.headers.get('access-control-allow-origin'), 'Untrusted receipt CORS denial')
  await denied.body?.cancel()
  checks.push('Unrelated origin denied')
  return { scope: 'public-read-only', authenticatedRecoveryVerified: false, checks }
}

export async function main(args = process.argv.slice(2)) {
  if (args.length !== 2) {
    console.error('Usage: node scripts/verify-reply-recovery.mjs <api-origin> <frontend-origin>')
    return 1
  }
  try {
    const result = await verifyReplyRecovery({ apiUrl: args[0], frontendUrl: args[1] })
    for (const check of result.checks) console.log(`[PASS] ${check}`)
    console.log('Public read-only checks passed. Authenticated reply recovery is NOT verified.')
    return 0
  } catch {
    console.error('[FAIL] Public recovery verification failed. No records were written. Check configuration and service health.')
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main()
}
