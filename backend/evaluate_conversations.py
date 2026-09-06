"""Evaluate complete conversations; accepts a separately authored JSON test file."""

import argparse
import json
from pathlib import Path
import statistics
import time

from app import process_message


def evaluate(cases):
    failures, durations = [], []
    total_turns = passed_turns = passed_conversations = 0
    for case in cases:
        state, passed = None, True
        for index, turn in enumerate(case["turns"]):
            started = time.perf_counter()
            result = process_message(turn["text"], state)
            durations.append((time.perf_counter() - started) * 1000)
            state = result["state"]
            actual = {**state, "category": state.get("care_category"), "emergency": bool(result.get("is_emergency"))}
            checks = {key: actual.get(key) == turn[key] for key in ("stage", "side", "severity", "duration", "category", "emergency", "language", "severity_uncertain", "duration_uncertain") if key in turn}
            if "body" in turn:
                checks["body"] = turn["body"] in state.get("affected_body_parts", [])
            total_turns += 1
            if all(checks.values()):
                passed_turns += 1
            else:
                passed = False
                failures.append({"case": case["name"], "turn": index + 1, "failed_checks": [k for k, v in checks.items() if not v]})
        passed_conversations += int(passed)
    return {
        "conversations": len(cases), "passed_conversations": passed_conversations,
        "turns": total_turns, "passed_turns": passed_turns,
        "processing_latency_median_ms": round(statistics.median(durations), 2) if durations else None,
        "failures": failures,
        "interpretation": "Researcher-authored regression evaluation, not clinical or independent validation. Latency excludes network and model startup.",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cases", type=Path, default=Path(__file__).parent / "data/chat_conversation_cases.json")
    args = parser.parse_args()
    report = evaluate(json.loads(args.cases.read_text(encoding="utf-8")))
    print(json.dumps(report, indent=2))
    raise SystemExit(bool(report["failures"]))
