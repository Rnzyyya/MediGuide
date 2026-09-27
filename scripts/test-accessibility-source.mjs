import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const sourceRoot = path.resolve('src')

function jsxFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name)
    if (entry.isDirectory()) return jsxFiles(entryPath)
    return entry.name.endsWith('.jsx') ? [entryPath] : []
  })
}

function lucideNames(source) {
  const names = new Set()
  const importPattern = /import\s*\{([^}]*)\}\s*from\s*['"]lucide-react['"]/g

  for (const match of source.matchAll(importPattern)) {
    for (const specifier of match[1].split(',')) {
      const value = specifier.trim()
      if (!value) continue
      const [imported, local] = value.split(/\s+as\s+/)
      names.add((local || imported).trim())
    }
  }

  return names
}

test('Lucide icons are decorative or have an accessible name', () => {
  const violations = []

  for (const file of jsxFiles(sourceRoot)) {
    const source = fs.readFileSync(file, 'utf8')

    for (const name of lucideNames(source)) {
      const openingTag = new RegExp(`<${name}\\b((?:(?!>).)*)>`, 'gs')
      for (const match of source.matchAll(openingTag)) {
        if (/aria-hidden\s*=|aria-label\s*=/.test(match[1])) continue
        violations.push(`${path.relative(process.cwd(), file)}: <${name}>`)
      }
    }
  }

  assert.deepEqual(violations, [])
})

test('keyboard-focusable map targets have useful accessible names', () => {
  const source = fs.readFileSync(path.join(sourceRoot, 'pages', 'Map.jsx'), 'utf8')
  const markers = [...source.matchAll(/<Marker\b((?:(?!>).)*)>/gs)]

  assert.ok(markers.length >= 2)
  for (const marker of markers) assert.match(marker[1], /\balt=/)
  assert.match(source, /aria-label', 'AIC Health Hub San Pablo location map'/)
})
