# Assessment follow-up answers

Recorded: 2026-10-12. Researcher-authored implementation and regression evidence,
not independent clinical validation, diagnostic accuracy or complete bilingual
understanding. No clinician approval is claimed for the new reply wrappers.

## Behavior

After a completed assessment, bounded English/Filipino/Taglish questions select
three topics: general self-care, activities to avoid, and when to seek care.
Questions such as "What should I avoid?" now receive a short answer relevant to
the stored body part and broad concern, not the generic next-action menu or
another full severity/onset assessment. Exact booking commands still open the
booking flow; timing questions containing "appointment" are answered instead
of being mistaken for a booking command. Unrelated, dosing and diagnosis
requests do not match these follow-up patterns.

The reply reuses existing category/body-specific self-care and priority copy.
Self-care uses three existing items; avoidance uses the first relevant item and
an explicit activity-clearance limitation; seeking care uses existing priority
and assessment criteria. Body labels and dynamic items are HTML-escaped. No
patient text or question is appended to the symptom description, and corrected
severity/duration/side remain intact. Follow-ups omit the final-assessment
feedback marker, so they do not produce another feedback form. The subsequent
mixed-message task separates exactly one recognized question from known facts,
updates the assessment once and prioritizes safety/missing details before its
answer. See `CHATBOT_MIXED_FOLLOWUPS.md`. Unrecognized mixtures remain in the
existing symptom/safety pipeline. Phrase coverage is bounded, not general
natural-language question answering.

## Sources and safety

Reviewed on 2026-10-12:

- [NHS knee pain](https://www.nhs.uk/symptoms/knee-pain/): reducing painful knee
  loading and seeking assessment for significant pain/function changes.
- [NHS back pain](https://www.nhs.uk/conditions/back-pain/): remaining active as
  tolerated rather than prolonged bed rest, and seeking care for warning signs.
- [NHS sprains and strains](https://www.nhs.uk/conditions/sprains-and-strains/):
  protecting a recent injury and activity modification, not exercise clearance.

Existing treatment lists, triage thresholds, medicine policies and Philippine
emergency routing were not replaced. The new activity-limit wording expressly
does not clear a person to exercise, work or play sports. Uncertain assessment
details receive a limitation/referral rather than a tailored activity plan.

Safety screens now retain transient safety_outcome values clear, urgent or
uncertain. A later question, language switch or pain-score change cannot replace
an urgent/uncertain screen result with routine self-care. Successful "no" answers
record clear; an explicit new assessment clears unrelated screening state.
Old sessions whose screen outcome cannot be distinguished are re-screened before
routine follow-up advice. Current and stored warning phrases are checked before
recognized follow-ups. These are software safeguards, not proof of clinical
safety. New answers/wrappers must be included in a future versioned specialist
review packet; old approval cannot transfer. Frozen packets were not edited.

## Challenge and first-run evidence

`backend/data/chat_followup_challenge_v1.json` contains nine synthetic
conversations / 21 turns: three conversations / seven turns per initial English,
Filipino and Taglish cohort, covering all three topics. Labels were authored
before engine execution against `850477cc` and not edited afterward. Two common
safety acknowledgments were changed before inference to satisfy the existing
exact-text audit. The audit covers six development conversation files only, not
semantic/training independence. No patient information was used.

Challenge SHA-256:
`898a97b1d1d3aa0d135c2960a30655d59beac844e362f1f5ece20afeaa8fadfa`.
Wrapper schema 4 enables follow-up scenarios; schemas 1-3 and earlier datasets
remain unchanged.

| Engine | Initial input | Baseline conversations | Baseline turns | After conversations | After turns |
| --- | --- | --- | --- | --- | --- |
| Backend | English | 0/3 | 4/7 | 3/3 | 7/7 |
| Backend | Filipino | 0/3 | 4/7 | 3/3 | 7/7 |
| Backend | Taglish | 0/3 | 4/7 | 3/3 | 7/7 |
| Browser fallback | English | 0/3 | 4/7 | 3/3 | 7/7 |
| Browser fallback | Filipino | 0/3 | 4/7 | 3/3 | 7/7 |
| Browser fallback | Taglish | 0/3 | 4/7 | 3/3 | 7/7 |

All three follow-up replies failed selected content checks before implementation.
Passing the unchanged labels afterward is regression evidence, not an unseen
holdout or independent review of advice. A 3/3 cohort result has a descriptive
Wilson 95% interval of 43.85-100%. Turns are dependent. No positive emergencies
are in this new set, so its emergency sensitivity is not estimable. Separate
guard tests cover warnings, uncertain/urgent outcomes, legacy re-screening,
language changes, corrected details, routing, output escaping and feedback.

## Reproduce and verification

```powershell
rtk proxy backend\venv\Scripts\python.exe -B backend\evaluate_language_challenge.py --cases backend/data/chat_followup_challenge_v1.json
rtk proxy node --test scripts/test-chat-language-challenge.mjs scripts/test-chat.mjs
```

First-run reports are retained locally as
`output/chat-followup-baseline-2026-10-12.*`; final reports use
`output/chat-followup-current-2026-10-12.*`. The output directory is ignored;
this tracked table retains the first-run comparison. Invalid/unbalanced fixture
metadata and missing expectations fail before inference.

Verification: 338 focused frontend checks, 390 backend tests, production build,
the unchanged 150-conversation / 250-turn evaluation and all earlier input-language
challenge sets pass. Local browser checks use only a delayed database-free
fixture and cover Filipino avoidance and English care-timing follow-ups without
a repeated full assessment or feedback form. Hosted deployment smoke remains
pending. No live appointments, messages, accounts or schema changed.

Next: broader bilingual paraphrases and mixed follow-up questions reporting new
symptoms, with explicit checks that new warning signs cannot be missed.
Independent bilingual and blinded clinician review remain open.
