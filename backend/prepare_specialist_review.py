"""Create a two-phase, clinician-ready chatbot review bundle."""

import argparse
import hashlib
import json
import shutil
from pathlib import Path

from clinician_holdout import (
    case_set_sha256,
    inspect_review_csv,
    source_csv_sha256,
    validate_review_size,
)
from guidance_review import DEFAULT_PACKET_PATH, inspect_review_packet


BACKEND_DIRECTORY = Path(__file__).resolve().parent
ROOT_DIRECTORY = BACKEND_DIRECTORY.parent
DEFAULT_HOLDOUT_PACKET = BACKEND_DIRECTORY / "data" / "clinician_holdout_review_packet.csv"
DEFAULT_HOLDOUT_GUIDE = BACKEND_DIRECTORY / "CLINICIAN_REVIEWER_GUIDE.md"
DEFAULT_GUIDANCE_PACKET = DEFAULT_PACKET_PATH
DEFAULT_GUIDANCE_GUIDE = ROOT_DIRECTORY / "CHATBOT_GUIDANCE_REVIEW.md"
DEFAULT_COORDINATOR_GUIDE = ROOT_DIRECTORY / "SPECIALIST_REVIEW_HANDOFF.md"
BUNDLE_VERSION = "2026-10-03-v2"
MANIFEST_NAME = "specialist_review_manifest.json"

PHASE_ONE_DIRECTORY = "phase-1-blinded-holdout"
PHASE_TWO_DIRECTORY = "phase-2-guidance-review"
REVIEWER_DIRECTORIES = ("reviewer-a", "reviewer-b")
HOLDOUT_FILE_NAME = "clinician_holdout_review.csv"
HOLDOUT_GUIDE_NAME = "CLINICIAN_REVIEWER_GUIDE.md"
GUIDANCE_FILE_NAME = "chatbot_guidance_review.csv"
GUIDANCE_GUIDE_NAME = "CHATBOT_GUIDANCE_REVIEW.md"
COORDINATOR_GUIDE_NAME = "COORDINATOR_CHECKLIST.md"


def file_sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def _require_file(path, label):
    path = Path(path)
    if not path.is_file():
        raise ValueError(f"{label} not found: {path}")
    return path


def prepare_specialist_review_bundle(
    output_dir,
    holdout_packet=DEFAULT_HOLDOUT_PACKET,
    holdout_guide=DEFAULT_HOLDOUT_GUIDE,
    guidance_packet=DEFAULT_GUIDANCE_PACKET,
    guidance_guide=DEFAULT_GUIDANCE_GUIDE,
    coordinator_guide=DEFAULT_COORDINATOR_GUIDE,
):
    output_dir = Path(output_dir)
    if output_dir.exists():
        raise ValueError(f"Refusing to overwrite an existing review bundle: {output_dir}")

    holdout_packet = _require_file(holdout_packet, "Holdout packet")
    holdout_guide = _require_file(holdout_guide, "Holdout reviewer guide")
    guidance_packet = _require_file(guidance_packet, "Guidance review packet")
    guidance_guide = _require_file(guidance_guide, "Guidance reviewer guide")
    coordinator_guide = _require_file(coordinator_guide, "Coordinator guide")

    holdout_cases, holdout_report = inspect_review_csv(holdout_packet)
    validate_review_size(holdout_cases)
    if holdout_report["labeled_turns"]:
        raise ValueError("The holdout source contains labels and is not blinded")

    _, guidance_report = inspect_review_packet(guidance_packet)
    if guidance_report["reviewed_rows"]:
        raise ValueError("The guidance source already contains review decisions")
    expected_pending = {"pending-specialist-review": guidance_report["rows"]}
    if guidance_report["decision_counts"] != expected_pending:
        raise ValueError("Every guidance row must be pending specialist review")

    phase_one = output_dir / PHASE_ONE_DIRECTORY
    phase_two = output_dir / PHASE_TWO_DIRECTORY
    reviewer_hashes = {}
    for reviewer in REVIEWER_DIRECTORIES:
        reviewer_dir = phase_one / reviewer
        reviewer_dir.mkdir(parents=True, exist_ok=False)
        holdout_target = reviewer_dir / HOLDOUT_FILE_NAME
        guide_target = reviewer_dir / HOLDOUT_GUIDE_NAME
        shutil.copyfile(holdout_packet, holdout_target)
        shutil.copyfile(holdout_guide, guide_target)
        reviewer_hashes[reviewer] = {
            HOLDOUT_FILE_NAME: file_sha256(holdout_target),
            HOLDOUT_GUIDE_NAME: file_sha256(guide_target),
        }

    phase_two.mkdir(parents=True, exist_ok=False)
    guidance_target = phase_two / GUIDANCE_FILE_NAME
    guidance_guide_target = phase_two / GUIDANCE_GUIDE_NAME
    shutil.copyfile(guidance_packet, guidance_target)
    shutil.copyfile(guidance_guide, guidance_guide_target)

    coordinator_target = output_dir / COORDINATOR_GUIDE_NAME
    shutil.copyfile(coordinator_guide, coordinator_target)

    manifest = {
        "bundle_version": BUNDLE_VERSION,
        "status": "ready_for_ordered_specialist_review",
        "review_sequence": [
            "phase-1-blinded-holdout",
            "lock-both-independent-reviewer-files",
            "phase-2-guidance-review",
            "adjudication-and-validation",
        ],
        "phase_1": {
            "conversations": holdout_report["conversations"],
            "turns": holdout_report["turns"],
            "labeled_turns": holdout_report["labeled_turns"],
            "chatbot_outputs_included": False,
            "source_packet_sha256": source_csv_sha256(holdout_packet),
            "case_set_sha256": case_set_sha256(holdout_cases),
            "reviewer_files_sha256": reviewer_hashes,
        },
        "phase_2": {
            "packet_version": guidance_report["packet_version"],
            "rows": guidance_report["rows"],
            "review_type_counts": guidance_report["review_type_counts"],
            "language_counts": guidance_report["language_counts"],
            "decision_counts": guidance_report["decision_counts"],
            "chatbot_outputs_included": True,
            "source_packet_sha256": guidance_report["source_csv_sha256"],
            "content_set_sha256": guidance_report["content_set_sha256"],
            "files_sha256": {
                GUIDANCE_FILE_NAME: file_sha256(guidance_target),
                GUIDANCE_GUIDE_NAME: file_sha256(guidance_guide_target),
            },
        },
        "coordinator_checklist_sha256": file_sha256(coordinator_target),
        "privacy": (
            "Use synthetic cases only. Keep reviewer identity, qualifications, signatures, "
            "and returned files in protected study records outside the public repository."
        ),
    }
    manifest_path = output_dir / MANIFEST_NAME
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    try:
        manifest = prepare_specialist_review_bundle(args.output_dir)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
