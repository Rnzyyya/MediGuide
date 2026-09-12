"""Convert a clinician-authored CSV into the conversation evaluation format."""

import argparse
import csv
import json
from pathlib import Path

from evaluate_conversations import BOOLEAN_FIELDS, EXPECTATIONS, evaluate, validate_cases


COLUMNS = (
    "case_name", "turn", "patient_message", "stage", "body", "side",
    "severity", "duration", "category", "emergency", "language",
    "severity_uncertain", "duration_uncertain", "reply_contains", "reviewer_notes",
)
NULLABLE_FIELDS = {"side", "severity", "duration", "category"}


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
    return value, True


def parse_review_rows(reader):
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
        if len(turn) == 1:
            raise ValueError(f"{location}: provide at least one expected result")
        if name not in by_name:
            by_name[name] = {"name": name, "turns": []}
            cases.append(by_name[name])
        by_name[name]["turns"].append(turn)
    validate_cases(cases)
    return cases


def load_review_csv(path):
    with path.open(newline="", encoding="utf-8-sig") as source:
        return parse_review_rows(csv.DictReader(source))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_path", type=Path)
    parser.add_argument("--evaluate", action="store_true", help="Run the chatbot after validating the blinded labels")
    args = parser.parse_args()
    try:
        cases = load_review_csv(args.csv_path)
        result = evaluate(cases) if args.evaluate else cases
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print(json.dumps(result, indent=2, ensure_ascii=False))
    if args.evaluate:
        raise SystemExit(bool(result["failures"]))


if __name__ == "__main__":
    main()
