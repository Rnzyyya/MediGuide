# Bilingual Chatbot Display Checks

Observed: 2026-10-13. Researcher-authored software and presentation checks, not
clinical, diagnostic or population bilingual accuracy. Frozen packets are unchanged.

## Baseline And Changes

The corrected initial checks passed 3/6 in the browser fallback and 3/7 in Flask.
Failures were untranslated Filipino concern headings/labels, untranslated Flask
symptoms, missing canonical thigh display text, and the connecting side wording
(`kanan tuhod` instead of `kanang tuhod`). English output, localized leg followups
and retained warning routing already passed. The same initial checks now pass
6/6 and 7/7. Four later boundary/uncertainty checks per engine bring current
coverage to 10 frontend and 11 backend display tests, all passing.

Initial test-authoring assumptions expected the parser to recognize `hita` as a
canonical thigh and expected a fallback acknowledgment on a completed assessment.
Those assumptions were corrected before the baseline: the thigh display test uses
an explicit canonical context, and the fallback acknowledgment test uses its actual
clarification stage. These corrections are not product improvements.

`backend/data/chat_display_copy.json` is a shared, versioned presentation catalog.
Small JS/Python helpers translate exact known concern/symptom labels only. Known
NLP-generated injury variants retain their injury-concern meaning, not diagnoses.
Unknown labels/terms and English text remain unchanged. Backend rendering still
HTML-escapes labels; patient descriptions are not rewritten or translated. Booking
review now uses the same symptom-label helper rather than a separate translator.

Flask uses the shared Filipino body labels, including `thigh: hita` and `leg: binti`.
Side acknowledgments use `kaliwang`/`kanang`; canonical `left`/`right` state is
unchanged. Fallback concern headings and the nerve-concern label are localized.
No classifier, symptom extraction, severity/onset threshold, warning rule, self-care
advice, priority copy, model training, retention, role or booking logic changed.
Professional title `Orthopedic Specialist` is intentionally preserved.

SHA-256 fingerprints:

- `scripts/test-chat-display.mjs`:
  `243015ea5907b12774eca27dec907bc462c027c158cfdc85726ae18c93f3225a`
- `backend/test_chat_display.py`:
  `deb0465fa6900d3fb5ac815428d4c2dfaec3b6a083df95f4cf08276dcfe04a58`
- `backend/data/chat_display_copy.json`:
  `334e3c814e10830caaa81d237fd61f963d3d42b5839e53e66521f257b92bf775`

## Browser Evidence

Seven synthetic turns ran through a loopback-only fixture with no clinic routes
and database/external HTTP blocked. Healthy calls delegate to actual Flask chat.
The fixture recorded five calls: four real Flask responses and one injected outage.
Two remaining turns used the existing cooldown without automatic resending.

| Scenario | Observed result |
| --- | --- |
| Filipino Flask knee assessment | `kanang tuhod`, `Concern sa orthopedia`, `Concern sa tuhod o kasukasuan`, `sakit sa tuhod`, and unchanged known severity/onset labels. |
| Filipino self-care followup | Localized heading about tuhod and existing Filipino advice, with no repeated assessment. |
| Switch to English and ask what to avoid | Existing English heading/advice render correctly for the same knee concern. |
| New Filipino numbness concern | Existing safety screen is shown before general advice. |
| Answer Wala during outage | Fallback produces `Concern na may kaugnayan sa nerve` only after the clear answer. |
| Filipino fallback avoid followup | Localized heading about Kamay, existing advice and disclaimer. |
| New partial knee concern | `kanang Tuhod` acknowledgment asks for its own severity rather than inheriting the hand details. |

Desktop 1280x800 and mobile 320x640 / 390x844 layouts were checked. Neither mobile
page had horizontal overflow; long action text remains in the intentionally
scrollable suggested-reply row. Screenshots were saved and visually inspected:

- `chat-filipino-labels-flask.jpg`
- `chat-filipino-labels-fallback-320.jpg`

They are local synthetic proof artifacts, not patient records. Helpers were
stopped, temporary tabs closed and viewport overrides cleared. No sign-in,
appointment, reply, feedback, file, account, schema or other hosted-record changes
were performed. Forced production outage was not tested.

## Repeat And Limits

```powershell
rtk proxy npm.cmd run test:chat-display
rtk proxy npm.cmd run test:chat
rtk proxy npm.cmd run test:chat-booking-handoff
rtk proxy npm.cmd run test:chat-transport
rtk proxy npm.cmd run test:chat-continuity
rtk proxy npm.cmd run test:accessibility
rtk proxy npm.cmd run build
```

From `backend/`: `rtk proxy ./venv/Scripts/python.exe -B -m unittest
test_chat_display`, or the full `unittest discover -p "test_*.py"` suite.
The combined frontend/software suite passes 511/511, 444 backend tests pass, and
the production build passes. Presentation assertions and state preservation are
software checks, not independent clinician/language approvals. Unknown medical
terms may remain English; broader UI and advice intentionally retain existing
Taglish wording. This is not a claim of full translation or clinical accuracy.

## Release Status

Implementation `6438fcf41ffae585209aa24be4ef3c5ba761e201` is pushed. The public
frontend release check passed, but the API did not report that expected commit
on the initial check or one bounded recheck after 35 seconds. Therefore backend
deployment is NOT verified. Render's dashboard required sign-in, so build status
could not be inspected. Only public metadata/health GETs were used; no hosted
chat or clinic request was sent. Recheck the implementation API SHA plus the
latest frontend SHA after this documentation-only push; never treat mismatch
as a pass. Resolve deployment verification before claiming the live bot is updated.

## Next Task

First complete the backend deployment-version check above. The audit observed
that the current parser generalizes the patient word `hita`
to `leg`/`binti`. Adding the canonical display label does not fix that extraction.
Next, verify and improve precise body-part recognition with paired English,
Filipino and Taglish cases, starting with thigh/leg and their correction flows.
Keep new cases separate from frozen clinician packets and make no clinical
accuracy claim. Preserve all accounts/records and consumed live-write boundaries.
