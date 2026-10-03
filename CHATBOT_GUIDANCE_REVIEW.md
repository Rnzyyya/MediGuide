# Chatbot Guidance Clinical Review

Use this workflow to obtain specialist approval for OrthoGuide's self-care,
safety-screening, priority, and escalation wording. This review is separate from the
blinded conversation benchmark: the benchmark measures software behavior,
while this packet asks whether the patient-facing content is clinically
appropriate.

The current packet `backend/data/chatbot_guidance_review_packet_v2.csv`
has version `2026-10-03-v2` and contains 58 rows:

- 22 English and Filipino self-care profiles
- 8 targeted safety questions
- 12 same-day, emergency, and crisis escalation messages
- 16 English and Filipino priority messages across backend and browser fallback

Every row is linked to runtime content by SHA-256. Priority messages come from
`backend/data/chat_priority_copy.json`, consumed by both engines. Backend
urgency rules and fallback severity rules are not identical; review each
engine's wording separately. No triage threshold changed in this version.
The original 42-row v1 packet is preserved as historical evidence, but cannot
approve current v2 content. All v2 rows start pending, including unchanged copy.
The validator rejects deleted rows, added rows, edited identifiers, stale wording,
or altered hashes. The blank packet deliberately reports
`ready_for_clinical_use: false`.

The clinician reviews each scenario, intended action, and patient-facing
message as a clinical decision. The packet does not ask the reviewer to inspect
regular expressions or source code. Phrase detection remains covered by the
conversation benchmark and should also be tested with independently authored,
clinician-labeled prompts.

## Reviewer Instructions

1. Give `backend/data/chatbot_guidance_review_packet_v2.csv` to a licensed
   orthopedic physician who did not write the chatbot rules.
2. Review both language versions. A qualified Filipino-language reviewer
   should verify the Filipino wording if the physician is not fluent.
3. Do not edit `current_content`, `content_sha256`, or any scenario columns.
4. Set `decision` to `specialist-approved`, `revision-requested`, or `rejected`.
5. Complete `reviewer_name`, `reviewer_credentials`, `reviewed_at` in
   `YYYY-MM-DD` format, and `reviewer_notes` for every reviewed row.
6. For `revision-requested`, place the complete replacement wording in
   `proposed_revision`. Do not overwrite the current content.
7. Save the completed review under a new filename. Keep the blank packet and
   completed copy as separate thesis evidence.

Use synthetic scenarios only. Do not enter patient names, contact details,
medical records, or other identifiable health information in reviewer notes.

## Validation

Inspect the current pending packet and record both fingerprints:

```powershell
cd backend
.\venv\Scripts\python.exe -B guidance_review.py
```

Confirm that every row has received a decision:

```powershell
.\venv\Scripts\python.exe -B guidance_review.py path\to\completed-review.csv --require-reviewed
```

Require unanimous approval before describing the current wording as approved
for clinical use:

```powershell
.\venv\Scripts\python.exe -B guidance_review.py path\to\completed-review.csv --require-approved
```

If a reviewer requests revisions, implement them in the runtime, add regression
coverage, and generate a new versioned packet. The previous approval must not
be reused because the content fingerprints will change.

The validator verifies provenance and completeness; it cannot verify a
reviewer's identity, clinical qualifications, or the quality of the review.
Preserve the signed or otherwise authenticated original review alongside the
CSV.
