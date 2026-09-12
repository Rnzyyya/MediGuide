# Blinded Clinician Chatbot Review

Use this workflow to obtain evidence that is separate from the development
fixtures. The reviewer should create synthetic scenarios and expected results
before anyone runs them through OrthoGuide.

1. Make a copy of `backend/data/clinician_holdout_template.csv` outside the
   development fixture folder.
2. Ask a licensed clinician or qualified panel reviewer who did not write the
   chatbot rules to create English, Filipino/Tagalog, and Taglish conversations.
3. Use synthetic details only. Do not enter real patient names, contact details,
   diagnoses, or medical records.
4. Add one row per patient turn. Start `turn` at 1 for each `case_name` and keep
   turns sequential. Fill at least one expected-result column on every row.
5. Finish and freeze the labels before running either command below.

Use `true` or `false` for boolean fields. Use `<none>` when a nullable field is
expected to be empty. Separate required reply phrases with `|`. Reviewer notes
are retained in the CSV but excluded from chatbot input and scoring.

Validate the completed sheet without running the chatbot:

```powershell
cd backend
.\venv\Scripts\python.exe -B clinician_holdout.py path\to\completed-review.csv
```

After the labels are frozen, run the evaluation:

```powershell
.\venv\Scripts\python.exe -B clinician_holdout.py path\to\completed-review.csv --evaluate
```

Keep the original completed CSV, its modification timestamp, reviewer role, and
the report's SHA-256 fingerprint with the thesis evidence. Report overall and
per-language results, every failed check, and the emergency false-negative
count. Do not describe this as diagnostic accuracy: the chatbot provides
preliminary guidance and routing, not diagnosis.
