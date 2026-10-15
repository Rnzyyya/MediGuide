# Anatomy Coverage

Updated: 2026-10-15. Vocabulary/software coverage, not clinical accuracy.

## Agreed Priority

The user asked to prioritize orthopedic body-location coverage before the next
accuracy-improvement phase. The shared `backend/data/chat_anatomy.json` catalog
currently defines **83 locations or structure groups and 378 distinct terms**.
These include general tissues and an existing jaw-joint boundary; they are not
83 separate anatomical organs or an enumeration of every bone, joint or disease.
Every major patient-facing musculoskeletal region below has vocabulary entries.
It would be misleading to describe a finite dictionary as every possible body
part, colloquial expression or clinical condition being fully supported.

## Coverage Checklist

| Region | Recognized locations and structure groups |
| --- | --- |
| Neck and spine | Neck/cervical spine/nape, back, lower/lumbar back, upper back, middle/thoracic back, spine/vertebrae, sacrum, tailbone/coccyx, sacroiliac joint |
| Shoulder girdle | Shoulder, shoulder blade/scapula, collarbone/clavicle, rotator cuff |
| Arm and elbow | Arm, upper arm, forearm, biceps, triceps, humerus, radius bone/distal radius, ulna, elbow/olecranon |
| Wrist and hand | Wrist, carpal bones (including named carpal aliases), hand, palm, back of hand, knuckle, finger, thumb, index/middle/ring/little finger, metacarpal bones |
| Rib cage | Ribs/rib cage, sternum/breastbone; not generic chest pain assumed to be orthopedic |
| Pelvis and hip | Pelvis/pelvic-bone aliases, hip, groin, buttock/gluteal aliases; recognition does not establish a musculoskeletal cause |
| Thigh and lower leg | Thigh, hamstring, quadriceps, femur, leg, calf, shin, tibia, fibula |
| Knee | Knee, kneecap/patella, back of knee, meniscus, ACL/PCL/MCL/LCL, patellar tendon |
| Ankle and foot | Ankle/malleolus, Achilles tendon, foot, heel, sole, arch, top of foot/instep, ball of foot, midfoot/tarsal aliases, talus, metatarsals, plantar fascia, toe, big toe, little toe |
| General structures | Joint, muscle, bone, tendon, ligament, cartilage, bursa, nerve; these broad structures do not identify a precise site or diagnosis |
| Existing boundary | Jaw/TMJ remains recognized; this is not an expansion into general dental, head, eye or ear diagnosis |

Some technical names deliberately resolve to their region/group, not an
individual-bone diagnosis (for example, scaphoid to carpal bones). The catalog is
the exact versioned term-to-group specification. English, Filipino and mixed
messages can use its terms, but researcher-written Filipino labels still need
independent language review. Ambiguous `hinlalaki`, `hinliliit`, `pata`, `radius`
and `phalanges` ask for clarification instead of guessing a precise location.

## Implementation

Both engines share canonical terms, aliases, labels and broad parent regions.
Longer compound terms are normalized first so shoulder blade, back of knee,
big toe, etc. retain their identity. Common side/possessive words inside these
phrases are handled without altering laterality detection on the raw input.
Specific labels also reach localized symptoms, followups, structured feedback
and the patient-reviewed booking draft. No booking or feedback was submitted.
New nonspecific locations do not acquire an invented joint-specific display label.

Assessment anatomy is separate from `_normalize_for_model`: the existing trained
model's feature preprocessing, model artifact, training data and comparison-test
expectations were preserved. An early attempt to normalize all model inputs
changed historical experimental results and was removed, not accepted as an
accuracy improvement or tuned against the evaluation set.

Warning matching projects new locations to existing broad limb regions without
joining the original and translated copies. A discovered cross-copy false alarm
on denied calf coldness is covered. Separating the copies exposed an old urgent
ankle/chills regression that had passed for the wrong reason. Two explicit
joint-first English/Filipino patterns preserve that existing intended warning
on actual text, with negative controls. Existing urgency levels, pain thresholds
and advice text remain unchanged; warning recognition/routing did change and
requires independent review. This is not a comprehensive emergency rule audit.

## Evidence And Limitations

The initial development checks exercised all 375 exact catalog terms in ordinary pain
phrases in both engines, plus all-in-one details, selected languages, corrections,
new-concern isolation, negation, compound locations, warnings and ambiguity.
These catalog-derived checks verify implementation consistency, not independent
linguistic coverage. Natural-word-order probes are additional researcher-authored
examples. Existing development conversation expectations were not weakened.
Frozen independent-review packets were neither edited nor unblinded.

The later fixed 48-case phrase challenge improved from 17/48 fallback and 23/48
Flask to 48/48 each, with unchanged core expectations. It adds three literal
variants (378 terms total), known-phrase separator/possessive handling and broader
symptom-triggered ambiguity questions. `CHATBOT_ANATOMY_PHRASE_CHECKS.md` records
the per-language results, later guards, hashes, synthetic UI checks and limits.
The new set is researcher-authored development evidence, not an independent
unseen-language or clinical holdout. Counts below describe the earlier catalog
milestone; current phrase-task results are in that separate evidence document.

Selected frontend/software suite: **669/669**. Focused anatomy checks are 90
frontend tests and 89 backend methods (aliases are grouped within each part).
Final full backend suite: **589/589**, including the final clarification choices.
Production build passes. A later 106-method anatomy/behavior/baseline run also
passed after removing broader duplicate symptom descriptors. The historical
model-only comparison tests pass without changing their metric expectations;
this is reproducibility evidence, not a new model-accuracy claim.

Final synthetic browser run: ten turns, seven API requests, four real Flask
responses and three injected HTTP-503 failures. Three local-only turns cover
cooldown handling, an immediate forearm warning and a clarification-choice reply.
The run checks hand-versus-foot clarification and resolution, precise shoulder
blade labels without duplicate shoulder symptoms, patient booking review without
submission, forearm fallback and new-calf concern isolation. The last two turns
specifically verify the final targeted-choice UI during failure; backend choice
behavior is covered by automated tests. Earlier exploratory runs, including the
Filipino shin review, are not counted in these final counters. The fixture blocks
database/external requests. No hosted chat POST, booking, feedback, reply,
schedule, account or schema operation was made. Synthetic history/tabs were
cleared and only the verified temporary helper processes were stopped.

The verified screenshot `anatomy-clarification.jpg` is in the local Codex
visualization directory. DOM checks, rather than an unverified instantaneous
modal screenshot, establish the booking-review labels. This is local synthetic
verification, not hosted behavior or clinical testing. The cold/pale forearm
still uses the older injury-specific emergency wording; that copy audit remains
open, not solved by vocabulary expansion.

SHA-256:

- Anatomy catalog: `cb1898fc676275c627d5d05872576c92bdb33e64ccee9d28b4e4e7f66ffd3634`
- Shared text/warning rules: `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c`

```powershell
rtk npm run test:chat-anatomy
# Run from backend:
rtk proxy ./venv/Scripts/python.exe -B -m unittest test_chat_anatomy
```

Coverage counts cannot establish medical correctness, all-condition support,
warning sensitivity, unseen-language performance or diagnostic accuracy. Broader
regional/dialect variants, spelling errors, multiple simultaneous problems,
non-musculoskeletal causes and condition-specific safe advice remain review work.

## Primary References

Checked October 15, 2026:

- [AAOS OrthoInfo disease and condition index](https://www.orthoinfo.org/diseases--conditions/)
  supplies patient-facing body-region organization and named musculoskeletal structures.
- [AAOS pelvic fractures](https://www.orthoinfo.org/diseases--conditions/pelvic-fractures/)
  provides pelvis, sacrum and coccyx context.
- [AAOS Achilles tendon rupture](https://www.orthoinfo.org/diseases--conditions/achilles-tendon-rupture-tear)
  provides Achilles, calf and heel context.
- [NHS septic arthritis](https://www.nhs.uk/conditions/septic-arthritis/)
  supports retaining urgent handling for joint symptoms with systemic illness.

These sources do not approve this chatbot, its Filipino terminology, every alias,
its urgency rules or its advice. Preserve the independent review boundary.

## Next

Deployment checkpoint: implementation `8d85779cbac46c2e4517f59626240000ca5ec2b2`
is pushed. After the deployment interval, the two-read-only-GET verifier passed
both exact component identities and API health on `orthoguide.tech` and the
existing Render API. This verifies reported release identity, not hosted chatbot
behavior, clinical accuracy or cryptographic attestation. No hosted chat POST or
clinic operation was performed. A docs-only checkpoint may advance the frontend
SHA while Render retains this exact backend implementation; verify the explicitly
expected component identities separately.

The additional English/Filipino/Taglish development phrase challenge is now
implemented; see `CHATBOT_ANATOMY_PHRASE_CHECKS.md`. Independent language review
and open-ended/dialect coverage remain pending. Next audit response/advice quality
for recognized locations and remaining emergency-copy families, then obtain
qualified clinician/language review. Do not claim exhaustive coverage or 100%
accuracy from dictionary or researcher-authored phrase tests.
