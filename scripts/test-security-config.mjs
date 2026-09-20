import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

async function productionHeaders() {
  const source = await readFile(new URL('../vercel.json', import.meta.url), 'utf8')
  const config = JSON.parse(source)
  const route = config.headers.find(({ source: pattern }) => pattern === '/(.*)')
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
