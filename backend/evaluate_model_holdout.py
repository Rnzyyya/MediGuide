"""Evaluate a temporary model that never trains on the bilingual holdout file."""

import csv
import hashlib
import json
import statistics
from collections import Counter, defaultdict
from pathlib import Path

from sklearn.metrics import accuracy_score, log_loss, precision_recall_fscore_support

from evaluate_nlp_baselines import model_category_from_intent
from nlp_engine import DATASET_PATH, SUPPLEMENTAL_DATASET_PATH, OrthoGuideNLP


CALIBRATION_BINS = 10


def load_holdout_rows(path=SUPPLEMENTAL_DATASET_PATH):
    with Path(path).open(newline="", encoding="utf-8-sig") as source:
        rows = list(csv.DictReader(source))
    required = {"utterance", "training_label", "language", "source", "review_status"}
    if not rows or set(rows[0]) != required:
        raise ValueError("Bilingual holdout CSV has missing or unexpected columns")
    for number, row in enumerate(rows, 2):
        if not all(row[field].strip() for field in required):
            raise ValueError(f"Bilingual holdout row {number} has a blank required value")
    return rows


def generated_base_texts(nlp):
    disease_symptoms = defaultdict(Counter)
    with nlp.dataset_path.open(newline="", encoding="utf-8-sig") as source:
        for row in csv.DictReader(source):
            disease = row.get("diseases", "").strip().lower()
            symptoms = nlp._active_symptoms(row)
            if disease and symptoms:
                disease_symptoms[disease].update(symptoms)

    texts = set()
    for disease, counts in disease_symptoms.items():
        symptoms = [symptom for symptom, _ in counts.most_common(20)]
        for text in nlp._training_texts(disease, symptoms):
            normalized = nlp._normalize_for_model(text)
            if normalized:
                texts.add(normalized)
    return texts


def calibration_error(confidences, correct, bins=CALIBRATION_BINS):
    if not confidences or len(confidences) != len(correct) or bins < 1:
        raise ValueError("Calibration needs equally sized, nonempty values and at least one bin")
    total = len(confidences)
    error = 0.0
    for index in range(bins):
        lower = index / bins
        upper = (index + 1) / bins
        members = [
            position for position, confidence in enumerate(confidences)
            if lower <= confidence < upper or (index == bins - 1 and confidence == 1.0)
        ]
        if not members:
            continue
        average_confidence = sum(confidences[position] for position in members) / len(members)
        accuracy = sum(bool(correct[position]) for position in members) / len(members)
        error += len(members) / total * abs(accuracy - average_confidence)
    return round(error, 4)


def classification_metrics(expected, predicted):
    if not expected or len(expected) != len(predicted):
        raise ValueError("Classification metrics need equally sized, nonempty labels")
    labels = sorted(set(expected) | set(predicted))
    precision, recall, f1, _ = precision_recall_fscore_support(
        expected, predicted, labels=labels, average="macro", zero_division=0,
    )
    return {
        "accuracy": round(accuracy_score(expected, predicted), 4),
        "macro_precision": round(precision, 4),
        "macro_recall": round(recall, 4),
        "macro_f1": round(f1, 4),
        "labels_scored": len(labels),
    }


def confusion_pairs(expected, predicted, limit=15):
    counts = Counter(
        (wanted, actual)
        for wanted, actual in zip(expected, predicted)
        if wanted != actual
    )
    return [
        {"expected": wanted, "predicted": actual, "count": count}
        for (wanted, actual), count in counts.most_common(limit)
    ]


def _language_metrics(rows, disease_predictions, category_predictions):
    results = {}
    for language in sorted({row["language"] for row in rows}):
        indices = [index for index, row in enumerate(rows) if row["language"] == language]
        expected_disease = [rows[index]["training_label"] for index in indices]
        expected_category = [model_category_from_intent(label) for label in expected_disease]
        predicted_disease = [disease_predictions[index] for index in indices]
        predicted_category = [category_predictions[index] for index in indices]
        results[language] = {
            "cases": len(indices),
            "disease_accuracy": round(accuracy_score(expected_disease, predicted_disease), 4),
            "broad_category_accuracy": round(accuracy_score(expected_category, predicted_category), 4),
        }
    return results


def evaluate_holdout(dataset_path=DATASET_PATH, holdout_path=SUPPLEMENTAL_DATASET_PATH):
    holdout_path = Path(holdout_path)
    rows = load_holdout_rows(holdout_path)
    sentinel_directory = Path(__file__).resolve().parent / ".holdout-evaluation-only"
    model = OrthoGuideNLP(
        dataset_path=dataset_path,
        model_path=sentinel_directory / "model-is-never-saved.joblib",
        supplemental_dataset_path=sentinel_directory / "supplement-is-intentionally-excluded.csv",
    )

    base_texts = generated_base_texts(model)
    overlaps = []
    evaluation_rows = []
    for row in rows:
        normalized = model._normalize_for_model(row["utterance"])
        if normalized in base_texts:
            overlaps.append(row["utterance"])
        else:
            evaluation_rows.append(row)
    if not evaluation_rows:
        raise ValueError("Every holdout utterance overlaps generated base training text")

    normalized = [model._normalize_for_model(row["utterance"]) for row in evaluation_rows]
    probabilities = model.classifier.predict_proba(normalized)
    classes = list(model.classifier.classes_)
    ranked = probabilities.argsort(axis=1)[:, ::-1]
    predicted_disease = [classes[indexes[0]] for indexes in ranked]
    expected_disease = [row["training_label"] for row in evaluation_rows]
    confidences = [float(probabilities[index, indexes[0]]) for index, indexes in enumerate(ranked)]
    top_three = [
        expected_disease[index] in {classes[item] for item in indexes[:3]}
        for index, indexes in enumerate(ranked)
    ]
    disease_correct = [wanted == actual for wanted, actual in zip(expected_disease, predicted_disease)]

    expected_category = [model_category_from_intent(label) for label in expected_disease]
    predicted_category = [model_category_from_intent(label) for label in predicted_disease]
    statuses = Counter(row["review_status"] for row in rows)

    return {
        "holdout_sha256": hashlib.sha256(holdout_path.read_bytes()).hexdigest(),
        "source_rows": len(rows),
        "evaluated_rows": len(evaluation_rows),
        "excluded_exact_generated_text_overlaps": len(overlaps),
        "excluded_overlap_examples": overlaps,
        "direct_supplemental_training_examples": model.supplemental_examples,
        "training_examples": model.training_examples,
        "disease_labels_in_holdout": len(set(expected_disease)),
        "review_status": dict(statuses),
        "eligible_for_final_claims": set(statuses) == {"specialist-approved"},
        "disease_classification": {
            **classification_metrics(expected_disease, predicted_disease),
            "top_3_accuracy": round(sum(top_three) / len(top_three), 4),
            "median_top_1_confidence": round(statistics.median(confidences), 4),
            "expected_calibration_error": calibration_error(confidences, disease_correct),
            "multiclass_log_loss": round(log_loss(expected_disease, probabilities, labels=classes), 4),
            "most_common_confusions": confusion_pairs(expected_disease, predicted_disease),
        },
        "broad_category_classification": {
            **classification_metrics(expected_category, predicted_category),
            "most_common_confusions": confusion_pairs(expected_category, predicted_category),
        },
        "by_language": _language_metrics(evaluation_rows, predicted_disease, predicted_category),
        "interpretation": (
            "Direct-training-exclusion evaluation: the temporary model never reads the bilingual holdout CSV, "
            "and exact normalized matches to generated base text are excluded. The utterances remain "
            "researcher-authored and pending specialist review, so these are development results, not "
            "independent clinical or diagnostic accuracy."
        ),
    }


if __name__ == "__main__":
    print(json.dumps(evaluate_holdout(), indent=2, ensure_ascii=False))
