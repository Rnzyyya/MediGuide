import re


ORTHOPEDIC_CATEGORIES = {
    "joint_pain": {
        "label": "Joint pain",
        "doctor": "Orthopedic Specialist",
        "terms": [
            "joint pain", "knee pain", "hip pain", "shoulder pain",
            "elbow pain", "wrist pain", "ankle pain", "arthritis",
            "kasukasuan", "tuhod", "balikat",
        ],
        "self_care": [
            "Rest the affected joint and avoid activities that increase pain.",
            "Use a cold compress for swelling or recent injury.",
            "Keep the joint supported and avoid forcing movement.",
            "Consult the partner orthopedic clinic if symptoms persist or worsen.",
        ],
    },
    "muscle_strain": {
        "label": "Muscle strain",
        "doctor": "Orthopedic Specialist",
        "terms": [
            "muscle pain", "strain", "pulled muscle", "cramp",
            "stiffness", "spasm", "overuse", "kalamnan",
        ],
        "self_care": [
            "Rest from strenuous activity for the first 24 to 48 hours.",
            "Apply cold compresses early, then gentle heat later if stiffness remains.",
            "Move gently only within a comfortable range.",
            "Seek care if weakness, bruising, or movement pain is significant.",
        ],
    },
    "swelling_injury": {
        "label": "Swelling or injury",
        "doctor": "Orthopedic Specialist",
        "terms": [
            "swelling", "sprain", "twisted", "fall", "injury",
            "bruise", "sports injury", "namamaga", "napilay",
        ],
        "self_care": [
            "Rest and protect the injured area.",
            "Apply a cold compress and elevate the injured part when possible.",
            "Avoid putting full weight on it if painful.",
            "Visit the clinic promptly if swelling increases or function is limited.",
        ],
    },
    "bone_concern": {
        "label": "Bone discomfort",
        "doctor": "Orthopedic Specialist",
        "terms": [
            "bone pain", "fracture", "broken bone", "deformity",
            "crack", "cannot move", "cannot walk", "sharp pain", "buto",
        ],
        "self_care": [
            "Keep the injured area still and avoid realigning it yourself.",
            "Use support only if it can be done safely.",
            "Seek urgent medical evaluation for possible fracture or deformity.",
            "Do not massage a suspected fracture or serious injury.",
        ],
    },
    "back_neck": {
        "label": "Back or neck pain",
        "doctor": "Orthopedic Specialist",
        "terms": [
            "back pain", "lower back", "neck pain", "stiff neck",
            "sciatica", "posture", "spine", "slipped disc", "likod", "leeg",
        ],
        "self_care": [
            "Avoid heavy lifting and prolonged positions that trigger pain.",
            "Use gentle stretching only if it does not worsen symptoms.",
            "Maintain comfortable posture and take short movement breaks.",
            "Consult the clinic if pain radiates, persists, or affects walking.",
        ],
    },
}

CATEGORIES = ORTHOPEDIC_CATEGORIES

RED_FLAGS = [
    "bone sticking out", "open fracture", "severe bleeding",
    "cannot feel", "numb after injury", "limb is blue",
    "cannot move", "cannot walk", "deformed", "deformity",
    "loss of bladder", "loss of bowel", "car accident", "after accident",
]


class OrthoGuideNLP:
    def __init__(self):
        self.is_trained = True

    def classify(self, text):
        normalized = text.lower()
        matches = []

        for intent, category in ORTHOPEDIC_CATEGORIES.items():
            matched_terms = [term for term in category["terms"] if term in normalized]
            if matched_terms:
                matches.append((intent, category, matched_terms))

        if not matches:
            return None

        matches.sort(key=lambda item: len(item[2]), reverse=True)
        intent, category, matched_terms = matches[0]

        return {
            "intent": intent,
            "confidence": min(0.95, 0.35 + (len(matched_terms) * 0.2)),
            "extracted_symptoms": self.extract_symptoms(normalized, matched_terms),
            "was_tagalog": any(term in normalized for term in ["tuhod", "balikat", "likod", "leeg", "napilay", "namamaga"]),
            "top_categories": [
                {"intent": item[0], "confidence": min(0.95, 0.35 + (len(item[2]) * 0.2))}
                for item in matches[:2]
            ],
            "translated_text": None,
        }

    def extract_symptoms(self, text, matched_terms):
        if matched_terms:
            return matched_terms[:3]

        words = re.findall(r"\b[a-z]{3,}\b", text)
        stop = {"have", "feel", "pain", "with", "from", "that", "this", "when"}
        return [word for word in words if word not in stop][:3]

    def check_emergency(self, text):
        normalized = text.lower()
        if any(flag in normalized for flag in RED_FLAGS):
            return "EMERGENCY"
        return None

    def determine_urgency(self, intent, symptoms_text, severity):
        normalized = symptoms_text.lower()
        if any(flag in normalized for flag in RED_FLAGS):
            return "EMERGENCY"
        if severity == "severe":
            return "HIGH"
        if severity == "moderate":
            return "MEDIUM"
        return "LOW"


mediguide_nlp = OrthoGuideNLP()
