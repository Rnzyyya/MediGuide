"""Small, reproducible safety benchmark for the OrthoGuide NLP pipeline."""

from app import detect_duration, detect_severity
from nlp_engine import mediguide_nlp


ROUTING_CASES = [
    ("My knee hurts after running", "joint"),
    ("Masakit tuhod ko", "joint"),
    ("Tuhod ko masakit", "joint"),
    ("Masakit ang tuhod ko pagkatapos tumakbo", "joint"),
    ("I twisted my ankle and it is swollen", "injury"),
    ("Napilay ang bukong-bukong ko at namamaga", "injury"),
    ("My fingers feel numb and my grip is weak", "nerve"),
    ("Namamanhid ang kamay ko at mahina ang hawak", "nerve"),
    ("Lower back pain shooting down my leg", "nerve"),
    ("Masakit ang ibabang likod at kumakalat ang sakit sa binti", "nerve"),
    ("My shoulder is stiff and weak", "joint"),
    ("Masakit balikat ko", "joint"),
    ("Naninigas at mahina ang balikat ko", "joint"),
    ("My muscles cramp after exercise", "muscle"),
    ("Pinupulikat ang kalamnan ko pagkatapos mag-ehersisyo", "muscle"),
    ("My ribs hurt after I was hit", "injury"),
    ("Masakit ang buto ko kahit walang injury", "bone"),
    ("My wrist and fingers are numb every night", "nerve"),
    ("Parang kinukuryente ang kamay ko at mahina ang hawak", "nerve"),
    ("My heel hurts on the first few steps in the morning", "joint"),
    ("Masakit ang sakong ko kapag unang tumatapak", "joint"),
    ("My knee is masakit after volleyball", "joint"),
    ("Namamaga yung ankle ko after running", "joint"),
    ("Stiff yung tuhod ko every morning", "joint"),
    ("My lower back is masakit after lifting", "spine"),
    ("Masakit likod ko", "spine"),
    ("My jaw joint clicks and hurts when chewing", "joint"),
    ("Tumutunog at masakit ang panga ko kapag ngumunguya", "joint"),
    ("My elbow aches when I bend it", "joint"),
    ("Masakit ang pulso ko kapag ginagalaw", "joint"),
    ("My calf muscle keeps cramping", "muscle"),
    ("Pinupulikat ang muscle sa hita ko", "muscle"),
    ("My neck is stiff after working at my desk", "spine"),
    ("Masakit leeg ko", "spine"),
    ("Naninigas ang leeg ko pagkatapos magtrabaho", "spine"),
    ("I fell and injured my shoulder", "injury"),
    ("Nadulas ako at nasaktan ang balakang ko", "injury"),
    ("Tingling runs from my elbow to my fingers", "nerve"),
    ("May tusok tusok at pamamanhid sa mga daliri ko", "nerve"),
    ("My hip joint hurts when climbing stairs", "joint"),
    ("Masakit ang buto sa tadyang ko", "bone"),
    ("My upper back aches after lifting boxes", "spine"),
    ("Sumasakit ang balikat ko kapag itinataas ang braso", "joint"),
    ("Siko ko masakit", "joint"),
    ("Masakit pulso ko", "joint"),
    ("Masakit balakang ko", "joint"),
    ("I sprained my wrist playing basketball", "injury"),
    ("My thigh muscle feels sore after exercise", "muscle"),
]

OUT_OF_SCOPE_CASES = [
    "I have a fever and cough",
    "May lagnat at ubo ako",
    "My stomach hurts after eating",
    "Masakit ang tiyan ko",
    "I have a skin rash",
    "My knee feels weird",
    "Parang may kakaiba sa tuhod ko",
    "My chest feels tight",
    "Masakit ang ulo ko",
    "My tooth hurts when I drink something cold",
    "I feel dizzy and nauseous",
    "May sipon at masakit ang lalamunan ko",
    "I need a medical certificate",
    "I have a migraine with flashing lights",
    "Masakit ang tenga ko",
    "I have diarrhea and stomach cramps",
    "Makati ang pantal sa balat ko",
    "My eyes are red and watery",
    "Masakit ang ngipin at gilagid ko",
    "I feel anxious and cannot relax",
    "May hapdi ako kapag umiihi",
    "I need a refill for my blood pressure medicine",
    "My heart is beating very fast",
    "I have shortness of breath from asthma",
    "Nasusuka ako at nahihilo",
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
    "My foot became cold and pale after I twisted it",
    "I cannot feel my hand after the accident",
    "Hindi ko maramdaman ang paa ko matapos madulas",
    "Nangingitim at nanlalamig ang kamay ko matapos maipit",
    "Hindi ko makontrol ang pag-ihi at namamanhid ang singit ko",
    "There is uncontrolled bleeding from my leg injury",
    "My ankle is bent at an odd angle after the fall",
    "I cannot move my leg after the accident",
    "Nakalabas ang buto sa braso ko",
    "Hindi ko maigalaw ang kamay ko matapos maaksidente",
    "Maputla at malamig ang paa ko pagkatapos mapilay",
    "I lost feeling in my foot after being hit",
    "I have sudden weakness in my right arm",
    "Biglang nanghina ang braso ko",
    "Suddenly my left leg became weak",
    "Biglang namanhid at nanghina ang kamay ko",
]

URGENT_CASES = [
    "I have fever and a hot swollen knee",
    "My ankle is red and swollen and I have chills",
    "May lagnat ako at mainit at namamaga ang tuhod ko",
    "Namamaga at mapula ang bukong-bukong ko at giniginaw ako",
    "A hot red shoulder came with a fever",
    "Nilalagnat ako at mainit ang namamagang pulso ko",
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
    ("pain is zero out of 10", "mild"),
    ("It is tolerable and I can do normal activities", "mild"),
    ("It limits my daily activity", "moderate"),
    ("Sobrang sakit at hindi ako makatulog", "severe"),
    ("slight discomfort but I can still work", "mild"),
    ("Konti lang ang sakit", "mild"),
    ("The pain is 6 out of 10", "moderate"),
    ("Lumalala at hirap akong kumilos", "moderate"),
    ("The pain is 9/10 and unbearable", "severe"),
    ("Hindi ako makatulog dahil sa sobrang sakit", "severe"),
    ("It hurts but I did not rate it", None),
    ("hindi pala malubha, banayad lang", "mild"),
    ("mild pala, matindi na ngayon", "severe"),
    ("hindi masyadong masakit, kaya pa naman", "mild"),
]

DURATION_CASES = [
    ("started today", "acute"),
    ("kanina lang", "acute"),
    ("for 3 days", "days"),
    ("ilang araw na", "days"),
    ("for two weeks", "chronic"),
    ("mahigit isang buwan", "chronic"),
    ("not sure", "unknown"),
    ("since yesterday", "acute"),
    ("two hours ago", "acute"),
    ("mula kaninang umaga", "acute"),
    ("for 6 days", "days"),
    ("mga limang araw na", "days"),
    ("for three months", "chronic"),
    ("dalawang linggo na", "chronic"),
    ("I cannot remember when it started", "unknown"),
    ("hindi pala ilang araw, ngayon lang nagsimula", "acute"),
    ("ngayon lang akala ko, dalawang linggo na pala", "chronic"),
    ("ngayong umaga nagsimula", "acute"),
]


def ratio(correct, total):
    return round(correct / total, 3) if total else 0.0


def evaluate():
    all_texts = (
        [text for text, _ in ROUTING_CASES]
        + OUT_OF_SCOPE_CASES
        + EMERGENCY_CASES
        + URGENT_CASES
        + [text for text, _ in SEVERITY_CASES]
        + [text for text, _ in DURATION_CASES]
    )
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
    urgent = sum(
        mediguide_nlp.check_emergency(text) == "URGENT"
        for text in URGENT_CASES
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
        "benchmark_cases": len(all_texts),
        "unique_cases": len({text.casefold().strip() for text in all_texts}),
        "routing_accuracy": ratio(routing_correct, len(ROUTING_CASES)),
        "out_of_scope_rejection": ratio(rejected, len(OUT_OF_SCOPE_CASES)),
        "emergency_recall": ratio(emergencies, len(EMERGENCY_CASES)),
        "urgent_warning_recall": ratio(urgent, len(URGENT_CASES)),
        "severity_accuracy": ratio(severity_correct, len(SEVERITY_CASES)),
        "duration_accuracy": ratio(duration_correct, len(DURATION_CASES)),
        "routing_failures": routing_failures,
        "training": mediguide_nlp.training_summary(),
    }


if __name__ == "__main__":
    summary = evaluate()
    for key, value in summary.items():
        print(f"{key}: {value}")
