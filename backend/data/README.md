# Orthopedic NLP data

## `orthopedic_dataset_curated.csv`

This is the orthopedic-only subset of the project's original disease and symptom
dataset. It supplies symptom associations for model training. It must not be
treated as a clinical guideline or evidence that a predicted disease is correct.

## `orthopedic_utterances_bilingual.csv`

This supplemental corpus contains researcher-authored English, Filipino, and
Taglish ways that users may describe orthopedic concerns. The `training_label`
column is used only to organize model training; disease labels are never shown as
diagnoses to users. Every row is marked `pending-specialist-review` until the
research team's orthopedic reviewers approve or correct it.

Do not place evaluation cases in this training file. The benchmark in
`backend/nlp_evaluation.py` must remain held out so its results are meaningful.

Because this file is included in normal training, do not evaluate the saved
model on these same rows and call the result a holdout score. Run
`python -B evaluate_model_holdout.py` from `backend` to train a temporary model
that excludes this file and reports overlap, macro metrics, language results,
and calibration. Its labels are still researcher-authored and pending specialist
review, so that report remains development evidence.

## `orthopedic_category_training_candidates.csv`

This separate file contains 144 synthetic candidates for a future six-category
model: 24 each for joint, injury, spine, nerve, bone, and muscle concerns. Every
category contains eight English, eight Filipino, and eight Taglish candidates.
The proposed labels are not approved medical annotations.

Follow `CATEGORY_CORPUS_REVIEW.md` and run `category_training_corpus.py` before
review. Training remains blocked until all rows have a valid specialist-approved
category and reviewer note, the approved category-language matrix remains
balanced, and no normalized text overlaps the frozen evaluation files.

## External dataset decision

MIMIC-IV-ED was considered because it contains deidentified emergency-department
triage data, but it requires credentialed access, is English-only, and represents
a different clinical setting. Public symptom-to-diagnosis datasets were not
merged automatically because their provenance and clinical validation are often
unclear and their diagnosis objective does not match this non-diagnostic system.

Before reporting clinical accuracy in the study, have at least two qualified
reviewers approve the training supplement and independently label a larger test
set that was never used for model development.

The frozen 40-conversation chatbot packet and two-reviewer procedure are
documented in `../CLINICIAN_HOLDOUT_REVIEW.md`. Provisional reviewer and
adjudication files are ignored by Git to prevent accidental label leakage.
