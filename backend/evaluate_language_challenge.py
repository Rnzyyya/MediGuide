"""Separate input-language challenge; not an independent or clinical holdout."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import statistics
import subprocess

from evaluate_conversations import evaluate, validate_cases
from evaluation_reporting import render_markdown_report


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CASES = ROOT / "backend/data/chat_language_challenge_v1.json"
COHORTS = {"english", "filipino", "taglish"}
SCENARIOS = {"all_in_one", "typo", "ambiguity", "negation", "urgent"}
MULTITURN_SCENARIOS = {"correction", "conflict", "language_switch"}
DETAIL_SCENARIOS = {"multi_body", "onset_correction", "onset_retraction"}
FOLLOWUP_SCENARIOS = {"self_care", "avoid", "seek_care"}
MIXED_FOLLOWUP_SCENARIOS = {"paraphrase", "mixed_update", "mixed_warning"}
INFORMAL_SCENARIOS = {"informal_combined", "informal_correction", "changing_concern", "informal_warning"}
RESOLUTION_SCENARIOS = {"routine_resolution", "partial_context", "retained_warning"}
QUALIFIED_RESOLUTION_SCENARIOS = {"same_body", "implicit_body", "changed_body", "retained_warning"}
TREND_SCENARIOS = {"improving", "worsening", "scope", "retained_warning"}
DEVELOPMENT_FILES = (
    "chat_conversation_cases.json", "chat_correction_cases.json", "chat_retraction_cases.json",
    "chat_bilingual_cases.json", "chat_balanced_cases.json", "chat_adversarial_cases.json",
)


def normalize(text):
    return re.sub(r"[^\w]+", " ", text.casefold()).strip()


def validate_challenge(payload):
    if not isinstance(payload, dict) or set(payload) != {"version", "authorship", "cohorts"}:
        raise ValueError("Challenge needs only version, authorship and cohorts")
    if type(payload["version"]) is not int or payload["version"] not in (1, 2, 3, 4, 5, 6, 7, 8, 9) or payload["authorship"] != "researcher-authored":
        raise ValueError("Unsupported challenge version or authorship")
    allowed_scenarios = {1: SCENARIOS, 2: MULTITURN_SCENARIOS, 3: DETAIL_SCENARIOS, 4: FOLLOWUP_SCENARIOS,
                        5: MIXED_FOLLOWUP_SCENARIOS, 6: INFORMAL_SCENARIOS, 7: RESOLUTION_SCENARIOS,
                        8: QUALIFIED_RESOLUTION_SCENARIOS, 9: TREND_SCENARIOS}[payload["version"]]
    if not isinstance(payload["cohorts"], list) or len(payload["cohorts"]) != 3:
        raise ValueError("Include all three input-language cohorts")
    labels, names, lengths, scenario_counts, initial_texts = set(), set(), [], [], set()
    for cohort in payload["cohorts"]:
        if not isinstance(cohort, dict) or set(cohort) != {"input_language", "cases"}:
            raise ValueError("Cohort needs only input_language and cases")
        label = cohort["input_language"]
        if not isinstance(label, str) or label not in COHORTS or label in labels:
            raise ValueError("Unknown or duplicate input-language cohort")
        labels.add(label)
        if not isinstance(cohort["cases"], list) or not cohort["cases"]:
            raise ValueError("Each cohort needs cases")
        lengths.append(len(cohort["cases"]))
        scenarios = {}
        for case in cohort["cases"]:
            if not isinstance(case, dict) or set(case) != {"name", "scenario", "turns"}:
                raise ValueError("Case needs only name, scenario and turns")
            if not isinstance(case["scenario"], str) or case["scenario"] not in allowed_scenarios:
                raise ValueError("Unknown scenario")
            validate_cases([{"name": case["name"], "turns": case["turns"]}])
            if case["name"].strip() in names:
                raise ValueError("Case names must be unique across cohorts")
            names.add(case["name"].strip())
            initial = normalize(case["turns"][0]["text"])
            if not initial or initial in initial_texts:
                raise ValueError("Duplicate initial utterance")
            initial_texts.add(initial)
            for turn in case["turns"]:
                if turn.get("language") not in {"english", "filipino"} or type(turn.get("emergency")) is not bool:
                    raise ValueError("Every turn needs explicit reply-language and emergency expectations")
            scenarios[case["scenario"]] = scenarios.get(case["scenario"], 0) + 1
        if set(scenarios) != allowed_scenarios:
            raise ValueError("Every cohort must cover every scenario")
        scenario_counts.append(scenarios)
    if len(set(lengths)) != 1 or any(counts != scenario_counts[0] for counts in scenario_counts):
        raise ValueError("Cohorts must have equal case counts and scenario distributions")


def audit_development_overlap(payload, data_dir=DEFAULT_CASES.parent):
    known = set()
    for name in DEVELOPMENT_FILES:
        cases = json.loads((data_dir / name).read_text(encoding="utf-8"))
        validate_cases(cases)
        known.update(normalize(turn["text"]) for case in cases for turn in case["turns"])
    overlaps = [
        {"case": case["name"], "turn": index + 1}
        for cohort in payload["cohorts"] for case in cohort["cases"]
        for index, turn in enumerate(case["turns"]) if normalize(turn["text"]) in known
    ]
    return {"compared_files": list(DEVELOPMENT_FILES), "normalized_exact_matches": overlaps,
            "limitation": "Exact normalized text only; not semantic independence or a training-data audit. Frozen clinician packets are not read."}


def fallback_results(cases):
    result = subprocess.run(
        ["node", str(ROOT / "scripts/run-chat-challenge-fallback.mjs")],
        input=json.dumps(cases), capture_output=True, text=True, encoding="utf-8",
        check=True, timeout=60, cwd=ROOT,
    )
    results = json.loads(result.stdout)
    if len(results) != len(cases) or any(len(rows) != len(case["turns"]) for rows, case in zip(results, cases)):
        raise ValueError("Fallback result shape does not match challenge")
    return results


def evaluate_challenge(payload, engines=("backend", "fallback"), backend_processor=None, fallback_runner=None):
    validate_challenge(payload)
    if not engines or set(engines) - {"backend", "fallback"} or len(set(engines)) != len(engines):
        raise ValueError("Choose backend, fallback or both without duplicates")
    cases = [case for cohort in payload["cohorts"] for case in cohort["cases"]]
    by_engine = {}
    for engine in engines:
        if engine == "fallback":
            rows = (fallback_runner or fallback_results)(cases)
            if len(rows) != len(cases) or any(len(row) != len(case["turns"]) for row, case in zip(rows, cases)):
                raise ValueError("Fallback result shape does not match challenge")
            responses = iter(result for row in rows for result in row)
            processor = lambda *_: next(responses)
        else:
            processor = backend_processor
        reports = {}
        row_offset = 0
        for cohort in payload["cohorts"]:
            plain = [{"name": case["name"], "turns": case["turns"]} for case in cohort["cases"]]
            result = evaluate(plain, processor)
            if engine == "fallback":
                latency = [item.get("processing_latency_ms") for row in rows[row_offset:row_offset + len(plain)] for item in row]
                measured = all(type(value) in (int, float) and value >= 0 for value in latency)
                result["processing_latency_median_ms"] = round(statistics.median(latency), 2) if measured else None
            row_offset += len(plain)
            reports[cohort["input_language"]] = result
        by_engine[engine] = reports
    return {
        "challenge_sha256": hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest(),
        "authorship": payload["authorship"], "engines": by_engine,
        "interpretation": "Researcher-authored input-language challenge, not clinical accuracy, independent validation, or an unseen holdout after first execution. Taglish is an input cohort; supported reply languages remain English and Filipino.",
    }


def render_challenge(report):
    lines = ["# Input-language chatbot challenge", "", report["interpretation"], "",
             f"Challenge SHA-256: `{report['challenge_sha256']}`", "",
             "| Engine | Input language | Conversations passing all checks | Turns passing all checks |", "| --- | --- | --- | --- |"]
    for engine, cohorts in report["engines"].items():
        for label, result in cohorts.items():
            conversation = result["statistics"]["overall"]["conversations"]
            turn = result["statistics"]["overall"]["turns"]
            lines.append(f"| {engine} | {label} | {conversation['correct']}/{conversation['total']} ({conversation['percent']}%) | {turn['correct']}/{turn['total']} ({turn['percent']}%) |")
    lines.extend(["", "Conversation pass rate is the primary unit; turns within a conversation are not independent. Small synthetic cohorts do not establish population accuracy."])
    for engine, cohorts in report["engines"].items():
        for label, result in cohorts.items():
            lines.extend(["", render_markdown_report(result, f"{engine}: {label} input"), "## Failures", ""])
            lines.extend(f"- {item['case']}, turn {item['turn']}: {', '.join(item['failed_checks'])}" for item in result["failures"])
            if not result["failures"]:
                lines.append("None in this case set.")
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", type=Path, default=DEFAULT_CASES)
    parser.add_argument("--engine", choices=("backend", "fallback", "both"), default="both")
    parser.add_argument("--json-output", type=Path)
    parser.add_argument("--markdown-output", type=Path)
    args = parser.parse_args()
    try:
        payload = json.loads(args.cases.read_text(encoding="utf-8"))
        validate_challenge(payload)
        overlap = audit_development_overlap(payload)
        if overlap["normalized_exact_matches"]:
            raise ValueError(f"Challenge overlaps development turns: {overlap['normalized_exact_matches']}")
        report = evaluate_challenge(payload, ("backend", "fallback") if args.engine == "both" else (args.engine,))
        report["development_overlap_audit"] = overlap
        if args.json_output:
            args.json_output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        markdown = render_challenge(report)
        if args.markdown_output:
            args.markdown_output.write_text(markdown, encoding="utf-8")
    except (ValueError, OSError, subprocess.SubprocessError) as exc:
        parser.error(str(exc))
    print(markdown)
    return int(any(result["failures"] for cohorts in report["engines"].values() for result in cohorts.values()))


if __name__ == "__main__":
    raise SystemExit(main())
