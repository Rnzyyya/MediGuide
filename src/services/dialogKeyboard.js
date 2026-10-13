const TAB_STOPS = 'button, a[href], input, select, textarea, summary, [tabindex]'

// Native modality remains in charge; keep Tab at the dialog's visible edges.
export function cycleDialogTab(event) {
  if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
  const dialog = event.currentTarget
  const stops = [...dialog.querySelectorAll(TAB_STOPS)].filter((element) =>
    element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length > 0,
  )
  const first = stops[0]
  const last = stops.at(-1)
  const active = dialog.ownerDocument.activeElement
  const outside = !dialog.contains(active)
  if (!first || (event.shiftKey && (active === first || outside))
    || (!event.shiftKey && (active === last || outside))) {
    event.preventDefault()
    const target = (event.shiftKey ? last : first) || dialog
    target.focus({ preventScroll: false })
  }
}
