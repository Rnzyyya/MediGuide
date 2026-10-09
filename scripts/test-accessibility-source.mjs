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

test('chat scrolls only its history and honors reduced motion', () => {
  const source = fs.readFileSync(path.join(sourceRoot, 'pages', 'Chat.jsx'), 'utf8')
  const scrolling = source.slice(source.indexOf('const scrollToBottom'), source.indexOf('const handleSendMessage'))
  assert.match(scrolling, /const area = messageListRef\.current/)
  assert.match(scrolling, /area\.scrollTo\(/)
  assert.match(scrolling, /top: area\.scrollHeight/)
  assert.match(scrolling, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches \? 'instant' : 'smooth'/)
  assert.doesNotMatch(source, /scrollIntoView/)
  assert.match(source, /new ResizeObserver\(\(\) => \{\s*if \(nearBottomRef\.current\) area\.scrollTo\(\{ top: area\.scrollHeight, behavior: 'instant' \}\)/)
  assert.match(source, /observer\.observe\(area\)/)
  assert.match(source, /return \(\) => observer\.disconnect\(\)/)
  const resetting = source.slice(source.indexOf('const handleReset'), source.indexOf('const handleDestination'))
  assert.match(resetting, /nearBottomRef\.current = true/)
})

test('chat mobile controls remain a named group with stable touch targets', () => {
  const source = fs.readFileSync(path.join(sourceRoot, 'pages', 'Chat.jsx'), 'utf8')
  const css = fs.readFileSync(path.join(sourceRoot, 'pages', 'pages.css'), 'utf8')
  assert.match(source, /className="chat-header__controls" role="group" aria-label="Conversation controls"/)
  assert.match(css, /\.chat-header__controls :is\(button, select\)\s*\{[^}]*min-width: 44px;[^}]*min-height: 44px;[^}]*flex-shrink: 0;/)
  assert.match(css, /@media \(max-width: 480px\)\s*\{\s*\.chat-header\s*\{\s*flex-wrap: wrap;/)
})

test('suggested replies use a bounded single row without reducing button targets', () => {
  const source = fs.readFileSync(path.join(sourceRoot, 'pages', 'Chat.jsx'), 'utf8')
  const css = fs.readFileSync(path.join(sourceRoot, 'pages', 'pages.css'), 'utf8')
  assert.match(source, /className="chat-quick-replies" role="group" aria-label="Suggested replies"/)
  const row = css.match(/\.chat-quick-replies\s*\{([^}]+)\}/)[1]
  assert.match(row, /overflow-x: auto/)
  assert.doesNotMatch(row, /flex-wrap: wrap/)
  assert.match(css, /\.chat-quick-replies > \.chat-chip-btn\s*\{[^}]*flex: 0 0 auto;[^}]*min-height: 44px;/)
  assert.match(css, /\.chat-send-btn\s*\{[^}]*width: 44px;[^}]*height: 44px;/)
})

test('both chat dialogs preserve native modality and guard Tab boundaries', () => {
  for (const name of ['PrivacyDialog.jsx', 'ChatBookingReviewDialog.jsx']) {
    const source = fs.readFileSync(path.join(sourceRoot, 'components', name), 'utf8')
    assert.match(source, /dialog\.showModal\(\)/)
    assert.match(source, /onKeyDown=\{cycleDialogTab\}/)
    assert.match(source, /onCancel=/)
    assert.match(source, /previousFocus\.focus\(\)/)
  }
})

test('booking review uses draft language for visible copy, options and accessible names', () => {
  const source = fs.readFileSync(path.join(sourceRoot, 'components', 'ChatBookingReviewDialog.jsx'), 'utf8')
  const chat = fs.readFileSync(path.join(sourceRoot, 'pages', 'Chat.jsx'), 'utf8')
  assert.match(source, /getChatBookingCopy\(draft\.language\)/)
  assert.match(source, /lang=\{draft\.language === 'filipino' \? 'fil' : 'en'\}/)
  assert.match(source, /aria-label=\{copy\.close\}/)
  assert.match(source, /Object\.entries\(copy\.severityOptions\)/)
  assert.match(source, /Object\.entries\(copy\.durationOptions\)/)
  assert.match(source, /<span>\{copy\.concern\} \*<\/span>/)
  assert.match(chat, /chatDestinationLabel\(message\.navigateTo, Boolean\(message\.bookingDraft\), message\.language\)/)
  assert.match(chat, /lang=\{message\.language === 'filipino' \? 'fil' : 'en'\}/)
})
