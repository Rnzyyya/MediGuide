"""Validate the balanced, specialist-reviewable category training corpus."""

import argparse
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

from nlp_engine import mediguide_nlp


DATA_DIRECTORY = Path(__file__).resolve().parent / "data"
DEFAULT_CORPUS_PATH = DATA_DIRECTORY / "orthopedic_category_training_candidates.csv"
HOLDOUT_PATH = DATA_DIRECTORY / "clinician_holdout_review_packet.csv"
SUPPLEMENTAL_PATH = DATA_DIRECTORY / "orthopedic_utterances_bilingual.csv"
COLUMNS = (
    "case_id", "utterance", "proposed_category", "approved_category",
    "language", "source", "review_status", "reviewer_notes",
)
CATEGORIES = {"bone", "injury", "joint", "muscle", "nerve", "spine"}
LANGUAGES = {"en", "fil", "taglish"}
STATUSES = {"pending-specialist-review", "specialist-approved", "rejected"}
EXPECTED_ROWS = 144
EXPECTED_PER_CATEGORY = 24
EXPECTED_PER_LANGUAGE = 48
EXPECTED_PER_CATEGORY_LANGUAGE = 8


def normalized_text(text):
    return mediguide_nlp._normalize_for_model(text)


def load_reference_texts():
    texts = {}
    for path, column in (
        (HOLDOUT_PATH, "patient_message"),
        (SUPPLEMENTAL_PATH, "utterance"),
    ):
        with path.open(newline="", encoding="utf-8-sig") as source:
            for row in csv.DictReader(source):
                normalized = normalized_text(row[column])
                if normalized:
                    texts.setdefault(normalized, []).append(path.name)
    return texts


def parse_corpus_rows(reader):
    if reader.fieldnames != list(COLUMNS):
        raise ValueError("CSV headers do not match the category corpus template")
    rows = []
    seen_ids = set()
    seen_texts = {}
    reference_texts = load_reference_texts()
    for row_number, row in enumerate(reader, 2):
        location = f"CSV row {row_number}"
        if None in row or any(row.get(column) is None for column in COLUMNS):
            raise ValueError(f"{location}: row has extra or missing columns")
        values = {key: value.strip() for key, value in row.items()}
        case_id = values["case_id"]
        if not re.fullmatch(r"C\d{3}", case_id):
            raise ValueError(f"{location}: case_id must use C followed by three digits")
        if case_id in seen_ids:
            raise ValueError(f"{location}: duplicate case_id {case_id}")
        seen_ids.add(case_id)
        if not values["utterance"]:
            raise ValueError(f"{location}: utterance is required")
        if values["proposed_category"] not in CATEGORIES:
            raise ValueError(f"{location}: invalid proposed_category")
        if values["language"] not in LANGUAGES:
            raise ValueError(f"{location}: invalid language")
        if not values["source"]:
            raise ValueError(f"{location}: source is required")
        status = values["review_status"]
        if status not in STATUSES:
            raise ValueError(f"{location}: invalid review_status")
        approved = values["approved_category"]
        notes = values["reviewer_notes"]
        if status == "pending-specialist-review" and approved:
            raise ValueError(f"{location}: pending rows cannot have an approved_category")
        if status == "specialist-approved":
            if approved not in CATEGORIES:
                raise ValueError(f"{location}: approved rows need a valid approved_category")
            if not notes:
                raise ValueError(f"{location}: approved rows need reviewer_notes")
        if status == "rejected" and (approved or not notes):
            raise ValueError(f"{location}: rejected rows need notes and no approved_category")

        normalized = normalized_text(values["utterance"])
        if not normalized:
            raise ValueError(f"{location}: utterance is empty after normalization")
        if normalized in seen_texts:
            raise ValueError(f"{location}: duplicates {seen_texts[normalized]} after normalization")
        if normalized in reference_texts:
            sources = ", ".join(sorted(set(reference_texts[normalized])))
            raise ValueError(f"{location}: utterance overlaps frozen data in {sources}")
        seen_texts[normalized] = case_id
        rows.append(values)
    if not rows:
        raise ValueError("Category corpus must contain rows")
    return rows


def validate_balance(rows):
    expected_ids = {f"C{number:03d}" for number in range(1, EXPECTED_ROWS + 1)}
    actual_ids = {row["case_id"] for row in rows}
    if actual_ids != expected_ids:
        raise ValueError("Category corpus must contain each case_id from C001 through C144 exactly once")
    category_counts = Counter(row["proposed_category"] for row in rows)
    language_counts = Counter(row["language"] for row in rows)
    cross_counts = Counter((row["proposed_category"], row["language"]) for row in rows)
    if len(rows) != EXPECTED_ROWS:
        raise ValueError(f"Category corpus must contain {EXPECTED_ROWS} rows; found {len(rows)}")
    if category_counts != Counter({category: EXPECTED_PER_CATEGORY for category in CATEGORIES}):
        raise ValueError("Proposed categories must contain exactly 24 rows each")
    if language_counts != Counter({language: EXPECTED_PER_LANGUAGE for language in LANGUAGES}):
        raise ValueError("Languages must contain exactly 48 rows each")
    expected_cross = Counter({
        (category, language): EXPECTED_PER_CATEGORY_LANGUAGE
        for category in CATEGORIES for language in LANGUAGES
    })
    if cross_counts != expected_cross:
        raise ValueError("Each category-language pair must contain exactly eight rows")
    return category_counts, language_counts, cross_counts


def approved_balance(rows):
    approved_rows = [row for row in rows if row["review_status"] == "specialist-approved"]
    category_counts = Counter(row["approved_category"] for row in approved_rows)
    cross_counts = Counter((row["approved_category"], row["language"]) for row in approved_rows)
    expected_categories = Counter({category: EXPECTED_PER_CATEGORY for category in CATEGORIES})
    expected_cross = Counter({
        (category, language): EXPECTED_PER_CATEGORY_LANGUAGE
        for category in CATEGORIES for language in LANGUAGES
    })
    balanced = (
        len(approved_rows) == EXPECTED_ROWS
        and category_counts == expected_categories
        and cross_counts == expected_cross
    )
    return approved_rows, category_counts, cross_counts, balanced


def inspect_corpus(path=DEFAULT_CORPUS_PATH, require_approved=False):
    path = Path(path)
    with path.open(newline="", encoding="utf-8-sig") as source:
        rows = parse_corpus_rows(csv.DictReader(source))
    category_counts, language_counts, cross_counts = validate_balance(rows)
    statuses = Counter(row["review_status"] for row in rows)
    approved_rows, approved_counts, approved_cross, approvals_balanced = approved_balance(rows)
    if require_approved and statuses != Counter({"specialist-approved": EXPECTED_ROWS}):
        raise ValueError("All 144 rows must be specialist-approved before training")
    if require_approved and not approvals_balanced:
        raise ValueError("Approved categories must retain eight rows per category-language pair")
    return rows, {
        "source_csv_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "rows": len(rows),
        "proposed_category_counts": dict(sorted(category_counts.items())),
        "language_counts": dict(sorted(language_counts.items())),
        "category_language_counts": {
            f"{category}:{language}": cross_counts[(category, language)]
            for category in sorted(CATEGORIES) for language in sorted(LANGUAGES)
        },
        "review_status": dict(sorted(statuses.items())),
        "approved_category_counts": dict(sorted(approved_counts.items())),
        "approved_category_language_counts": {
            f"{category}:{language}": approved_cross[(category, language)]
            for category in sorted(CATEGORIES) for language in sorted(LANGUAGES)
            if approved_cross[(category, language)]
        },
        "approved_rows": len(approved_rows),
        "approved_labels_balanced": approvals_balanced,
        "ready_for_training": (
            statuses == Counter({"specialist-approved": EXPECTED_ROWS})
            and approvals_balanced
        ),
        "frozen_reference_files_checked": [HOLDOUT_PATH.name, SUPPLEMENTAL_PATH.name],
    }


def approved_training_examples(path=DEFAULT_CORPUS_PATH):
    rows, _ = inspect_corpus(path, require_approved=True)
    return [(row["utterance"], row["approved_category"]) for row in rows]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_path", type=Path, nargs="?", default=DEFAULT_CORPUS_PATH)
    parser.add_argument("--require-approved", action="store_true")
    args = parser.parse_args()
    try:
        _, report = inspect_corpus(args.csv_path, args.require_approved)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
