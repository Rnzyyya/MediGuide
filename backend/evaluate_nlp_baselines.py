"""Compare rule-only, model-only, and deployed OrthoGuide NLP baselines."""

import hashlib
import json

from nlp_engine import mediguide_nlp
from nlp_evaluation import (
    EMERGENCY_CASES,
    OUT_OF_SCOPE_CASES,
    ROUTING_CASES,
    URGENT_CASES,
)


BASELINE_NAMES = ("rule_only", "model_only", "deployed_hybrid")


def model_category_from_intent(intent):
    """Map a model disease label to the public, non-diagnostic concern type."""
    name = intent.casefold()
    if any(term in name for term in ("fracture", "injury", "sprain", "strain")):
        return "injury"
    if any(term in name for term in ("carpal", "nerve", "neuritis", "sciatica", "regional pain")):
        return "nerve"
    if any(term in name for term in (
        "back", "disc", "disk", "lumbago", "neck", "scoliosis", "spinal",
        "spondyl", "vertebra",
    )):
        return "spine"
    if any(term in name for term in ("bone", "osteochondrosis", "osteoporosis")):
        return "bone"
    if any(term in name for term in ("fibromyalgia", "muscle", "spasm")):
        return "muscle"
    return "joint"


def _normalized(text, nlp):
    translated, _ = nlp.translate_tagalog(text)
    return nlp._normalize_for_model(translated)


def rule_only_category(text, nlp=mediguide_nlp):
    normalized = _normalized(text, nlp)
    if not nlp.has_orthopedic_signal(normalized):
        return None
    return nlp._care_category(normalized, None)


def model_only_category(text, nlp=mediguide_nlp):
    if not nlp.is_trained:
        return None
    normalized = _normalized(text, nlp)
    probabilities = nlp.classifier.predict_proba([normalized])[0]
    intent = str(nlp.classifier.classes_[probabilities.argmax()])
    return model_category_from_intent(intent)


def deployed_hybrid_category(text, nlp=mediguide_nlp):
    result = nlp.classify(text)
    return result["care_category"] if result else None


def _score(expected_cases, predictor):
    failures = []
    correct = 0
    for text, expected in expected_cases:
        actual = predictor(text)
        if actual == expected:
            correct += 1
        else:
            failures.append({"text": text, "expected": expected, "actual": actual})
    total = len(expected_cases)
    return {
        "correct": correct,
        "total": total,
        "rate": round(correct / total, 3) if total else 0.0,
        "failures": failures,
    }


def _category_predictors(nlp):
    return {
        "rule_only": lambda text: rule_only_category(text, nlp),
        "model_only": lambda text: model_only_category(text, nlp),
        "deployed_hybrid": lambda text: deployed_hybrid_category(text, nlp),
    }


def _warning_predictors(nlp):
    return {
        "rule_only": nlp.check_emergency,
        # The classifier was trained on disease labels and has no warning output.
        "model_only": lambda _text: None,
        "deployed_hybrid": nlp.check_emergency,
    }


def benchmark_fingerprint():
    cases = {
        "routing": ROUTING_CASES,
        "out_of_scope": OUT_OF_SCOPE_CASES,
        "emergency": EMERGENCY_CASES,
        "urgent": URGENT_CASES,
    }
    payload = json.dumps(cases, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def evaluate_baselines(nlp=mediguide_nlp):
    routing = list(ROUTING_CASES)
    out_of_scope = [(text, None) for text in OUT_OF_SCOPE_CASES]
    emergencies = [(text, "EMERGENCY") for text in EMERGENCY_CASES]
    urgent = [(text, "URGENT") for text in URGENT_CASES]
    category_predictors = _category_predictors(nlp)
    warning_predictors = _warning_predictors(nlp)

    results = {}
    for name in BASELINE_NAMES:
        routing_score = _score(routing, category_predictors[name])
        rejection_score = _score(out_of_scope, category_predictors[name])
        emergency_score = _score(emergencies, warning_predictors[name])
        urgent_score = _score(urgent, warning_predictors[name])
        total = sum(score["total"] for score in (
            routing_score, rejection_score, emergency_score, urgent_score,
        ))
        correct = sum(score["correct"] for score in (
            routing_score, rejection_score, emergency_score, urgent_score,
        ))
        results[name] = {
            "routing_accuracy": routing_score,
            "out_of_scope_rejection": rejection_score,
            "emergency_recall": emergency_score,
            "urgent_warning_recall": urgent_score,
            "combined_exact_match": {
                "correct": correct,
                "total": total,
                "rate": round(correct / total, 3),
            },
        }

    return {
        "benchmark_sha256": benchmark_fingerprint(),
        "benchmark_cases": sum((len(routing), len(out_of_scope), len(emergencies), len(urgent))),
        "definitions": {
            "rule_only": "Shared Filipino normalization plus signal, category, and warning rules; classifier not called.",
            "model_only": "Shared Filipino normalization plus classifier disease output mapped to a broad concern type; no rejection or warning rules.",
            "deployed_hybrid": "Current production behavior: model confidence gates accepted orthopedic text, while rules choose the broad category and all warning levels.",
        },
        "results": results,
        "interpretation": (
            "Development ablation on researcher-authored regression cases. It is not clinical or diagnostic accuracy. "
            "Use the separately clinician-labeled holdout for thesis effectiveness claims."
        ),
    }


if __name__ == "__main__":
    print(json.dumps(evaluate_baselines(), indent=2, ensure_ascii=False))
