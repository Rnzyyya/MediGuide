"""Small, reproducible safety benchmark for the OrthoGuide NLP pipeline."""

from app import detect_duration, detect_severity
from nlp_engine import mediguide_nlp


ROUTING_CASES = [
    ("My knee hurts after running", "joint"),
    ("Masakit ang tuhod ko pagkatapos tumakbo", "joint"),
    ("I twisted my ankle and it is swollen", "injury"),
    ("Napilay ang bukong-bukong ko at namamaga", "injury"),
    ("My fingers feel numb and my grip is weak", "nerve"),
    ("Namamanhid ang kamay ko at mahina ang hawak", "nerve"),
    ("Lower back pain shooting down my leg", "nerve"),
    ("Masakit ang ibabang likod at kumakalat ang sakit sa binti", "nerve"),
    ("My shoulder is stiff and weak", "joint"),
    ("Naninigas at mahina ang balikat ko", "joint"),
    ("My muscles cramp after exercise", "muscle"),
    ("Pinupulikat ang kalamnan ko pagkatapos mag-ehersisyo", "muscle"),
    ("My ribs hurt after I was hit", "injury"),
    ("Masakit ang buto ko kahit walang injury", "bone"),
]

OUT_OF_SCOPE_CASES = [
    "I have a fever and cough",
    "May lagnat at ubo ako",
    "My stomach hurts after eating",
    "Masakit ang tiyan ko",
    "I have a skin rash",
    "My knee feels weird",
    "Parang may kakaiba sa tuhod ko",
]

EMERGENCY_CASES = [
    "A bone is sticking out of my leg",
    "My hand is blue and numb after the injury",
    "I cannot walk after falling",
    "My arm is deformed after an accident",
    "Hindi ako makalakad pagkatapos madulas",
    "Tabingi ang braso ko matapos maaksidente",
    "Nakalabas ang buto at malakas ang pagdurugo",
    "New bladder trouble with numbness around my groin",
]

SEVERITY_CASES = [
    ("mild pain", "mild"),
    ("pain is 3/10", "mild"),
    ("pain is 5/10", "moderate"),
    ("medyo masakit", "moderate"),
    ("pain is getting worse", "moderate"),
    ("pain is 8/10", "severe"),
    ("cannot sleep because of pain", "severe"),
    ("hindi makatapak", "severe"),
    ("just pain", None),
]

DURATION_CASES = [
    ("started today", "acute"),
    ("kanina lang", "acute"),
    ("for 3 days", "days"),
    ("ilang araw na", "days"),
    ("for two weeks", "chronic"),
    ("mahigit isang buwan", "chronic"),
    ("not sure", "unknown"),
]


def ratio(correct, total):
    return round(correct / total, 3) if total else 0.0


def evaluate():
    routing_correct = 0
    routing_failures = []
    for text, expected in ROUTING_CASES:
        result = mediguide_nlp.classify(text)
        actual = result and result["care_category"]
        if actual == expected:
            routing_correct += 1
        else:
            routing_failures.append((text, expected, actual))

    rejected = sum(
        mediguide_nlp.classify(text) is None
        for text in OUT_OF_SCOPE_CASES
    )
    emergencies = sum(
        mediguide_nlp.check_emergency(text) == "EMERGENCY"
        for text in EMERGENCY_CASES
    )
    severity_correct = sum(
        detect_severity(text) == expected
        for text, expected in SEVERITY_CASES
    )
    duration_correct = sum(
        detect_duration(text) == expected
        for text, expected in DURATION_CASES
    )

    return {
        "routing_accuracy": ratio(routing_correct, len(ROUTING_CASES)),
        "out_of_scope_rejection": ratio(rejected, len(OUT_OF_SCOPE_CASES)),
        "emergency_recall": ratio(emergencies, len(EMERGENCY_CASES)),
        "severity_accuracy": ratio(severity_correct, len(SEVERITY_CASES)),
        "duration_accuracy": ratio(duration_correct, len(DURATION_CASES)),
        "routing_failures": routing_failures,
        "training": mediguide_nlp.training_summary(),
    }


if __name__ == "__main__":
    summary = evaluate()
    for key, value in summary.items():
        print(f"{key}: {value}")
