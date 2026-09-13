"""Statistical summaries and thesis-readable reports for chatbot evaluations."""

import math


Z_95 = 1.959963984540054


def score_summary(correct, total):
    if total <= 0:
        return {
            "correct": correct,
            "total": total,
            "rate": None,
            "percent": None,
            "ci95_percent": [None, None],
        }
    proportion = correct / total
    denominator = 1 + (Z_95 ** 2 / total)
    center = (proportion + Z_95 ** 2 / (2 * total)) / denominator
    margin = (
        Z_95
        * math.sqrt((proportion * (1 - proportion) / total) + (Z_95 ** 2 / (4 * total ** 2)))
        / denominator
    )
    return {
        "correct": correct,
        "total": total,
        "rate": round(proportion, 4),
        "percent": round(proportion * 100, 2),
        "ci95_percent": [round(max(0, center - margin) * 100, 2), round(min(1, center + margin) * 100, 2)],
    }


def emergency_classification_summary(confusion):
    true_positive = confusion["true_positive"]
    true_negative = confusion["true_negative"]
    false_positive = confusion["false_positive"]
    false_negative = confusion["false_negative"]
    precision = score_summary(true_positive, true_positive + false_positive)
    sensitivity = score_summary(true_positive, true_positive + false_negative)
    specificity = score_summary(true_negative, true_negative + false_positive)
    negative_predictive_value = score_summary(true_negative, true_negative + false_negative)
    accuracy = score_summary(
        true_positive + true_negative,
        true_positive + true_negative + false_positive + false_negative,
    )
    precision_rate = precision["rate"]
    sensitivity_rate = sensitivity["rate"]
    f1 = (
        round(2 * precision_rate * sensitivity_rate / (precision_rate + sensitivity_rate), 4)
        if precision_rate is not None and sensitivity_rate is not None and precision_rate + sensitivity_rate
        else None
    )
    return {
        "confusion_matrix": confusion,
        "accuracy": accuracy,
        "sensitivity_recall": sensitivity,
        "specificity": specificity,
        "precision": precision,
        "negative_predictive_value": negative_predictive_value,
        "f1": f1,
        "f1_percent": round(f1 * 100, 2) if f1 is not None else None,
    }


def _score_text(summary):
    if not summary or summary["percent"] is None:
        return "Not estimable"
    low, high = summary["ci95_percent"]
    return f"{summary['percent']:.2f}% ({summary['correct']}/{summary['total']}; 95% CI {low:.2f}-{high:.2f}%)"


def _table_rows(items):
    return "\n".join(
        f"| {str(name).replace('|', '/')} | {_score_text(summary)} |"
        for name, summary in sorted(items.items())
    ) or "| None | Not estimable |"


def render_markdown_report(report, title="Chatbot regression evaluation"):
    statistics = report["statistics"]
    emergency = statistics["emergency_classification"]
    confusion = emergency["confusion_matrix"]
    lines = [
        f"# {title}",
        "",
        "## Scope",
        "",
        report["interpretation"],
        "",
        "This report measures expected conversational behavior. It does not measure diagnostic accuracy or establish clinical safety.",
        "",
        "## Overall results",
        "",
        "| Unit | Pass rate |",
        "| --- | --- |",
        f"| Conversations | {_score_text(statistics['overall']['conversations'])} |",
        f"| Turns | {_score_text(statistics['overall']['turns'])} |",
        f"| Median processing latency | {report['processing_latency_median_ms']} ms |",
        "",
        "## Language breakdown",
        "",
        "Only turns with an explicit expected language are included.",
        "",
        "| Language | Turn pass rate |",
        "| --- | --- |",
        _table_rows(statistics["by_language"]),
        "",
        "## Category breakdown",
        "",
        "Only turns with an explicit expected category are included.",
        "",
        "| Expected category | Turn pass rate |",
        "| --- | --- |",
        _table_rows(statistics["by_category"]),
        "",
        "## Check-level results",
        "",
        "| Expected field | Pass rate |",
        "| --- | --- |",
        _table_rows(statistics["by_check"]),
        "",
        "## Emergency classification",
        "",
        "Only turns with an explicit emergency expectation are included.",
        "",
        f"- True positive: {confusion['true_positive']}",
        f"- True negative: {confusion['true_negative']}",
        f"- False positive: {confusion['false_positive']}",
        f"- False negative: {confusion['false_negative']}",
        f"- Accuracy: {_score_text(emergency['accuracy'])}",
        f"- Sensitivity/recall: {_score_text(emergency['sensitivity_recall'])}",
        f"- Specificity: {_score_text(emergency['specificity'])}",
        f"- Precision: {_score_text(emergency['precision'])}",
        f"- Negative predictive value: {_score_text(emergency['negative_predictive_value'])}",
        f"- F1: {emergency['f1_percent']:.2f}%" if emergency["f1_percent"] is not None else "- F1: Not estimable",
        "",
        "## Reproducibility",
        "",
        f"- Case-set SHA-256: `{report['case_set_sha256']}`",
    ]
    if report.get("source_csv_sha256"):
        lines.append(f"- Source CSV SHA-256: `{report['source_csv_sha256']}`")
    lines.extend([
        "",
        "Wilson score intervals are reported for binomial proportions. F1 does not use a Wilson interval because it is a composite metric.",
        "",
    ])
    return "\n".join(lines)
