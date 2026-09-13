"""Train and evaluate an experimental six-category orthopedic text model."""

import csv
import hashlib
import json
import statistics
from collections import Counter, defaultdict
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, log_loss
from sklearn.pipeline import FeatureUnion, Pipeline

from evaluate_model_holdout import (
    calibration_error,
    classification_metrics,
    confusion_pairs,
    load_holdout_rows,
)
from evaluate_nlp_baselines import model_category_from_intent
from nlp_engine import DATASET_PATH, SUPPLEMENTAL_DATASET_PATH, mediguide_nlp


FROZEN_BASELINE = {
    "holdout_sha256": "b12ae704284f6d92ffb3700e074275ec74483a053acdd88bb3f2049a6722fcb6",
    "accuracy": 0.5,
    "macro_f1": 0.337,
}


def collect_disease_symptoms(dataset_path, nlp=mediguide_nlp):
    disease_symptoms = defaultdict(Counter)
    with Path(dataset_path).open(newline="", encoding="utf-8-sig") as source:
        for row in csv.DictReader(source):
            disease = row.get("diseases", "").strip().lower()
            symptoms = nlp._active_symptoms(row)
            if disease and symptoms:
                disease_symptoms[disease].update(symptoms)
    if not disease_symptoms:
        raise ValueError("No disease symptom groups were found")
    return disease_symptoms


def build_category_training_examples(dataset_path=DATASET_PATH, nlp=mediguide_nlp):
    candidates = defaultdict(Counter)
    skipped_disease_names = 0
    for disease, symptom_counts in collect_disease_symptoms(dataset_path, nlp).items():
        category = model_category_from_intent(disease)
        symptoms = [symptom for symptom, _ in symptom_counts.most_common(20)]
        disease_name = nlp._normalize_for_model(disease)
        for text in nlp._training_texts(disease, symptoms):
            normalized = nlp._normalize_for_model(text)
            if not normalized:
                continue
            if normalized == disease_name:
                skipped_disease_names += 1
                continue
            candidates[normalized][category] += 1

    examples = []
    ambiguous = []
    for text, counts in candidates.items():
        ranked = counts.most_common()
        if len(ranked) > 1 and ranked[0][1] == ranked[1][1]:
            ambiguous.append({"text": text, "categories": sorted(counts)})
            continue
        examples.append((text, ranked[0][0]))

    if not examples:
        raise ValueError("No unambiguous category training examples were generated")
    return examples, {
        "candidate_texts": len(candidates),
        "training_examples": len(examples),
        "ambiguous_texts_excluded": len(ambiguous),
        "disease_name_examples_excluded": skipped_disease_names,
        "category_counts": dict(sorted(Counter(label for _, label in examples).items())),
        "ambiguous_examples": ambiguous[:20],
    }


def train_category_classifier(examples):
    classifier = Pipeline([
        ("features", FeatureUnion([
            ("words", TfidfVectorizer(
                ngram_range=(1, 3), min_df=1, max_features=10000, sublinear_tf=True,
            )),
            ("characters", TfidfVectorizer(
                analyzer="char_wb", ngram_range=(3, 5), min_df=1,
                max_features=12000, sublinear_tf=True,
            )),
        ])),
        ("clf", LogisticRegression(
            max_iter=1000,
            class_weight="balanced",
            solver="lbfgs",
            random_state=42,
        )),
    ])
    classifier.fit([text for text, _ in examples], [label for _, label in examples])
    return classifier


def language_results(rows, expected, predicted):
    results = {}
    for language in sorted({row["language"] for row in rows}):
        indices = [index for index, row in enumerate(rows) if row["language"] == language]
        correct = sum(expected[index] == predicted[index] for index in indices)
        results[language] = {
            "cases": len(indices),
            "correct": correct,
            "accuracy": round(correct / len(indices), 4),
        }
    return results


def evaluate_category_model(
    dataset_path=DATASET_PATH,
    holdout_path=SUPPLEMENTAL_DATASET_PATH,
    nlp=mediguide_nlp,
):
    holdout_path = Path(holdout_path)
    rows = load_holdout_rows(holdout_path)
    examples, training_audit = build_category_training_examples(dataset_path, nlp)
    training_texts = {text for text, _ in examples}
    overlaps = [
        row["utterance"] for row in rows
        if nlp._normalize_for_model(row["utterance"]) in training_texts
    ]
    evaluation_rows = [
        row for row in rows
        if nlp._normalize_for_model(row["utterance"]) not in training_texts
    ]
    if not evaluation_rows:
        raise ValueError("Every category holdout utterance overlaps training text")

    classifier = train_category_classifier(examples)
    texts = [nlp._normalize_for_model(row["utterance"]) for row in evaluation_rows]
    expected = [model_category_from_intent(row["training_label"]) for row in evaluation_rows]
    probabilities = classifier.predict_proba(texts)
    classes = list(classifier.classes_)
    predicted_indices = probabilities.argmax(axis=1)
    predicted = [classes[index] for index in predicted_indices]
    confidence = [float(probabilities[index, predicted_index]) for index, predicted_index in enumerate(predicted_indices)]
    correct = [wanted == actual for wanted, actual in zip(expected, predicted)]
    metrics = classification_metrics(expected, predicted)
    statuses = Counter(row["review_status"] for row in rows)
    approved_labels = set(statuses) == {"specialist-approved"}
    beats_frozen_baseline = (
        metrics["accuracy"] > FROZEN_BASELINE["accuracy"]
        and metrics["macro_f1"] > FROZEN_BASELINE["macro_f1"]
    )

    return {
        "holdout_sha256": hashlib.sha256(holdout_path.read_bytes()).hexdigest(),
        "source_rows": len(rows),
        "evaluated_rows": len(evaluation_rows),
        "excluded_exact_training_overlaps": len(overlaps),
        "excluded_overlap_examples": overlaps,
        "training_audit": training_audit,
        "metrics": {
            **metrics,
            "median_top_1_confidence": round(statistics.median(confidence), 4),
            "expected_calibration_error": calibration_error(confidence, correct),
            "multiclass_log_loss": round(log_loss(expected, probabilities, labels=classes), 4),
            "most_common_confusions": confusion_pairs(expected, predicted),
        },
        "by_language": language_results(evaluation_rows, expected, predicted),
        "frozen_disease_model_baseline": FROZEN_BASELINE,
        "change_from_frozen_baseline": {
            "accuracy_points": round(metrics["accuracy"] - FROZEN_BASELINE["accuracy"], 4),
            "macro_f1_points": round(metrics["macro_f1"] - FROZEN_BASELINE["macro_f1"], 4),
            "beats_both_frozen_metrics": beats_frozen_baseline,
        },
        "review_status": dict(statuses),
        "eligible_for_final_claims": approved_labels,
        "recommended_for_production": approved_labels and beats_frozen_baseline,
        "interpretation": (
            "Experimental direct broad-category objective evaluated on researcher-authored utterances "
            "excluded from training. Results guide development only until labels and guidance are "
            "independently reviewed. The production model is not changed by this command."
        ),
    }


if __name__ == "__main__":
    print(json.dumps(evaluate_category_model(), indent=2, ensure_ascii=False))
