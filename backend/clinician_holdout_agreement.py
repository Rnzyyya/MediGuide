"""Compare two independent clinician labels for the frozen chatbot holdout."""

import argparse
import csv
import json
from collections import Counter
from pathlib import Path

from clinician_holdout import (
    inspect_review_csv,
    load_review_csv,
    source_csv_sha256,
    validate_review_size,
)


REQUIRED_FIELDS = (
    "stage", "body", "side", "severity", "duration", "category",
    "emergency", "language", "severity_uncertain", "duration_uncertain",
)
ALLOWED_VALUES = {
    "stage": {"ASK_SYMPTOMS", "ASK_SEVERITY", "ASK_DURATION", "ASK_SAFETY", "GUIDANCE"},
    "side": {None, "left", "right", "both"},
    "severity": {None, "mild", "moderate", "severe"},
    "duration": {None, "acute", "days", "chronic"},
    "category": {None, "joint", "injury", "spine", "nerve", "bone", "muscle"},
    "emergency": {True, False},
    "language": {"english", "filipino"},
    "severity_uncertain": {True, False},
    "duration_uncertain": {True, False},
}


def flatten_cases(cases):
    return [
        {
            "case_name": case["name"],
            "turn": turn_number,
            "patient_message": turn["text"],
            "labels": turn,
        }
        for case in cases
        for turn_number, turn in enumerate(case["turns"], 1)
    ]


def validate_independent_review(cases, review_name):
    for row in flatten_cases(cases):
        location = f"{review_name} {row['case_name']} turn {row['turn']}"
        labels = row["labels"]
        missing = [field for field in REQUIRED_FIELDS if field not in labels]
        if missing:
            raise ValueError(f"{location}: missing explicit labels: {', '.join(missing)}")
        for field, allowed in ALLOWED_VALUES.items():
            if labels[field] not in allowed:
                raise ValueError(f"{location}: invalid {field} label {labels[field]!r}")
        bodies = labels["body"] if isinstance(labels["body"], list) else [labels["body"]]
        if any(body is not None and (not isinstance(body, str) or not body.strip()) for body in bodies):
            raise ValueError(f"{location}: body must use canonical body-part names or <none>")


def assert_same_prompts(reference, candidate, candidate_name):
    reference_rows = flatten_cases(reference)
    candidate_rows = flatten_cases(candidate)
    if len(reference_rows) != len(candidate_rows):
        raise ValueError(
            f"{candidate_name}: expected {len(reference_rows)} frozen turns; found {len(candidate_rows)}"
        )
    for expected, actual in zip(reference_rows, candidate_rows):
        expected_identity = (expected["case_name"], expected["turn"], expected["patient_message"])
        actual_identity = (actual["case_name"], actual["turn"], actual["patient_message"])
        if actual_identity != expected_identity:
            raise ValueError(
                f"{candidate_name}: prompt mismatch at {expected['case_name']} turn {expected['turn']}"
            )


def canonical_label(value):
    if isinstance(value, list):
        return "|".join(sorted(value))
    if value is None:
        return "<none>"
    if isinstance(value, bool):
        return str(value).lower()
    return str(value)


def cohen_kappa(left, right):
    total = len(left)
    observed = sum(a == b for a, b in zip(left, right)) / total
    left_counts = Counter(left)
    right_counts = Counter(right)
    expected = sum(
        (left_counts[label] / total) * (right_counts[label] / total)
        for label in set(left_counts) | set(right_counts)
    )
    if expected == 1:
        return None
    return round((observed - expected) / (1 - expected), 4)


def compare_reviews(left_cases, right_cases):
    assert_same_prompts(left_cases, right_cases, "reviewer B")
    left_rows = flatten_cases(left_cases)
    right_rows = flatten_cases(right_cases)
    disagreements = []
    by_field = {}
    for field in REQUIRED_FIELDS:
        left_values = [canonical_label(row["labels"][field]) for row in left_rows]
        right_values = [canonical_label(row["labels"][field]) for row in right_rows]
        agreements = sum(left == right for left, right in zip(left_values, right_values))
        by_field[field] = {
            "turns": len(left_rows),
            "agreements": agreements,
            "agreement_percent": round(agreements * 100 / len(left_rows), 2),
            "cohen_kappa": cohen_kappa(left_values, right_values),
        }
        for left_row, left, right in zip(left_rows, left_values, right_values):
            if left != right:
                disagreements.append({
                    "case_name": left_row["case_name"],
                    "turn": left_row["turn"],
                    "patient_message": left_row["patient_message"],
                    "field": field,
                    "reviewer_a": left,
                    "reviewer_b": right,
                })
    exact_turns = sum(
        all(canonical_label(left["labels"][field]) == canonical_label(right["labels"][field])
            for field in REQUIRED_FIELDS)
        for left, right in zip(left_rows, right_rows)
    )
    return {
        "conversations": len(left_cases),
        "turns": len(left_rows),
        "exact_turn_agreements": exact_turns,
        "exact_turn_agreement_percent": round(exact_turns * 100 / len(left_rows), 2),
        "disagreement_count": len(disagreements),
        "by_field": by_field,
        "interpretation": (
            "Agreement between two independently completed label files. Cohen's kappa is null "
            "when a field has no label variation. Resolve disagreements in a separate adjudicated file."
        ),
    }, disagreements


def write_disagreements(path, rows):
    columns = ("case_name", "turn", "patient_message", "field", "reviewer_a", "reviewer_b")
    with path.open("w", newline="", encoding="utf-8-sig") as target:
        writer = csv.DictWriter(target, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reviewer_a", type=Path)
    parser.add_argument("reviewer_b", type=Path)
    parser.add_argument(
        "--packet",
        type=Path,
        default=Path(__file__).parent / "data" / "clinician_holdout_review_packet.csv",
        help="Original frozen unlabeled packet used to verify prompt identity",
    )
    parser.add_argument("--disagreements", type=Path, help="Optional CSV output for adjudication")
    args = parser.parse_args()
    try:
        packet, _ = inspect_review_csv(args.packet)
        left = load_review_csv(args.reviewer_a)
        right = load_review_csv(args.reviewer_b)
        for cases, name in ((left, "reviewer A"), (right, "reviewer B")):
            validate_review_size(cases)
            validate_independent_review(cases, name)
            assert_same_prompts(packet, cases, name)
        report, disagreements = compare_reviews(left, right)
        report.update({
            "packet_sha256": source_csv_sha256(args.packet),
            "reviewer_a_sha256": source_csv_sha256(args.reviewer_a),
            "reviewer_b_sha256": source_csv_sha256(args.reviewer_b),
        })
        if args.disagreements:
            write_disagreements(args.disagreements, disagreements)
            report["disagreements_csv"] = str(args.disagreements)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
