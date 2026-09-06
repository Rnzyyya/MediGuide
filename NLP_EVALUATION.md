# OrthoGuide NLP Evaluation

## Dataset Profile

The curated orthopedic dataset currently contains:

- 28,938 symptom rows
- 55 disease labels
- 52 orthopedic symptom features
- Between 8 and 1,216 rows per disease

The class distribution is strongly imbalanced, and many diseases share common
symptoms such as knee pain, back pain, swelling, stiffness, and weakness.
Symptoms alone are therefore not sufficient for reliable disease diagnosis.

OrthoGuide keeps the disease classifier as an internal pattern-learning
component, but patient-facing responses use broad concern types:

- Joint-related concern
- Muscle or soft-tissue concern
- Back or neck concern
- Nerve-related orthopedic concern
- Bone-related concern
- Orthopedic injury concern

The API does not return the predicted disease label or classifier confidence in
conversation state.

## Safety Behavior

The NLP pipeline now:

- Accepts English, Filipino/Tagalog, and common mixed-language symptom phrases.
- Normalizes body parts, pain, swelling, stiffness, weakness, numbness, injury,
  and movement-related expressions.
- Clarifies vague orthopedic inputs and redirects symptoms outside the orthopedic scope.
- Checks emergency warning phrases during every conversation stage.
- Supports pain scores from 0 to 10.
- Does not default an unclear severity answer to mild.
- Re-prompts when severity or duration cannot be interpreted.
- Provides non-diagnostic broad routing and general precautionary guidance.

Emergency patterns include open wounds with visible bone, severe bleeding,
post-injury deformity, a pale or blue injured limb, post-injury inability to
walk or move, and new bladder or bowel symptoms with saddle-area numbness.

## Reproducible Benchmark

Run:

```powershell
cd backend
.\venv\Scripts\python.exe nlp_evaluation.py
.\venv\Scripts\python.exe -m unittest discover -p "test_*.py" -v
```

The current 138-case bilingual regression benchmark (138 unique inputs), verified
on September 5, 2026, reports:

| Measure | Result |
| --- | ---: |
| Broad orthopedic routing | 100% |
| Out-of-scope rejection | 100% |
| Emergency phrase recall | 100% |
| Urgent warning phrase recall | 100% |
| Severity interpretation | 100% |
| Duration interpretation | 100% |

These figures describe only the committed regression cases. They are not
clinical accuracy, diagnostic sensitivity, or proof that all real-world
phrasing is covered.

## Multi-Turn Regression

`backend/data/chat_conversation_cases.json` contains 24 researcher-authored
conversations with 41 turns. All 41 turns pass the expected context, routing,
language, warning, and clarification assertions in both engines. Node also tests
backend-to-browser state handoff and warnings that bypass network waiting (26
tests total). The complete Python unit suite passes 58 tests.

Coverage includes Tagalog knee pain, partial details, severity and duration
already provided, side and duration corrections, new complaints, common typos,
known negation phrases, uncertain answers, reset, and warnings during follow-up.
Negation support is bounded and rule-based, not complete language understanding.

```powershell
npm run test:chat
cd backend
.\venv\Scripts\python.exe -B evaluate_conversations.py
# Use a separately authored file with the same fixture schema for held-out review:
.\venv\Scripts\python.exe -B evaluate_conversations.py --cases path/to/held-out.json
```

The local median processing time was about 67 ms per turn in one run. This
excludes model startup, hosting cold starts, and network latency. The browser
falls back after 3.5 seconds and waits 30 seconds before another backend attempt;
locally recognized warning signs do not wait for the backend.

Four sudden-weakness benchmark cases were deliberately relabeled from urgent to
emergency rather than preserving their previous expectations. Supporting sources:
[NHS stroke symptoms](https://www.nhs.uk/conditions/stroke/symptoms/),
[NHS paralysis](https://www.nhs.uk/symptoms/paralysis/), and
[NHS Wales shortness of breath](https://111.wales.nhs.uk/Shortnessofbreath/).
These sources inform conservative warning rules; they do not validate the bot.

## Interpretation Limits

The 28,938 dataset rows are aggregated into 1,779 training examples, including
80 supplemental examples. They are not 28,938 independent patient encounters.
The internal model uses word/character TF-IDF and logistic regression, while
patient-facing concern routing and safety decisions also use rules. Broad
routing results therefore do not measure disease-classifier diagnostic accuracy.
This change does not retrain or replace the existing model artifact.

The fixtures were used while developing these changes and are not a blinded
test set. Before thesis accuracy claims, freeze the implementation, obtain an
independently authored clinician-labeled set, report language-specific results
and false positives/negatives, and compare model-only, rule-only, and hybrid
baselines. Clinical review of guidance and warning rules remains pending.

## Required Validation

Before real patient use:

1. Have a licensed orthopedic clinician review every self-care and escalation
   rule.
2. Recruit independent English and Filipino/Tagalog speakers for usability
   testing.
3. Build a blinded test set that was not used to create the rules.
4. Report precision, recall, false-negative emergency cases, and results by
   language.
5. Review failed and uncertain conversations regularly without retaining
   identifiable health information unnecessarily.

## Reference Basis

- [WHO ethics and governance guidance for AI in health](https://www.who.int/publications/i/item/9789240029200)
- [WHO guidance on safe and ethical AI for health](https://www.who.int/news/item/16-05-2023-who-calls-for-safe-and-ethical-ai-for-health)
- [NHS guidance for urgent broken arm or wrist warning signs](https://www.nhs.uk/conditions/broken-arm-or-wrist/)
- [North Bristol NHS Trust cauda equina warning symptoms](https://www.nbt.nhs.uk/our-services/a-z-services/neurosurgery/neurosurgery-patient-information/same-day-emergency-clinic-sdec-cauda-equina-syndrome-sec)
- [AAOS fracture information](https://orthoinfo.aaos.org/en/diseases--conditions/fractures-broken-bones/)
