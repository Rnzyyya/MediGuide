import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

async function productionHeaders() {
  const source = await readFile(new URL('../vercel.json', import.meta.url), 'utf8')
  const config = JSON.parse(source)
  const route = config.headers.find(({ source: pattern }) => pattern === '/(.*)')
  return Object.fromEntries(route.headers.map(({ key, value }) => [key.toLowerCase(), value]))
}

async function headersFor(source) {
  const raw = await readFile(new URL('../vercel.json', import.meta.url), 'utf8')
  const config = JSON.parse(raw)
  const route = config.headers.find(({ source: pattern }) => pattern === source)
  return Object.fromEntries(route.headers.map(({ key, value }) => [key.toLowerCase(), value]))
}

test('production app shell restricts cross-origin reads', async () => {
  const headers = await productionHeaders()

  assert.equal(headers['access-control-allow-origin'], 'https://medi-guide-opal.vercel.app')
  assert.equal(headers['cross-origin-resource-policy'], 'same-origin')
})

test('production CSP blocks inline scripts and style blocks', async () => {
  const headers = await productionHeaders()
  const policy = headers['content-security-policy']

  assert.match(policy, /script-src 'self'/)
  assert.doesNotMatch(policy, /script-src[^;]*'unsafe-(?:inline|eval)'/)
  assert.match(policy, /style-src 'self';/)
  assert.match(policy, /style-src-elem 'self';/)
  assert.match(policy, /style-src-attr 'unsafe-inline';/)
})

test('production headers retain core browser protections', async () => {
  const headers = await productionHeaders()

  assert.equal(headers['strict-transport-security'], 'max-age=31536000; includeSubDomains')
  assert.equal(headers['x-content-type-options'], 'nosniff')
  assert.equal(headers['x-frame-options'], 'DENY')
  assert.match(headers['content-security-policy'], /frame-ancestors 'none'/)
  assert.match(headers['content-security-policy'], /object-src 'none'/)
  assert.match(headers['content-security-policy'], /form-action 'self'/)
})

test('application shells are not retained by browser or intermediary caches', async () => {
  const appShellRoutes = [
    '/',
    '/index.html',
    '/chat',
    '/appointments',
    '/map',
    '/clinic-admin',
    '/staff-access',
    '/super-admin',
  ]

  for (const route of appShellRoutes) {
    const headers = await headersFor(route)
    assert.equal(headers['cache-control'], 'no-store', route)
  }
})

test('hashed assets keep long-lived immutable caching', async () => {
  const headers = await headersFor('/assets/(.*)')
  assert.equal(headers['cache-control'], 'public, max-age=31536000, immutable')
})

test('public release identity is not cached while assets remain immutable', async () => {
  const headers = await headersFor('/release.json')
  assert.equal(headers['cache-control'], 'no-store')
})
