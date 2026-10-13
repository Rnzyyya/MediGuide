import assert from 'node:assert/strict'
import test from 'node:test'
import { cycleDialogTab } from '../src/services/dialogKeyboard.js'

function fixture({ nodes = [{}, {}, {}], active = 0, shiftKey = false, ...keys } = {}) {
  const controls = nodes.map(({ disabled = false, visible = true, tabIndex = 0 }) => ({
    tabIndex, matches: () => disabled, getClientRects: () => visible ? [{}] : [],
    focus(options) { doc.activeElement = this; this.options = options },
  }))
  const doc = { activeElement: active === 'outside' ? {} : controls[active] }
  const dialog = { ownerDocument: doc, querySelectorAll: () => controls,
    contains: (element) => controls.includes(element),
    focus(options) { doc.activeElement = this; this.options = options },
  }
  let prevented = false
  const event = { currentTarget: dialog, key: 'Tab', shiftKey, ...keys,
    preventDefault() { prevented = true },
  }
  const run = () => { cycleDialogTab(event); return { prevented, active: doc.activeElement } }
  return { run, controls, dialog }
}

test('backward Tab from first control wraps to last and permits scrolling it into view', () => {
  const s = fixture({ shiftKey: true })
  assert.deepEqual(s.run(), { prevented: true, active: s.controls[2] })
  assert.deepEqual(s.controls[2].options, { preventScroll: false })
})

test('forward Tab from last control wraps to first', () => {
  const s = fixture({ active: 2 })
  assert.deepEqual(s.run(), { prevented: true, active: s.controls[0] })
  assert.deepEqual(s.controls[0].options, { preventScroll: false })
})

test('interior Tab navigation remains native in either direction', () => {
  for (const shiftKey of [false, true]) {
    const s = fixture({ active: 1, shiftKey })
    assert.deepEqual(s.run(), { prevented: false, active: s.controls[1] })
  }
})

test('disabled, hidden and negative-tabindex controls are excluded', () => {
  const s = fixture({ nodes: [{ disabled: true }, {}, { visible: false }, { tabIndex: -1 }, {}],
    active: 1, shiftKey: true })
  assert.deepEqual(s.run(), { prevented: true, active: s.controls[4] })
})

test('one remaining control keeps both Tab directions inside', () => {
  for (const shiftKey of [false, true]) {
    const s = fixture({ nodes: [{}], shiftKey })
    assert.deepEqual(s.run(), { prevented: true, active: s.controls[0] })
  }
})

test('empty dialog falls back to its own focus without throwing', () => {
  const s = fixture({ nodes: [] })
  assert.deepEqual(s.run(), { prevented: true, active: s.dialog })
})

test('unexpected outside focus returns to the appropriate edge', () => {
  for (const shiftKey of [false, true]) {
    const s = fixture({ active: 'outside', shiftKey })
    assert.deepEqual(s.run(), { prevented: true, active: s.controls[shiftKey ? 2 : 0] })
  }
})

test('Escape and browser modifier shortcuts are never intercepted', () => {
  for (const keys of [{ key: 'Escape' }, { altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
    const s = fixture(keys)
    assert.deepEqual(s.run(), { prevented: false, active: s.controls[0] })
  }
})
