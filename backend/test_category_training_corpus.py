import csv
import io
import unittest

from category_training_corpus import (
    COLUMNS,
    approved_training_examples,
    inspect_corpus,
    parse_corpus_rows,
)


def reader(row):
    return csv.DictReader(io.StringIO(",".join(COLUMNS) + "\n" + row))


class CategoryTrainingCorpusTests(unittest.TestCase):
    def test_committed_candidate_corpus_is_balanced_and_blocked_from_training(self):
        _, report = inspect_corpus()
        self.assertEqual(report["rows"], 144)
        self.assertEqual(set(report["proposed_category_counts"].values()), {24})
        self.assertEqual(set(report["language_counts"].values()), {48})
        self.assertEqual(set(report["category_language_counts"].values()), {8})
        self.assertEqual(report["review_status"], {"pending-specialist-review": 144})
        self.assertEqual(report["approved_rows"], 0)
        self.assertFalse(report["approved_labels_balanced"])
        self.assertFalse(report["ready_for_training"])
        self.assertEqual(len(report["source_csv_sha256"]), 64)
        with self.assertRaisesRegex(ValueError, "specialist-approved"):
            approved_training_examples()

    def test_rejects_duplicate_ids_and_normalized_utterances(self):
        duplicate_id = (
            "C001,Fresh phrase,joint,,en,synthetic,pending-specialist-review,\n"
            "C001,Another phrase,joint,,en,synthetic,pending-specialist-review,"
        )
        with self.assertRaisesRegex(ValueError, "duplicate case_id"):
            parse_corpus_rows(reader(duplicate_id))
        duplicate_text = (
            "C001,Unique sample,joint,,en,synthetic,pending-specialist-review,\n"
            "C002,unique sample!,joint,,en,synthetic,pending-specialist-review,"
        )
        with self.assertRaisesRegex(ValueError, "duplicates C001"):
            parse_corpus_rows(reader(duplicate_text))

    def test_pending_approved_and_rejected_states_are_strict(self):
        with self.assertRaisesRegex(ValueError, "pending rows"):
            parse_corpus_rows(reader(
                "C001,Fresh phrase,joint,joint,en,synthetic,pending-specialist-review,"
            ))
        with self.assertRaisesRegex(ValueError, "approved rows need reviewer_notes"):
            parse_corpus_rows(reader(
                "C001,Fresh phrase,joint,joint,en,synthetic,specialist-approved,"
            ))
        with self.assertRaisesRegex(ValueError, "rejected rows need notes"):
            parse_corpus_rows(reader(
                "C001,Fresh phrase,joint,,en,synthetic,rejected,"
            ))


if __name__ == "__main__":
    unittest.main()
