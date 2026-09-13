"""Evaluate complete conversations; accepts a separately authored JSON test file."""

import argparse
import json
import hashlib
from pathlib import Path
import statistics
import time

from evaluation_reporting import emergency_classification_summary, render_markdown_report, score_summary

EXPECTATIONS = {
    "stage", "side", "severity", "duration", "category", "emergency",
    "language", "severity_uncertain", "duration_uncertain", "body", "reply_contains",
}
BOOLEAN_FIELDS = {"emergency", "severity_uncertain", "duration_uncertain"}


def validate_cases(cases):
    if not isinstance(cases, list) or not cases:
        raise ValueError("Provide a nonempty list of conversations")
    names = set()
    for index, case in enumerate(cases, 1):
        if not isinstance(case, dict) or set(case) != {"name", "turns"}:
            raise ValueError(f"Conversation {index} must contain only name and turns")
        name = case["name"]
        if not isinstance(name, str) or not name.strip() or name.strip() in names:
            raise ValueError(f"Conversation {index} needs a unique, nonempty name")
        names.add(name.strip())
        if not isinstance(case["turns"], list) or not case["turns"]:
            raise ValueError(f"Conversation {index} needs at least one turn")
        for number, turn in enumerate(case["turns"], 1):
            location = f"Conversation {index}, turn {number}"
            if not isinstance(turn, dict):
                raise ValueError(f"{location} must be an object")
            if set(turn) - EXPECTATIONS - {"text"}:
                raise ValueError(f"{location} contains unsupported fields")
            if not isinstance(turn.get("text"), str) or not turn["text"].strip():
                raise ValueError(f"{location} needs nonempty text")
            if not EXPECTATIONS.intersection(turn):
                raise ValueError(f"{location} needs at least one expectation")
            for key in EXPECTATIONS.intersection(turn):
                value = turn[key]
                if key == "reply_contains":
                    valid = isinstance(value, list) and bool(value) and all(isinstance(item, str) and item.strip() for item in value)
                elif key in BOOLEAN_FIELDS:
                    valid = type(value) is bool
                elif key == "body":
                    valid = value is None or isinstance(value, str)
                    valid = valid or (
                        isinstance(value, list) and bool(value)
                        and all(isinstance(item, str) and item.strip() for item in value)
                    )
                else:
                    valid = isinstance(value, str) and bool(value.strip())
                    valid = valid or (value is None and key in {"side", "severity", "duration", "category"})
                if not valid:
                    raise ValueError(f"{location} has an invalid {key} expectation")


def evaluate(cases, processor=None):
    validate_cases(cases)
    if processor is None:
        from app import process_message
        processor = process_message
    failures, durations = [], []
    by_check = {}
    by_language = {}
    by_category = {}
    emergency_confusion = {
        "true_positive": 0,
        "true_negative": 0,
        "false_positive": 0,
        "false_negative": 0,
    }
    total_turns = passed_turns = passed_conversations = 0
    for case in cases:
        state, passed = None, True
        for index, turn in enumerate(case["turns"]):
            started = time.perf_counter()
            result = processor(turn["text"], state)
            durations.append((time.perf_counter() - started) * 1000)
            state = result["state"]
            actual = {**state, "category": state.get("care_category"), "emergency": bool(result.get("is_emergency"))}
            checks = {key: actual.get(key) == turn[key] for key in ("stage", "side", "severity", "duration", "category", "emergency", "language", "severity_uncertain", "duration_uncertain") if key in turn}
            if "body" in turn:
                expected = turn["body"]
                actual_bodies = state.get("affected_body_parts", [])
                if expected is None:
                    checks["body"] = not actual_bodies
                else:
                    expected_bodies = expected if isinstance(expected, list) else [expected]
                    checks["body"] = all(body in actual_bodies for body in expected_bodies)
            if "reply_contains" in turn:
                checks["reply_contains"] = all(fragment.casefold() in result.get("reply", "").casefold() for fragment in turn["reply_contains"])
            turn_passed = all(checks.values())
            for key, success in checks.items():
                counts = by_check.setdefault(key, {"checked": 0, "passed": 0})
                counts["checked"] += 1
                counts["passed"] += int(success)
            if "language" in turn:
                counts = by_language.setdefault(turn["language"], {"turns": 0, "passed_turns": 0})
                counts["turns"] += 1
                counts["passed_turns"] += int(turn_passed)
            if "category" in turn:
                category = turn["category"] if turn["category"] is not None else "none"
                counts = by_category.setdefault(category, {"turns": 0, "passed_turns": 0})
                counts["turns"] += 1
                counts["passed_turns"] += int(turn_passed)
            if "emergency" in turn:
                expected = turn["emergency"]
                observed = actual["emergency"]
                if expected and observed:
                    emergency_confusion["true_positive"] += 1
                elif not expected and not observed:
                    emergency_confusion["true_negative"] += 1
                elif not expected and observed:
                    emergency_confusion["false_positive"] += 1
                else:
                    emergency_confusion["false_negative"] += 1
            total_turns += 1
            if turn_passed:
                passed_turns += 1
            else:
                passed = False
                failures.append({"case": case["name"], "turn": index + 1, "failed_checks": [k for k, v in checks.items() if not v]})
        passed_conversations += int(passed)
    statistical_summary = {
        "overall": {
            "conversations": score_summary(passed_conversations, len(cases)),
            "turns": score_summary(passed_turns, total_turns),
        },
        "by_check": {
            name: score_summary(counts["passed"], counts["checked"])
            for name, counts in by_check.items()
        },
        "by_language": {
            name: score_summary(counts["passed_turns"], counts["turns"])
            for name, counts in by_language.items()
        },
        "by_category": {
            name: score_summary(counts["passed_turns"], counts["turns"])
            for name, counts in by_category.items()
        },
        "emergency_classification": emergency_classification_summary(emergency_confusion),
    }
    return {
        "case_set_sha256": hashlib.sha256(json.dumps(cases, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest(),
        "conversations": len(cases), "passed_conversations": passed_conversations,
        "turns": total_turns, "passed_turns": passed_turns,
        "processing_latency_median_ms": round(statistics.median(durations), 2) if durations else None,
        "failures": failures,
        "by_check": by_check,
        "by_language": by_language,
        "by_category": by_category,
        "emergency_confusion": emergency_confusion,
        "statistics": statistical_summary,
        "interpretation": "Researcher-authored regression evaluation, not clinical or independent validation. Latency excludes network and model startup.",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cases", type=Path, nargs="+", default=[
        Path(__file__).parent / "data" / name for name in (
            "chat_conversation_cases.json", "chat_correction_cases.json", "chat_retraction_cases.json",
            "chat_bilingual_cases.json", "chat_balanced_cases.json", "chat_adversarial_cases.json",
        )
    ])
    parser.add_argument("--json-output", type=Path, help="Optional path for the JSON report")
    parser.add_argument("--markdown-output", type=Path, help="Optional path for a thesis-readable Markdown report")
    args = parser.parse_args()
    try:
        cases = []
        for path in args.cases:
            loaded = json.loads(path.read_text(encoding="utf-8"))
            validate_cases(loaded)
            cases.extend(loaded)
        report = evaluate(cases)
        payload = json.dumps(report, indent=2)
        if args.json_output:
            args.json_output.write_text(payload + "\n", encoding="utf-8")
        if args.markdown_output:
            args.markdown_output.write_text(render_markdown_report(report) + "\n", encoding="utf-8")
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
    print(payload)
    raise SystemExit(bool(report["failures"]))
