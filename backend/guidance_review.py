"""Generate and validate the clinician review packet for chatbot care content."""

import argparse
import csv
import hashlib
import json
import re
from collections import Counter
from datetime import date
from pathlib import Path

from app import CHAT_PRIORITY_COPY, SAFETY_SCREEN_COPY, process_message, safety_screen_result
from nlp_engine import mediguide_nlp


DATA_DIRECTORY = Path(__file__).resolve().parent / "data"
DEFAULT_PACKET_PATH = DATA_DIRECTORY / "chatbot_guidance_review_packet_v2.csv"
PACKET_VERSION = "2026-10-03-v2"
COLUMNS = (
    "packet_version",
    "item_id",
    "review_type",
    "language",
    "clinical_scenario",
    "expected_action",
    "current_content",
    "content_sha256",
    "decision",
    "proposed_revision",
    "reviewer_name",
    "reviewer_credentials",
    "reviewed_at",
    "reviewer_notes",
)
LANGUAGES = ("english", "filipino")
LANGUAGE_CODES = {"english": "EN", "filipino": "FIL"}
REVIEW_TYPES = {"guidance", "safety-question", "escalation-message", "priority-message"}
EXPECTED_ACTIONS = {
    "general-guidance",
    "ask-safety",
    "same-day-assessment",
    "emergency-assessment",
    "crisis-support",
    "monitor",
    "clinic-assessment",
    "prompt-assessment",
}
DECISIONS = {
    "pending-specialist-review",
    "specialist-approved",
    "revision-requested",
    "rejected",
}

GUIDANCE_PROFILES = (
    ("JOINT-DEFAULT", "joint", ["joint"], "joint pain", "Joint concern without a more specific body region or symptom"),
    ("JOINT-SWELLING", "joint", ["knee"], "knee swelling", "Swollen joint without a detected emergency warning"),
    ("JOINT-STIFFNESS", "joint", ["knee"], "knee stiffness", "Joint stiffness without swelling"),
    ("JOINT-LOWER-LIMB", "joint", ["knee"], "knee pain", "Lower-limb joint pain affecting weight-bearing activity"),
    ("JOINT-UPPER-LIMB", "joint", ["shoulder"], "shoulder pain", "Upper-limb joint pain affecting lifting or gripping"),
    ("MUSCLE", "muscle", ["leg"], "leg muscle cramp", "Muscle pain, cramping, or spasm"),
    ("INJURY", "injury", ["ankle"], "ankle sprain injury", "Orthopedic soft-tissue injury after safety screening"),
    ("BONE-TRAUMATIC", "bone", ["rib"], "rib injury", "Bone concern associated with trauma or possible fracture"),
    ("BONE-NONTRAUMATIC", "bone", ["rib"], "rib bone pain", "Localized bone discomfort without reported trauma"),
    ("SPINE", "spine", ["back"], "back pain", "Back or neck concern after safety screening"),
    ("NERVE", "nerve", ["hand"], "hand numbness", "Nerve-related concern after safety screening"),
)

SAFETY_SCENARIOS = {
    "injury": "Injury follow-up checking deformity, sensation, circulation, and movement",
    "spine": "Spine follow-up checking bladder, bowel, saddle-area, and leg weakness warnings",
    "nerve": "Nerve follow-up checking sudden or rapidly worsening loss of function",
    "joint_infection": "Joint follow-up checking heat, redness, fever, chills, and systemic illness",
}

DIRECT_ESCALATION_CASES = (
    (
        "CRISIS-SUPPORT",
        "crisis-support",
        "Mental-health crisis language encountered during orthopedic chat",
        {"english": "I want to die", "filipino": "Ayoko na mabuhay"},
    ),
    (
        "ORTHOPEDIC-EMERGENCY",
        "emergency-assessment",
        "Immediate orthopedic warning such as exposed bone, deformity, or lost circulation",
        {"english": "A bone is sticking out of my leg", "filipino": "Nakalabas ang buto sa braso ko"},
    ),
    (
        "SAME-DAY-URGENT",
        "same-day-assessment",
        "Same-day warning such as fever with a hot, red, or swollen joint",
        {
            "english": "I have fever and a hot swollen knee",
            "filipino": "May lagnat ako at mainit at namamaga ang tuhod ko",
        },
    ),
)


def content_sha256(content):
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


def _row(item_id, review_type, language, scenario, expected_action, content):
    return {
        "packet_version": PACKET_VERSION,
        "item_id": f"{item_id}-{LANGUAGE_CODES[language]}",
        "review_type": review_type,
        "language": language,
        "clinical_scenario": scenario,
        "expected_action": expected_action,
        "current_content": content,
        "content_sha256": content_sha256(content),
        "decision": "pending-specialist-review",
        "proposed_revision": "",
        "reviewer_name": "",
        "reviewer_credentials": "",
        "reviewed_at": "",
        "reviewer_notes": "",
    }


def _numbered(items):
    return "\n".join(f"{number}. {item}" for number, item in enumerate(items, 1))


def _direct_escalation_reply(message, language):
    state = {
        "stage": "ASK_SYMPTOMS",
        "language": language,
        "preferred_language": language,
    }
    return process_message(message, state)["reply"]


def canonical_review_items():
    rows = []
    priority_actions = {
        "mild": "monitor", "LOW": "monitor",
        "moderate": "clinic-assessment", "MEDIUM": "clinic-assessment",
        "severe": "prompt-assessment", "HIGH": "prompt-assessment",
        "emergency": "emergency-assessment", "EMERGENCY": "emergency-assessment",
    }
    for engine, levels in CHAT_PRIORITY_COPY.items():
        for level, translations in levels.items():
            for language in LANGUAGES:
                copy = translations[language]
                rows.append(_row(
                    f"PRIORITY-{engine.upper()}-{level.upper()}",
                    "priority-message",
                    language,
                    f"{engine} guidance priority wording at level {level}; triage rules are unchanged",
                    priority_actions[level],
                    f"{copy['priority']}: {copy['message']}",
                ))
    for profile_id, category, body_parts, symptoms, scenario in GUIDANCE_PROFILES:
        for language in LANGUAGES:
            content = _numbered(
                mediguide_nlp.guidance_for(category, language, body_parts, symptoms)
            )
            rows.append(_row(
                f"GUIDANCE-{profile_id}",
                "guidance",
                language,
                scenario,
                "general-guidance",
                content,
            ))

    for screen, scenario in SAFETY_SCENARIOS.items():
        for language_index, language in enumerate(LANGUAGES):
            rows.append(_row(
                f"SAFETY-QUESTION-{screen.replace('_', '-').upper()}",
                "safety-question",
                language,
                scenario,
                "ask-safety",
                SAFETY_SCREEN_COPY[screen][language_index],
            ))

    safety_results = (
        (
            "SAFETY-RESULT-UNCERTAIN",
            "same-day-assessment",
            "User cannot confirm or deny a targeted safety warning",
            lambda language: safety_screen_result("injury", language, {}, uncertain=True)["reply"],
        ),
        (
            "SAFETY-RESULT-JOINT-INFECTION",
            "same-day-assessment",
            "User confirms heat or redness with fever, chills, or feeling unwell",
            lambda language: safety_screen_result("joint_infection", language, {})["reply"],
        ),
        (
            "SAFETY-RESULT-EMERGENCY",
            "emergency-assessment",
            "User confirms an injury, spine, or nerve emergency warning",
            lambda language: safety_screen_result("injury", language, {})["reply"],
        ),
    )
    for item_id, expected_action, scenario, content_for in safety_results:
        for language in LANGUAGES:
            rows.append(_row(
                item_id,
                "escalation-message",
                language,
                scenario,
                expected_action,
                content_for(language),
            ))

    for item_id, expected_action, scenario, messages in DIRECT_ESCALATION_CASES:
        for language in LANGUAGES:
            rows.append(_row(
                item_id,
                "escalation-message",
                language,
                scenario,
                expected_action,
                _direct_escalation_reply(messages[language], language),
            ))
    return rows


def write_template(path):
    path = Path(path)
    if path.exists():
        raise ValueError(f"Refusing to overwrite existing review packet: {path}")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8-sig") as destination:
        writer = csv.DictWriter(destination, fieldnames=COLUMNS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(canonical_review_items())


def _validate_review_metadata(row, location):
    decision = row["decision"]
    review_fields = (
        row["reviewer_name"],
        row["reviewer_credentials"],
        row["reviewed_at"],
        row["reviewer_notes"],
    )
    if decision == "pending-specialist-review":
        if row["proposed_revision"] or any(review_fields):
            raise ValueError(f"{location}: pending rows cannot contain review details")
        return
    if not all(review_fields):
        raise ValueError(
            f"{location}: reviewed rows require reviewer name, credentials, date, and notes"
        )
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", row["reviewed_at"]):
        raise ValueError(f"{location}: reviewed_at must use YYYY-MM-DD")
    try:
        date.fromisoformat(row["reviewed_at"])
    except ValueError as exc:
        raise ValueError(f"{location}: reviewed_at is not a valid date") from exc
    if decision == "revision-requested" and not row["proposed_revision"]:
        raise ValueError(f"{location}: revision-requested rows need proposed_revision")
    if decision == "specialist-approved" and row["proposed_revision"]:
        raise ValueError(f"{location}: approved rows cannot contain proposed_revision")


def parse_review_rows(reader):
    if reader.fieldnames != list(COLUMNS):
        raise ValueError("CSV headers do not match the chatbot guidance review template")
    canonical = {row["item_id"]: row for row in canonical_review_items()}
    rows = []
    seen_ids = set()
    for row_number, raw_row in enumerate(reader, 2):
        location = f"CSV row {row_number}"
        if None in raw_row or any(raw_row.get(column) is None for column in COLUMNS):
            raise ValueError(f"{location}: row has extra or missing columns")
        row = {column: raw_row[column].strip() for column in COLUMNS}
        item_id = row["item_id"]
        if item_id in seen_ids:
            raise ValueError(f"{location}: duplicate item_id {item_id}")
        seen_ids.add(item_id)
        expected = canonical.get(item_id)
        if expected is None:
            raise ValueError(f"{location}: unknown item_id {item_id}")
        for field in (
            "packet_version",
            "review_type",
            "language",
            "clinical_scenario",
            "expected_action",
            "current_content",
            "content_sha256",
        ):
            if row[field] != expected[field]:
                raise ValueError(f"{location}: {field} does not match the current runtime catalog")
        if row["review_type"] not in REVIEW_TYPES:
            raise ValueError(f"{location}: invalid review_type")
        if row["language"] not in LANGUAGES:
            raise ValueError(f"{location}: invalid language")
        if row["expected_action"] not in EXPECTED_ACTIONS:
            raise ValueError(f"{location}: invalid expected_action")
        if row["decision"] not in DECISIONS:
            raise ValueError(f"{location}: invalid decision")
        if content_sha256(row["current_content"]) != row["content_sha256"]:
            raise ValueError(f"{location}: content_sha256 does not match current_content")
        _validate_review_metadata(row, location)
        rows.append(row)
    if seen_ids != set(canonical):
        missing = sorted(set(canonical) - seen_ids)
        raise ValueError(f"Review packet is missing required items: {', '.join(missing)}")
    return rows


def load_review_packet(path=DEFAULT_PACKET_PATH):
    path = Path(path)
    with path.open(newline="", encoding="utf-8-sig") as source:
        return parse_review_rows(csv.DictReader(source))


def review_summary(rows, source_path=None):
    decisions = Counter(row["decision"] for row in rows)
    review_types = Counter(row["review_type"] for row in rows)
    languages = Counter(row["language"] for row in rows)
    reviewed = len(rows) - decisions["pending-specialist-review"]
    content_fingerprint = hashlib.sha256(json.dumps(
        [(row["item_id"], row["content_sha256"]) for row in rows],
        ensure_ascii=False,
        separators=(",", ":"),
    ).encode("utf-8")).hexdigest()
    report = {
        "packet_version": PACKET_VERSION,
        "rows": len(rows),
        "content_set_sha256": content_fingerprint,
        "review_type_counts": dict(sorted(review_types.items())),
        "language_counts": dict(sorted(languages.items())),
        "decision_counts": dict(sorted(decisions.items())),
        "reviewed_rows": reviewed,
        "all_rows_reviewed": reviewed == len(rows),
        "ready_for_clinical_use": decisions == Counter({"specialist-approved": len(rows)}),
    }
    if source_path:
        report["source_csv_sha256"] = hashlib.sha256(Path(source_path).read_bytes()).hexdigest()
    return report


def inspect_review_packet(path=DEFAULT_PACKET_PATH, require_reviewed=False, require_approved=False):
    rows = load_review_packet(path)
    report = review_summary(rows, path)
    if require_reviewed and not report["all_rows_reviewed"]:
        raise ValueError("Every guidance row must be reviewed before this packet is complete")
    if require_approved and not report["ready_for_clinical_use"]:
        raise ValueError("Every guidance row must be specialist-approved before clinical use")
    return rows, report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_path", type=Path, nargs="?", default=DEFAULT_PACKET_PATH)
    parser.add_argument("--write-template", type=Path, help="Create a new pending review packet")
    parser.add_argument("--require-reviewed", action="store_true")
    parser.add_argument("--require-approved", action="store_true")
    args = parser.parse_args()
    try:
        target = args.write_template or args.csv_path
        if args.write_template:
            write_template(target)
        _, report = inspect_review_packet(
            target,
            require_reviewed=args.require_reviewed or args.require_approved,
            require_approved=args.require_approved,
        )
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
