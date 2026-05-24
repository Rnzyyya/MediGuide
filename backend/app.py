import html
import logging
import os
import re

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

from nlp_engine import CATEGORIES, mediguide_nlp


load_dotenv()

app = Flask(__name__)

CORS(app, resources={
    r"/api/*": {
        "origins": [
            "http://localhost:5173",
            "http://localhost:3000",
            "http://127.0.0.1:5173",
            "https://*.vercel.app",
            "https://mediaguide.vercel.app",
            os.getenv("FRONTEND_URL", ""),
        ]
    }
})

logging.basicConfig(level=logging.INFO)

GREETING_WORDS = [
    "hello",
    "hi",
    "hey",
    "good morning",
    "good afternoon",
    "good evening",
    "kumusta",
    "kamusta",
    "musta",
    "magandang umaga",
    "magandang hapon",
    "magandang gabi",
]

GOODBYE_WORDS = [
    "bye",
    "goodbye",
    "see you",
    "thanks",
    "thank you",
    "salamat",
    "paalam",
]

RESET_WORDS = [
    "start over",
    "reset",
    "new conversation",
    "restart",
    "clear",
    "ulit",
    "simula ulit",
    "bagong usapan",
]

NAVIGATION_PHRASES = [
    "go to map",
    "open map",
    "show map",
    "map page",
    "clinic info",
    "partner clinic",
    "doctor schedule",
    "doctor availability",
    "directions",
    "navigate",
    "open clinic",
    "show clinic",
    "klinika",
    "iskedyul",
    "doktor",
    "direksyon",
    "lokasyon",
]


def language_for(message, state=None):
    if state and state.get("language") in {"english", "filipino"}:
        return state["language"]
    return mediguide_nlp.detect_language(message)


def pick(language, english, filipino):
    return filipino if language == "filipino" else english


def contains_any(text, phrases):
    lower = text.lower().strip()
    return any(phrase in lower for phrase in phrases)


def is_reset(text):
    return contains_any(text, RESET_WORDS)


def is_greeting(text):
    return contains_any(text, GREETING_WORDS)


def is_goodbye(text):
    return contains_any(text, GOODBYE_WORDS)


def is_navigation(text):
    return contains_any(text, NAVIGATION_PHRASES)


def detect_severity(text):
    lower = text.lower()
    severe = [
        "severe",
        "extreme",
        "unbearable",
        "worst",
        "very bad",
        "intense",
        "terrible",
        "awful",
        "excruciating",
        "malubha",
        "matindi",
        "sobrang sakit",
        "grabe",
        "sobra",
    ]
    moderate = [
        "moderate",
        "medium",
        "somewhat",
        "quite",
        "fairly",
        "katamtaman",
        "medyo",
        "hindi gaanong",
    ]
    mild = ["mild", "banayad", "kaunti", "konti", "tolerable"]

    if any(word in lower for word in severe):
        return "severe"
    if any(word in lower for word in moderate):
        return "moderate"
    if any(word in lower for word in mild):
        return "mild"
    return "mild"


def detect_duration(text):
    lower = text.lower()
    if re.search(r"(week|month|year|chronic|long time|matagal|linggo|buwan|taon)", lower):
        return "chronic"
    if re.search(r"(few days|couple days|2.*day|3.*day|ilang araw|mga araw|araw)", lower):
        return "days"
    if re.search(r"(today|just now|hour|kanina|ngayon|kahapon|oras)", lower):
        return "acute"
    return "unknown"


def severity_label(severity, language):
    labels = {
        "english": {
            "mild": "Mild",
            "moderate": "Moderate",
            "severe": "Severe",
        },
        "filipino": {
            "mild": "Banayad",
            "moderate": "Katamtaman",
            "severe": "Malubha",
        },
    }
    return labels[language].get(severity, severity.capitalize())


def duration_label(duration, language):
    labels = {
        "english": {
            "acute": "Today or recent",
            "days": "A few days",
            "chronic": "More than a week or recurring",
            "unknown": "Not specified",
        },
        "filipino": {
            "acute": "Ngayon o kamakailan",
            "days": "Ilang araw",
            "chronic": "Mahigit isang linggo o paulit-ulit",
            "unknown": "Hindi nabanggit",
        },
    }
    return labels[language].get(duration, duration.capitalize())


def severity_chips(language):
    return pick(
        language,
        ["Mild", "Moderate", "Severe"],
        ["Banayad", "Katamtaman", "Malubha"],
    )


def duration_chips(language):
    return pick(
        language,
        ["Just today", "A few days", "More than a week"],
        ["Ngayon lang", "Ilang araw", "Mahigit isang linggo"],
    )


def starter_chips(language):
    return pick(
        language,
        ["Knee pain", "Back pain", "Twisted ankle", "Shoulder pain"],
        ["Masakit ang tuhod", "Masakit ang likod", "Napilay", "Masakit ang balikat"],
    )


def next_step_chips(language):
    return pick(
        language,
        ["Describe new symptoms", "Clinic info", "Start over"],
        ["Bagong sintomas", "Impormasyon ng klinika", "Ulit"],
    )


def list_items(items):
    return "".join(f"<li>{html.escape(item)}</li>" for item in items)


def build_guidance_response(state):
    language = state.get("language", "english")
    intent = state.get("intent", "")
    severity = state.get("severity", "mild")
    duration = state.get("duration", "unknown")
    symptoms = state.get("symptoms", [])

    category = CATEGORIES.get(intent, {})
    label = category.get("label", "Orthopedic concern")
    doctor = category.get("doctor", "Orthopedic Specialist")
    self_care = category.get(
        "self_care_fil" if language == "filipino" else "self_care",
        [],
    )

    urgency = mediguide_nlp.determine_urgency(intent, " ".join(symptoms), severity)

    if language == "filipino":
        urgency_text = {
            "EMERGENCY": (
                "<strong>Agad na magpatingin:</strong> May babalang palatandaan sa "
                "iyong sintomas. Pumunta sa emergency room o tumawag sa emergency services."
            ),
            "HIGH": (
                "<strong>Mataas na prayoridad:</strong> Magpatingin sa doktor sa lalong madaling panahon, "
                "lalo na kung hirap gumalaw o maglakad."
            ),
            "MEDIUM": (
                "<strong>Katamtamang prayoridad:</strong> Mainam na magpa-schedule ng clinic visit "
                "sa mga susunod na araw."
            ),
            "LOW": (
                "<strong>Banayad na prayoridad:</strong> Obserbahan ang sintomas. "
                "Kung nagpapatuloy o lumalala, kumonsulta sa doktor."
            ),
        }[urgency]
        symptoms_text = ", ".join(symptoms) if symptoms else "Hindi nabanggit"
        return f"""
<p>{urgency_text}</p>
<p><strong>Orthopedic concern:</strong> {html.escape(label)}</p>
<p><strong>Mga sintomas:</strong> {html.escape(symptoms_text)}</p>
<p><strong>Antas:</strong> {severity_label(severity, language)} | <strong>Tagal:</strong> {duration_label(duration, language)}</p>
<p><strong>Inirerekomendang doktor:</strong> {html.escape(doctor)}</p>
<p><strong>Pangkalahatang payo:</strong></p>
<ul>{list_items(self_care[:4])}</ul>
<p><strong>Susunod na hakbang:</strong> Tingnan ang partner clinic page para sa schedule, serbisyo, lokasyon, at GPS directions.</p>
<p><em>Hindi ito diagnosis at hindi kapalit ng konsultasyon sa lisensyadong healthcare professional.</em></p>
""".strip()

    urgency_text = {
        "EMERGENCY": (
            "<strong>Urgent:</strong> Your symptoms include warning signs. "
            "Please go to an emergency room or call emergency services."
        ),
        "HIGH": (
            "<strong>High priority:</strong> Please see a doctor as soon as possible, "
            "especially if movement or walking is limited."
        ),
        "MEDIUM": (
            "<strong>Moderate priority:</strong> Schedule an orthopedic clinic visit "
            "within the next few days."
        ),
        "LOW": (
            "<strong>Low priority:</strong> Monitor your symptoms. If they persist "
            "or worsen, consult a doctor."
        ),
    }[urgency]
    symptoms_text = ", ".join(symptoms) if symptoms else "Not specified"

    return f"""
<p>{urgency_text}</p>
<p><strong>Orthopedic concern:</strong> {html.escape(label)}</p>
<p><strong>Your symptoms:</strong> {html.escape(symptoms_text)}</p>
<p><strong>Severity:</strong> {severity_label(severity, language)} | <strong>Duration:</strong> {duration_label(duration, language)}</p>
<p><strong>Recommended doctor:</strong> {html.escape(doctor)}</p>
<p><strong>General self-care guidance:</strong></p>
<ul>{list_items(self_care[:4])}</ul>
<p><strong>Next step:</strong> Check the partner clinic page for availability, services, location, and GPS directions.</p>
<p><em>This is not a medical diagnosis and is not a substitute for consultation with a licensed healthcare professional.</em></p>
""".strip()


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "message": "OrthoGuide API running",
        "nlp_trained": mediguide_nlp.is_trained,
        "training": mediguide_nlp.training_summary(),
    })


def process_message(message, state):
    if state is None:
        state = {"stage": "ASK_SYMPTOMS"}

    stage = state.get("stage", "ASK_SYMPTOMS")
    language = language_for(message, state)

    if is_reset(message):
        return {
            "reply": pick(
                language,
                "Conversation restarted. Tell me what joint, muscle, bone, back, neck, or injury symptom you are experiencing.",
                "Na-restart ang usapan. Sabihin mo kung anong sintomas sa kasukasuan, kalamnan, buto, likod, leeg, o injury ang nararamdaman mo.",
            ),
            "state": {"stage": "ASK_SYMPTOMS", "language": language},
            "chips": starter_chips(language),
        }

    if is_greeting(message) and stage == "ASK_SYMPTOMS":
        return {
            "reply": pick(
                language,
                (
                    "Hello! I'm OrthoGuide, your orthopedic health assistant. "
                    "I can help with joint pain, muscle strain, swelling, injuries, bone discomfort, and back or neck pain.\n\n"
                    "Tell me what orthopedic symptom you are experiencing today."
                ),
                (
                    "Kumusta! Ako si OrthoGuide, ang iyong orthopedic health assistant. "
                    "Makakatulong ako sa joint pain, muscle strain, pamamaga, injury, pananakit ng buto, at sakit sa likod o leeg.\n\n"
                    "Anong orthopedic symptom ang nararamdaman mo ngayon?"
                ),
            ),
            "state": {"stage": "ASK_SYMPTOMS", "language": language},
            "chips": starter_chips(language),
        }

    if is_goodbye(message):
        return {
            "reply": pick(
                language,
                "Take care. If your symptoms worsen or movement becomes difficult, please see a doctor.",
                "Ingat. Kung lumala ang sintomas o nahihirapan kang gumalaw, magpatingin sa doktor.",
            ),
            "state": {"stage": "ASK_SYMPTOMS", "language": language},
            "chips": [],
        }

    if is_navigation(message):
        return {
            "reply": pick(
                language,
                "Opening the partner orthopedic clinic page with schedule, services, location, and directions.",
                "Bubuksan ko ang partner orthopedic clinic page na may schedule, serbisyo, lokasyon, at direksyon.",
            ),
            "state": {**state, "language": language},
            "chips": [],
            "navigate_to": "/map",
        }

    if stage == "ASK_SYMPTOMS":
        emergency = mediguide_nlp.check_emergency(message)
        if emergency == "MENTAL_HEALTH_CRISIS":
            return {
                "reply": pick(
                    language,
                    (
                        "I hear you. Please reach out for immediate help: National Crisis Hotline 1553, "
                        "HOPELINE (02) 804-4673, 0917-558-4673, or 0918-873-4673."
                    ),
                    (
                        "Naririnig kita. Humingi agad ng tulong: National Crisis Hotline 1553, "
                        "HOPELINE (02) 804-4673, 0917-558-4673, o 0918-873-4673."
                    ),
                ),
                "state": {"stage": "ASK_SYMPTOMS", "language": language},
                "chips": [],
            }

        if emergency == "EMERGENCY":
            return {
                "reply": pick(
                    language,
                    (
                        "This may be urgent. Please call emergency services or go to the nearest emergency room immediately. "
                        "Emergency Hotline: 911. Philippine Red Cross: 143."
                    ),
                    (
                        "Maaaring urgent ito. Tumawag sa emergency services o pumunta agad sa pinakamalapit na emergency room. "
                        "Emergency Hotline: 911. Philippine Red Cross: 143."
                    ),
                ),
                "state": {"stage": "ASK_SYMPTOMS", "language": language},
                "chips": pick(language, ["Clinic info"], ["Impormasyon ng klinika"]),
            }

        result = mediguide_nlp.classify(message)
        if result and result["confidence"] >= 0.02:
            result_language = result.get("language", language)
            category = CATEGORIES.get(result["intent"], {})
            label = category.get("label", result["intent"])
            symptoms = result["extracted_symptoms"]
            symptom_text = ", ".join(symptoms)

            new_state = {
                "stage": "ASK_SEVERITY",
                "language": result_language,
                "intent": result["intent"],
                "symptoms": symptoms,
                "confidence": result["confidence"],
                "original_message": message,
            }

            return {
                "reply": pick(
                    result_language,
                    (
                        f"Your symptoms match orthopedic patterns related to <strong>{html.escape(label)}</strong> "
                        f"({html.escape(symptom_text)}). This is not a diagnosis.\n\n"
                        "How severe are your symptoms right now?"
                    ),
                    (
                        f"Ang sintomas mo ay tumutugma sa orthopedic patterns na may kaugnayan sa "
                        f"<strong>{html.escape(label)}</strong> ({html.escape(symptom_text)}). Hindi ito diagnosis.\n\n"
                        "Gaano kalala ang sintomas mo ngayon?"
                    ),
                ),
                "state": new_state,
                "chips": severity_chips(result_language),
            }

        return {
            "reply": pick(
                language,
                (
                    "I can help with orthopedic concerns only. Please describe the affected body part, "
                    "the symptom, and what happened. Example: 'My knee hurts after running.'"
                ),
                (
                    "Orthopedic concerns lang ang sakop ko. Pakilarawan ang apektadong bahagi, "
                    "sintomas, at kung ano ang nangyari. Halimbawa: 'Masakit ang tuhod ko pagkatapos tumakbo.'"
                ),
            ),
            "state": {"stage": "ASK_SYMPTOMS", "language": language},
            "chips": starter_chips(language),
        }

    if stage == "ASK_SEVERITY":
        severity = detect_severity(message)
        new_state = {
            **state,
            "stage": "ASK_DURATION",
            "language": language,
            "severity": severity,
        }
        return {
            "reply": pick(
                language,
                f"Got it: {severity_label(severity, language)} severity. How long has this been happening?",
                f"Naitala ko: {severity_label(severity, language)} ang antas. Gaano na ito katagal?",
            ),
            "state": new_state,
            "chips": duration_chips(language),
        }

    if stage == "ASK_DURATION":
        duration = detect_duration(message)
        guidance_state = {
            **state,
            "stage": "GUIDANCE",
            "language": language,
            "duration": duration,
        }
        return {
            "reply": build_guidance_response(guidance_state),
            "state": {"stage": "ASK_SYMPTOMS", "language": language},
            "chips": next_step_chips(language),
        }

    return {
        "reply": pick(
            language,
            "Please describe your orthopedic symptom or open the clinic page for schedule and directions.",
            "Pakilarawan ang orthopedic symptom mo o buksan ang clinic page para sa schedule at direksyon.",
        ),
        "state": {"stage": "ASK_SYMPTOMS", "language": language},
        "chips": starter_chips(language),
    }


@app.route("/api/chat", methods=["POST"])
def chat():
    try:
        data = request.get_json()
        if not data or "message" not in data:
            return jsonify({"error": "Invalid request. 'message' is required"}), 400

        message = data["message"].strip()
        conversation_state = data.get("state", None)

        if not message:
            return jsonify({"error": "'message' cannot be empty"}), 400

        logging.info("Chat: %r | State: %s", message, conversation_state)
        result = process_message(message, conversation_state)

        return jsonify({
            "reply": result["reply"],
            "state": result["state"],
            "chips": result.get("chips", []),
            "navigate_to": result.get("navigate_to"),
        })

    except Exception as exc:
        logging.exception("Chat error: %s", exc)
        return jsonify({"error": "Internal server error"}), 500


@app.route("/api/facilities", methods=["GET"])
def facilities():
    clinic = {
        "id": "partner-orthopedic-clinic",
        "name": os.getenv("PARTNER_CLINIC_NAME", "Partner Orthopedic Clinic"),
        "type": "orthopedic_clinic",
        "doctor": os.getenv("PARTNER_DOCTOR_NAME", "Orthopedic Specialist"),
        "address": os.getenv("PARTNER_CLINIC_ADDRESS", "Clinic address to be finalized"),
        "phone": os.getenv("PARTNER_CLINIC_PHONE", "Contact number to be finalized"),
        "lat": float(os.getenv("PARTNER_CLINIC_LAT", "14.5995")),
        "lon": float(os.getenv("PARTNER_CLINIC_LON", "120.9842")),
        "services": [
            "Orthopedic consultation",
            "Joint, muscle, and bone assessment",
            "Sports injury evaluation",
            "Back, neck, shoulder, knee, and ankle concerns",
        ],
    }
    return jsonify({"facilities": [clinic]})


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    is_dev = os.getenv("FLASK_ENV", "production") == "development"
    logging.info("Starting OrthoGuide API on port %s", port)
    app.run(host="0.0.0.0", port=port, debug=is_dev)
