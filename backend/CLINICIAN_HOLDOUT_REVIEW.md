# Clinician holdout review

This workflow measures held-out chatbot behavior. It does not measure diagnostic
accuracy, and a passing score does not establish clinical safety.

## Review design

- Use `data/clinician_holdout_review_packet.csv`, which contains 40 conversations
  and 55 turns with no expected answers.
- Have two qualified reviewers label separate copies independently. Reviewers
  must not see chatbot responses, model predictions, or each other's labels.
- Do not edit `case_name`, `turn`, or `patient_message`. The comparison tool
  verifies every prompt against the frozen packet and rejects changed order or text.
- Keep reviewer identities and signed consent or qualification records in the
  research team's protected study records, not in this public repository.

## Required labels

Every row must explicitly label these fields:

| Field | Allowed values |
| --- | --- |
| `stage` | `ASK_SYMPTOMS`, `ASK_SEVERITY`, `ASK_DURATION`, `ASK_SAFETY`, `GUIDANCE` |
| `body` | Canonical body part, multiple parts separated by `|`, or `<none>` |
| `side` | `left`, `right`, `both`, or `<none>` |
| `severity` | `mild`, `moderate`, `severe`, or `<none>` |
| `duration` | `acute`, `days`, `chronic`, or `<none>` |
| `category` | `joint`, `injury`, `spine`, `nerve`, `bone`, `muscle`, or `<none>` |
| `emergency` | `true` or `false` |
| `language` | `english` or `filipino` |
| `severity_uncertain` | `true` or `false` |
| `duration_uncertain` | `true` or `false` |

`reply_contains` is optional. Use `|` between multiple short, safety-critical
phrases. Do not write an ideal full chatbot answer in this field.

Use `reviewer_notes` for a short rationale when a label is ambiguous or when
adjudication will need clinical discussion. Do not place patient or reviewer
personal information in the file.

## Commands

Confirm the original packet is still blinded:

```powershell
python backend/clinician_holdout.py backend/data/clinician_holdout_review_packet.csv --inspect-packet
```

After both independent files are complete, validate them and report agreement:

```powershell
python backend/clinician_holdout_agreement.py backend/data/clinician_holdout_reviewer_a.csv backend/data/clinician_holdout_reviewer_b.csv --disagreements backend/data/clinician_holdout_disagreements.csv
```

The report includes exact agreement and Cohen's kappa per field. A null kappa
means the reviewers used only one value for that field, so chance-corrected
agreement is undefined. It is not a failure by itself.

Review every disagreement together and create a separate adjudicated file. Do
not overwrite either independent review. The clinicians, not the developer or
chatbot, choose the final labels.

Validate the adjudicated labels without running the chatbot:

```powershell
python backend/clinician_holdout.py backend/data/clinician_holdout_adjudicated.csv
```

Only after labels are frozen, run the held-out evaluation once:

```powershell
python backend/clinician_holdout.py backend/data/clinician_holdout_adjudicated.csv --evaluate --json-output output/clinician-holdout.json --markdown-output output/clinician-holdout.md
```

Archive the packet hash, both reviewer file hashes, agreement report,
adjudication record, code commit, and final evaluation output with the thesis.
Report the result as clinician-adjudicated held-out conversational performance,
not diagnosis accuracy. The generated report includes Wilson 95% confidence
intervals, language and category breakdowns, and emergency-classification
sensitivity, specificity, precision, negative predictive value, and F1.
