"""Create two blinded clinician-review copies and a checksum manifest."""

import argparse
import hashlib
import json
from pathlib import Path

from clinician_holdout import (
    inspect_review_csv,
    case_set_sha256,
    source_csv_sha256,
    validate_review_size,
)


DEFAULT_PACKET = Path(__file__).parent / "data" / "clinician_holdout_review_packet.csv"
DEFAULT_GUIDE = Path(__file__).parent / "CLINICIAN_REVIEWER_GUIDE.md"
REVIEWER_FILES = (
    "clinician_holdout_reviewer_a.csv",
    "clinician_holdout_reviewer_b.csv",
)
GUIDE_NAME = "CLINICIAN_REVIEWER_GUIDE.md"
MANIFEST_NAME = "clinician_review_manifest.json"


def file_sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def prepare_review_package(packet_path, output_dir, guide_path=DEFAULT_GUIDE, validate_size=True):
    packet_path = Path(packet_path)
    output_dir = Path(output_dir)
    guide_path = Path(guide_path)
    cases, inspection = inspect_review_csv(packet_path)
    if validate_size:
        validate_review_size(cases)
    if inspection["labeled_turns"]:
        raise ValueError("The source packet already contains labels and is not blinded")
    if not guide_path.is_file():
        raise ValueError(f"Reviewer guide not found: {guide_path}")

    targets = [output_dir / name for name in (*REVIEWER_FILES, GUIDE_NAME, MANIFEST_NAME)]
    existing = [str(path) for path in targets if path.exists()]
    if existing:
        raise ValueError(
            "Refusing to overwrite an existing review package: " + ", ".join(existing)
        )

    output_dir.mkdir(parents=True, exist_ok=True)
    packet_bytes = packet_path.read_bytes()
    guide_bytes = guide_path.read_bytes()
    reviewer_hashes = {}
    for name in REVIEWER_FILES:
        target = output_dir / name
        target.write_bytes(packet_bytes)
        reviewer_hashes[name] = file_sha256(target)
    guide_target = output_dir / GUIDE_NAME
    guide_target.write_bytes(guide_bytes)

    manifest = {
        "status": "ready_for_independent_blinded_review",
        "conversations": inspection["conversations"],
        "turns": inspection["turns"],
        "labeled_turns": inspection["labeled_turns"],
        "chatbot_outputs_included": False,
        "source_packet": packet_path.name,
        "source_packet_sha256": source_csv_sha256(packet_path),
        "case_set_sha256": case_set_sha256(cases),
        "reviewer_files_sha256": reviewer_hashes,
        "reviewer_guide_sha256": file_sha256(guide_target),
        "distribution_instruction": (
            "Give each reviewer only their assigned CSV and the guide; keep reviewer identities separate."
        ),
    }
    manifest_path = output_dir / MANIFEST_NAME
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--packet", type=Path, default=DEFAULT_PACKET)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument(
        "--allow-outside-case-range",
        action="store_true",
        help="Allow fewer than 30 or more than 50 cases for development only",
    )
    args = parser.parse_args()
    try:
        manifest = prepare_review_package(
            args.packet,
            args.output_dir,
            validate_size=not args.allow_outside_case_range,
        )
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
