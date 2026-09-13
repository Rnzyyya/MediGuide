# Blinded Clinician Chatbot Review

Use this workflow to obtain evidence that is separate from the development
fixtures. The committed review packet contains synthetic prompts but no expected
answers. A clinician or qualified panel reviewer must complete and freeze the
labels before anyone runs those prompts through OrthoGuide.

1. Give `backend/data/clinician_holdout_review_packet.csv` to a licensed
   clinician or qualified panel reviewer who did not write the chatbot rules.
2. Keep the reviewer away from the running chatbot, development fixtures, and
   source rules until labeling is complete.
3. Use synthetic details only. Do not add real patient names, contact details,
   diagnoses, or medical records.
4. Fill every applicable expected-result column. Every row needs at least one
   expected result; `emergency` and `language` should be labeled on every turn.
5. Save the completed CSV under a new name. Do not overwrite the blank packet.
6. Validate and freeze the completed labels before running the chatbot.

The supplied packet has 40 cases and 55 turns: 14 English, 13 Filipino/Tagalog,
and 13 Taglish cases. It covers ordinary orthopedic concerns, clarification,
correction, uncertainty, non-orthopedic inputs, negative safety controls, and
warning-sign scenarios. The case prompts were prepared by the development team,
so this is an independently labeled holdout, not a fully independently authored
test set. For stronger thesis evidence, ask the reviewer to create a second
30-50-case packet from the blank template.

Use `true` or `false` for boolean fields. Use `<none>` when a nullable field is
expected to be empty. Separate required reply phrases with `|`. Reviewer notes
are retained in the CSV but excluded from chatbot input and scoring.

Verify the blank packet structure and record its fingerprint:

```powershell
cd backend
.\venv\Scripts\python.exe -B clinician_holdout.py data\clinician_holdout_review_packet.csv --inspect-packet
```

Validate the completed labels without running the chatbot:

```powershell
cd backend
.\venv\Scripts\python.exe -B clinician_holdout.py path\to\completed-review.csv
```

After the labels are frozen, run the evaluation:

```powershell
.\venv\Scripts\python.exe -B clinician_holdout.py path\to\completed-review.csv --evaluate
```

Keep the original completed CSV, its modification timestamp, reviewer role, and
both SHA-256 fingerprints printed by the commands with the thesis evidence. The
source fingerprint identifies the exact CSV bytes; the case-set fingerprint
identifies the normalized labels used by the evaluator. The command rejects
reviews outside the required 30-50-case range unless the development-only
`--allow-outside-case-range` flag is supplied.

Report overall and per-language results, every failed check, and the emergency
false-negative count. Do not describe this as diagnostic accuracy: the chatbot
provides preliminary guidance and routing, not diagnosis.
