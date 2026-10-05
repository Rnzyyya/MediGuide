# Staff workspace layout checks

Verified locally: 2026-10-05. These are layout/interaction checks with synthetic
records, not live role-authorization or clinical evidence.

## Fixed

- The shift form now contains doctor, date, start, and end only. The unnecessary
  free-text label is removed from the UI, with the existing default retained in
  the payload. End time must be at least 30 minutes after start; invalid ranges
  focus End time and display an inline alert before making an API request.
  Save/refresh failures also appear beside the form. Success expires after five
  seconds, and changing workspace sections clears the shift notice.
- Direct staff URLs did not load `pages.css`, which owned the shared `.page`
  flex layout. The body is deliberately viewport-locked, so the staff content
  expanded outside its parent and could not scroll. The route shell now lives
  in globally loaded `App.css`, with constrained height/minimum sizes.
- The content panel owns vertical scrolling and keeps sections from shrinking.
  It is a labelled, keyboard-focusable region with a visible focus indicator.
- The desktop sidebar scrolls independently in short windows. A mobile-only
  landscape rule no longer hides desktop navigation labels.
- Doctors now precedes Availability in both DOM and visual order, rather than
  depending on CSS ordering that disagreed with keyboard/screen-reader order.
- Doctor cards stack when two columns would crowd their fields. Doctor names
  have a full-width edit row on desktop; narrow phones use single-column fields.
  Grid tracks and input minimum widths no longer cause horizontal overflow.
- Shift actions say Open shift or Close shift instead of Toggle. Doctor save,
  archive, and shift actions are disabled while a save is processing. An empty
  doctor-candidate list has an explicit empty state and disables Add Doctor.

## Evidence

The local fixture supplies four synthetic doctors and 18 shifts. It binds only
to loopback, rejects non-local origins, and rejects all record mutations. Its
login returns a fabricated local session; it is not real Supabase authentication.
No live doctor, account, appointment, or schedule was changed.

Before the fix at 1280x720, the staff page computed to `display: block`; its
content height and scroll height were both 2750px despite a 720px route parent.
After the fix, it computed to flex, with a 643px content viewport and a larger
scroll height. Wheel scrolling reached the exact bottom and last Archive action.
Focusing the content region and pressing End also reached its maximum scroll.

Screenshots and DOM measurements covered 1920x900, 1280x720, 1280x500,
768x600, 390x844, and 320x700. Phone/tablet content scroll width equals client
width. At 1280x500 the sidebar scrolls 86px, keeping Archive inside the viewport
and retaining its labels. Wide layouts retain two card columns; laptop layouts
stack cards. Viewport overrides were reset after checking.

All 244 frontend tests pass, including five new source/fixture checks; the
production build succeeds. Source checks alone do not establish rendered layout:
the browser measurements above provide separate local evidence. The live browser
session was signed out, so authenticated production layout was not exercised.

The subsequent scheduling simplification passes all 250 frontend tests and the
build. Native keyboard input followed by Save Shift reproduces the invalid-range
alert with End time focused. A valid-range submission to the read-only fixture
shows its intentional 405 error inline, without saving a record. Changing to
Staff clears the notice. At 390x844 the doctor/date are stacked and start/end
remain side by side; input widths and page scroll widths stay within the viewport.
Desktop 1280x800 also fits. This does not test a successful production shift save.

## Repeat

Run `rtk proxy node scripts/admin-layout-fixture.mjs` from the repository root.
In another process, configure Vite with process-scoped values only:

- `VITE_API_URL=http://127.0.0.1:5002`
- `VITE_SUPABASE_URL=http://127.0.0.1:5002`
- `VITE_SUPABASE_PUBLISHABLE_KEY=synthetic-fixture-only`

Run `rtk proxy npm.cmd run dev -- --host 127.0.0.1 --port 5178 --strictPort`.
Open `/super-admin?section=doctors` directly and use a synthetic email/password
only; the fixture does not validate or retain them. Never use real credentials.
Scroll both content and sidebar, focus the content region and press End, and
inspect narrow layouts. Stop both temporary processes after verification.

Run `rtk proxy npm.cmd run test:admin-layout` for source/fixture regressions.

Remaining: authenticated live layout confirmation, actual screen-reader testing,
and the previously planned same-request booking retry control. Existing clinical
review packets and backend authorization behavior remain unchanged.
