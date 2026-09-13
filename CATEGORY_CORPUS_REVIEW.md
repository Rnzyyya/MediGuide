# Six-Category Training Corpus Review

`backend/data/orthopedic_category_training_candidates.csv` contains 144 new
synthetic training candidates. It is separate from every evaluation file and is
balanced across six concern categories and three language groups.

## Reviewer Instructions

1. Use a copy of the CSV and keep the original candidate file unchanged.
2. Review the utterance without consulting chatbot output.
3. If the proposed category is appropriate, enter that category under
   `approved_category`. Otherwise enter the corrected category.
4. Change `review_status` to `specialist-approved` and add a concise rationale
   or reviewer identifier in `reviewer_notes`.
5. If the utterance is unsafe, unclear, or unsuitable for training, leave
   `approved_category` blank, set the status to `rejected`, and explain why.
6. Replace rejected rows with newly reviewed candidates so the final file still
   contains eight approved rows for every category-language pair.

Allowed categories are `joint`, `injury`, `spine`, `nerve`, `bone`, and
`muscle`. Allowed languages are `en`, `fil`, and `taglish`. Do not enter real
patient names, contact information, diagnoses, or records.

Inspect the untouched candidate packet:

```powershell
cd backend
.\venv\Scripts\python.exe -B category_training_corpus.py
```

After review, validate the completed copy and require every row to be approved:

```powershell
.\venv\Scripts\python.exe -B category_training_corpus.py path\to\reviewed-category-corpus.csv --require-approved
```

The validator requires 144 unique rows, 24 proposed rows per category, 48 per
language, and eight per category-language pair. It rejects normalized duplicates
and exact normalized overlap with both the frozen clinician packet and the
existing bilingual corpus. Training code must consume `approved_category`, never
`proposed_category`, and only through `approved_training_examples()`.
