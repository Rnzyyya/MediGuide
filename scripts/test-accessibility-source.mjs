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

test('chat keeps drafting available and provides keyboard-scrollable history', () => {
  const source = fs.readFileSync(path.join(sourceRoot, 'pages', 'Chat.jsx'), 'utf8')
  const textarea = source.match(/<textarea\b([\s\S]*?)\/>/)[1]
  assert.match(textarea, /disabled=\{!hasChatConsent\}/)
  assert.doesNotMatch(textarea, /disabled=\{isLoading/)
  assert.match(source, /role="log"[^>]*aria-live="off"[^>]*tabIndex=\{0\}/)
  assert.match(source, /!e\.shiftKey && !e\.nativeEvent\.isComposing/)
  assert.match(source, /pendingRef\.current \|\| !hasChatConsent/)
  const responseHandling = source.slice(source.indexOf('const result = await'), source.indexOf('const handleChipClick'))
  assert.doesNotMatch(responseHandling, /\.focus\(/)
  assert.doesNotMatch(responseHandling, /setInput\(/)
})

test('chat announces replies separately without repeating hidden guidance or timestamps', () => {
  const source = fs.readFileSync(path.join(sourceRoot, 'pages', 'Chat.jsx'), 'utf8')
  assert.match(source, /role="status" aria-live="polite" aria-atomic="true"/)
  assert.match(source, /role="alert" aria-atomic="true"/)
  assert.match(source, /announcement && !announcement\.emergency/)
  assert.match(source, /announcement\?\.emergency &&/)
  assert.match(source, /latest\?\.type !== 'bot'/)
  assert.match(source, /data-message-id="\$\{latest\.id\}"\] \.message__text/)
  assert.match(source, /cloneNode\(true\)/)
  assert.match(source, /details:not\(\[open\]\)/)
  assert.match(source, /<span key=\{announcement\.id\}>/)
  const message = fs.readFileSync(path.join(sourceRoot, 'components', 'Message.jsx'), 'utf8')
  assert.match(message, /role="article"/)
  assert.match(message, /dateTime=\{timestamp\.toISOString\(\)\}/)
})
