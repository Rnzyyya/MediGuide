# Precise Body Location Checks

Date: 2026-10-13. Researcher-authored development software checks only.
Independent clinician and language review remain pending.

## Problem And Scope

Both engines translated `hita` to `leg`, while English `thigh` was absent from
their extracted-location lists. This mislabeled thigh complaints as `binti` and
could merge a new thigh complaint with existing leg details.

Both now preserve canonical `thigh` and `leg` separately, recognize plural
`thighs`, and recognize `dalawang hita/thighs` as bilateral. Existing laterality
and correction policy are reused. The booking display catalog already supports
both locations. Assessment normalization excludes bounded noun-first thigh/leg
symptom denials such as `No thigh pain`, not arbitrary clauses or warnings.
Raw warning input is unchanged. This does not cover every body-location denial,
misspelling or colloquial phrase.

No training data, learned model, warning patterns, triage thresholds, clinical
advice, frozen reviewer packet, hosted record or account was edited. Existing
general joint advice remains the same for thigh and leg; this is not a claim
that location-specific advice has been clinically validated.

## Reproducible Checks

```powershell
rtk npm run test:chat-body-location
rtk proxy ./backend/venv/Scripts/python.exe -B -m unittest discover -s backend -p test_chat_body_location.py
```

Ten paired inputs cover English, Filipino and Taglish thigh/leg descriptions,
including English plural and Filipino bilateral phrases. Other checks cover
multiple locations, bounded denial/word boundaries, same-body side correction,
new-concern severity/onset isolation, localized followup/booking review and an
already-supported raw emergency phrase.

- Corrected baseline: fallback 7/16 passed; backend 2/7 test methods passed
  (the ten paired inputs are subtests of one method). No expectations changed
  after the location implementation.
- Same checks after implementation: fallback 16/16; backend 7/7.
- Later advice/category preservation and explicit-location correction guards:
  current fallback 18/18 and backend 9/9. These guard reuse of existing advice,
  not medical correctness.
- Selected frontend/software suite: 535/535. Full backend run: 456/456;
  after adding the explicit-location correction guard, the focused backend run
  passes 9/9. Production build and whitespace checks pass.
- The first draft emergency test used a previously unrecognized paraphrase;
  it was replaced before baseline with a known supported phrase to test unchanged
  priority. The unrecognized wording is explicitly retained below as open work.
- Existing 103-case ablation fingerprint is unchanged. Model-only routing now
  38/48 versus historical 37/48 because its shared normalization changed; it
  still has zero out-of-scope rejection and zero emergency/urgent detection.
  Rule-only and hybrid remain 103/103 on development cases only.

Current test file SHA-256 identifiers:

- `scripts/test-chat-body-location.mjs`:
  `ecec5ef92680012d9f0ea13e1f7718fd8dd7a93da1a5ca566a47454a383675e8`
- `backend/test_chat_body_location.py`:
  `57bb3e154430904748f3f03914903d041fcbd8e9dbeaa0e5950324b597ab8189`
- Unchanged shared warning/rule file `backend/data/chat_rules.json`:
  `4dc4af3cf331d505948316a1756cc9a054e8290603b6136fb7435246bf7bedfd`

## Local Browser Evidence

The opt-in `chat_transport_fixture.py --synthetic-only` blocked database and
external API operations. The frontend used only `http://127.0.0.1:5202`.
Nine synthetic turns exercised:

1. Filipino right thigh assessment: `kanang hita` and `sakit sa hita`.
2. Filipino followup retaining `hita`.
3. Booking action and review: `Kanang hita`, symptoms and original description;
   review cancelled without continuing to booking or submitting a form.
4. English left thigh assessment.
5. Same-body right-side correction keeping mild severity and a few days.
6. New leg complaint requesting severity rather than borrowing thigh details.
7. Taglish thigh assessment after injected HTTP 503.
8. New Filipino leg complaint under fallback requesting its own severity.
9. Already-supported inner-thigh/bladder warning bypassing the failed API.

Final fixture counters: 7 API requests, 6 real Flask responses, 1 injected
failure. The other two turns used cooldown fallback and immediate raw-warning
routing respectively. No feedback, appointments, replies, files or accounts
were submitted. This is not a hosted-outage or authenticated clinical test.

Screenshot: `thigh-review-desktop.jpg` in the local Codex visualization directory.

## Deployment Checkpoint

Implementation `cee7952843571e6090dca098dfbead41fe605d3b` is pushed. The first
strict version check failed while the previous frontend release was serving.
Render showed the exact new automatic deployment in progress. A later check
passed with both public frontend metadata and API health reporting the exact
implementation SHA, via two read-only GETs. No hosted chatbot POST or clinic
write was performed. Release identity/health does not prove hosted behavior or
clinical validity. Subsequent docs-only releases can advance frontend metadata
without changing the backend implementation.

## Next Priority

Both engines failed to escalate this synthetic wording during test authoring:

`I have numbness around my groin and inner thigh and cannot control my bladder.`

The supported positive control is:

`My inner thigh has numbness and bladder control trouble.`

The rules match some word orders but miss this reverse-order/verb paraphrase.
Address it next with primary clinical references, narrowly bounded paired
English/Filipino/Taglish positives and negated/benign controls, and regression
checks for raw warning precedence. Do not claim emergency recall from the one
supported positive control here, and do not tune against frozen review packets.
