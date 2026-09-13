"""Convert a clinician-authored CSV into the conversation evaluation format."""

import argparse
import csv
import hashlib
import json
from pathlib import Path

from evaluate_conversations import BOOLEAN_FIELDS, EXPECTATIONS, evaluate, validate_cases
from evaluation_reporting import render_markdown_report


COLUMNS = (
    "case_name", "turn", "patient_message", "stage", "body", "side",
    "severity", "duration", "category", "emergency", "language",
    "severity_uncertain", "duration_uncertain", "reply_contains", "reviewer_notes",
)
NULLABLE_FIELDS = {"body", "side", "severity", "duration", "category"}
CANONICAL_BODY_PARTS = {
    "ankle", "arm", "back", "bone", "elbow", "finger", "foot", "hand",
    "heel", "hip", "jaw", "jaw joint", "joint", "knee", "leg", "low back",
    "lower back", "muscle", "neck", "rib", "shoulder", "toe", "wrist",
}
MIN_REVIEW_CASES = 30
MAX_REVIEW_CASES = 50


def _parse_expectation(field, raw, location):
    if raw is None:
        raise ValueError(f"{location}: row has missing columns")
    value = raw.strip()
    if not value:
        return None, False
    if field in BOOLEAN_FIELDS:
        normalized = value.casefold()
        if normalized not in {"true", "false"}:
            raise ValueError(f"{location}: {field} must be true or false")
        return normalized == "true", True
    if field == "reply_contains":
        fragments = [fragment.strip() for fragment in value.split("|") if fragment.strip()]
        if not fragments:
            raise ValueError(f"{location}: reply_contains needs at least one phrase")
        return fragments, True
    if value.casefold() == "<none>" and field in NULLABLE_FIELDS:
        return None, True
    if field == "body":
        bodies = [body.strip() for body in value.split("|") if body.strip()]
        if not bodies:
            raise ValueError(f"{location}: body needs a canonical body part or <none>")
        invalid = sorted(set(bodies) - CANONICAL_BODY_PARTS)
        if invalid:
            raise ValueError(f"{location}: unsupported canonical body part: {', '.join(invalid)}")
        return bodies if len(bodies) > 1 else bodies[0], True
    return value, True


def _read_review_rows(reader, require_expectations):
    if reader.fieldnames != list(COLUMNS):
        raise ValueError("CSV headers do not match the clinician holdout template")
    cases = []
    by_name = {}
    expected_turn = {}
    for row_number, row in enumerate(reader, 2):
        if None in row:
            raise ValueError(f"CSV row {row_number}: row has extra columns; quote messages containing commas")
        if any(row.get(column) is None for column in COLUMNS):
            raise ValueError(f"CSV row {row_number}: row has missing columns")
        name = row["case_name"].strip()
        message = row["patient_message"].strip()
        location = f"CSV row {row_number}"
        if not name or not message:
            raise ValueError(f"{location}: case_name and patient_message are required")
        try:
            turn_number = int(row["turn"])
        except ValueError as exc:
            raise ValueError(f"{location}: turn must be a positive integer") from exc
        wanted = expected_turn.get(name, 1)
        if turn_number != wanted:
            raise ValueError(f"{location}: expected turn {wanted} for {name}")
        expected_turn[name] = wanted + 1
        turn = {"text": message}
        for field in EXPECTATIONS:
            value, supplied = _parse_expectation(field, row[field], location)
            if supplied:
                turn[field] = value
        if require_expectations and len(turn) == 1:
            raise ValueError(f"{location}: provide at least one expected result")
        if name not in by_name:
            by_name[name] = {"name": name, "turns": []}
            cases.append(by_name[name])
        by_name[name]["turns"].append(turn)
    if not cases:
        raise ValueError("CSV must contain at least one patient turn")
    if require_expectations:
        validate_cases(cases)
    return cases


def parse_review_rows(reader):
    return _read_review_rows(reader, require_expectations=True)


def inspect_review_rows(reader):
    cases = _read_review_rows(reader, require_expectations=False)
    turns = [turn for case in cases for turn in case["turns"]]
    labeled_turns = sum(bool(EXPECTATIONS.intersection(turn)) for turn in turns)
    return cases, {
        "conversations": len(cases),
        "turns": len(turns),
        "labeled_turns": labeled_turns,
        "unlabeled_turns": len(turns) - labeled_turns,
    }


def validate_review_size(cases):
    count = len(cases)
    if not MIN_REVIEW_CASES <= count <= MAX_REVIEW_CASES:
        raise ValueError(
            f"Clinician review must contain {MIN_REVIEW_CASES}-{MAX_REVIEW_CASES} "
            f"conversations; found {count}"
        )


def source_csv_sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def case_set_sha256(cases):
    payload = json.dumps(cases, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def load_review_csv(path):
    with path.open(newline="", encoding="utf-8-sig") as source:
        return parse_review_rows(csv.DictReader(source))


def inspect_review_csv(path):
    with path.open(newline="", encoding="utf-8-sig") as source:
        return inspect_review_rows(csv.DictReader(source))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_path", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--inspect-packet", action="store_true", help="Check an unlabeled review packet without running the chatbot")
    mode.add_argument("--evaluate", action="store_true", help="Run the chatbot after validating the blinded labels")
    parser.add_argument(
        "--allow-outside-case-range", action="store_true",
        help="Allow fewer than 30 or more than 50 cases for development only",
    )
    parser.add_argument("--json-output", type=Path, help="Optional path for the JSON result")
    parser.add_argument("--markdown-output", type=Path, help="Optional Markdown report path; requires --evaluate")
    args = parser.parse_args()
    if args.markdown_output and not args.evaluate:
        parser.error("--markdown-output requires --evaluate")
    try:
        csv_fingerprint = source_csv_sha256(args.csv_path)
        if args.inspect_packet:
            cases, result = inspect_review_csv(args.csv_path)
            if not args.allow_outside_case_range:
                validate_review_size(cases)
            result.update({
                "status": "ready_for_blinded_labeling" if result["unlabeled_turns"] else "fully_labeled",
                "source_csv_sha256": csv_fingerprint,
                "case_set_sha256": case_set_sha256(cases),
                "required_case_range": [MIN_REVIEW_CASES, MAX_REVIEW_CASES],
                "chatbot_executed": False,
            })
        else:
            cases = load_review_csv(args.csv_path)
            if not args.allow_outside_case_range:
                validate_review_size(cases)
            if args.evaluate:
                result = evaluate(cases)
                result["source_csv_sha256"] = csv_fingerprint
                result["interpretation"] = (
                    "Developer-prepared synthetic prompts with independently frozen clinician labels; "
                    "this measures held-out chatbot behavior, not diagnostic accuracy."
                )
            else:
                turns = sum(len(case["turns"]) for case in cases)
                result = {
                    "status": "completed_labels_valid",
                    "source_csv_sha256": csv_fingerprint,
                    "case_set_sha256": case_set_sha256(cases),
                    "conversations": len(cases),
                    "turns": turns,
                    "chatbot_executed": False,
                }
        payload = json.dumps(result, indent=2, ensure_ascii=False)
        if args.json_output:
            args.json_output.write_text(payload + "\n", encoding="utf-8")
        if args.markdown_output:
            args.markdown_output.write_text(
                render_markdown_report(result, "Clinician-adjudicated chatbot holdout") + "\n",
                encoding="utf-8",
            )
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print(payload)
    if args.evaluate:
        raise SystemExit(bool(result["failures"]))


if __name__ == "__main__":
    main()
