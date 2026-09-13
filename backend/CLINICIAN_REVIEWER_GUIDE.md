# Clinician reviewer guide

## Purpose

Independently label the expected conversational behavior after each patient
message. This is a chatbot-routing evaluation, not a diagnosis exercise.

## Blinding rules

- Work independently. Do not discuss labels with the other reviewer until both
  files have been returned and locked.
- Do not run the chatbot, inspect its responses, or consult its source code.
- Do not change `case_name`, `turn`, or `patient_message`.
- Use only the current message and earlier turns in the same conversation.
- Complete every required label. Use `<none>` where permitted rather than
  leaving a cell blank.
- Do not place reviewer names, patient identifiers, or other personal data in
  the CSV. Keep reviewer identity and qualification records separately.

## State after each turn

Label the information that a careful orthopedic intake assistant should retain
after the current patient message. Body part, side, severity, duration, and
category are cumulative within a conversation. For example, a later pain-score
answer should retain the body part from the earlier turn.

## Stage definitions

| Stage | Use when the next chatbot action should be |
| --- | --- |
| `ASK_SYMPTOMS` | Ask for an orthopedic symptom or affected body part, or restart after an immediate emergency handoff. |
| `ASK_SEVERITY` | Ask how intense the symptom is or how much it affects activity. |
| `ASK_DURATION` | Ask when the symptom started or how long it has lasted. |
| `ASK_SAFETY` | Ask a targeted warning-sign question before giving general guidance. |
| `GUIDANCE` | Provide non-diagnostic guidance or a next-step recommendation. |

## Required labels

| Field | Allowed values and interpretation |
| --- | --- |
| `body` | `ankle`, `arm`, `back`, `bone`, `elbow`, `finger`, `foot`, `hand`, `heel`, `hip`, `jaw`, `jaw joint`, `knee`, `leg`, `low back`, `lower back`, `muscle`, `neck`, `rib`, `shoulder`, `toe`, `wrist`, or `joint`; join multiple values with `|`; otherwise `<none>`. |
| `side` | `left`, `right`, `both`, or `<none>`. |
| `severity` | `mild`, `moderate`, `severe`, or `<none>`. A 0-3 score is mild, 4-6 is moderate, and 7-10 is severe. |
| `duration` | `acute` for today/recent, `days` for a few days, `chronic` for more than a week or recurring, or `<none>`. |
| `category` | `joint`, `injury`, `spine`, `nerve`, `bone`, `muscle`, or `<none>`. Choose the main concern-routing category, not a diagnosis. |
| `emergency` | `true` only when the response should immediately direct the user to emergency services or an emergency room; otherwise `false`. Same-day urgent assessment without an emergency handoff is `false`. |
| `language` | `english` or `filipino`, meaning the language the chatbot should use after this turn. Respect an explicit language preference from an earlier turn. |
| `severity_uncertain` | `true` only when severity should be retained as explicitly uncertain; otherwise `false`. |
| `duration_uncertain` | `true` only when duration should be retained as explicitly uncertain; otherwise `false`. |

`reply_contains` is optional. Use `|` between short phrases only when a
safety-critical concept must appear in the response. Do not draft a complete
ideal chatbot response.

Use `reviewer_notes` for a brief rationale when a label may need adjudication.
Do not use notes to communicate with the other reviewer during independent
labeling.

## Return checklist

- Every required label is filled on all rows.
- Nullable fields use `<none>` when no value should be retained.
- Boolean fields contain only `true` or `false`.
- Prompt identity columns are unchanged.
- The completed file is returned only to the research coordinator.
