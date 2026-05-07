from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import logging
import re
from dotenv import load_dotenv
from nlp_engine import mediguide_nlp, CATEGORIES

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


# ═══════════════════════════════════════════════════
# HEALTH CHECK
# ═══════════════════════════════════════════════════

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'ok',
        'message': 'OrthoGuide API running',
        'nlp_trained': mediguide_nlp.is_trained,
    })


# ═══════════════════════════════════════════════════
# CHAT ENDPOINT
# ═══════════════════════════════════════════════════

GREET_WORDS = [
    'hello', 'hi', 'hey', 'yo', 'good morning',
    'good afternoon', 'good evening', 'kumusta',
    'musta', 'magandang umaga', 'magandang hapon',
]

GOODBYE_WORDS = [
    'bye', 'goodbye', 'see you', 'farewell',
    'thanks bye', 'salamat', 'paalam',
]

FACILITY_PATTERNS = [
    r'(find|open|show|locate).*(clinic|doctor|schedule)',
    r'(clinic|doctor).*(schedule|available|availability|location)',
    r'where.*clinic',
    r'get.*directions',
]

NAVIGATION_PHRASES = [
    'go to map', 'open map', 'show map', 'map page',
    'clinic info', 'partner clinic', 'doctor schedule',
    'doctor availability', 'directions', 'navigate',
]


def is_greeting(text):
    lower = text.lower().strip()
    return any(g in lower for g in GREET_WORDS)


def is_goodbye(text):
    lower = text.lower().strip()
    return any(g in lower for g in GOODBYE_WORDS)


def is_facility_request(text):
    lower = text.lower()
    return any(re.search(p, lower) for p in FACILITY_PATTERNS)


def is_navigation(text):
    lower = text.lower().strip()
    return any(p in lower for p in NAVIGATION_PHRASES)


def is_reset(text):
    lower = text.lower().strip()
    return lower in [
        'start over', 'reset', 'new conversation',
        'restart', 'clear', 'ulit',
    ]


def detect_severity(text):
    lower = text.lower()
    severe = ['severe', 'extreme', 'unbearable', 'worst',
              'very bad', 'intense', 'terrible', 'awful',
              'excruciating', 'grabe', 'sobra']
    moderate = ['moderate', 'medium', 'somewhat', 'quite',
                'fairly', 'katamtaman', 'medyo']
    if any(w in lower for w in severe):
        return 'severe'
    if any(w in lower for w in moderate):
        return 'moderate'
    return 'mild'


def detect_duration(text):
    lower = text.lower()
    if re.search(r'(week|month|year|chronic|long time|matagal)', lower):
        return 'chronic'
    if re.search(r'(few days|couple days|2.*day|3.*day|ilang araw)', lower):
        return 'days'
    if re.search(r'(today|just now|hour|kanina|ngayon)', lower):
        return 'acute'
    return 'unknown'


def build_guidance_response(state):
    intent = state.get('intent', '')
    severity = state.get('severity', 'mild')
    duration = state.get('duration', 'unknown')
    symptoms = state.get('symptoms', [])

    category = CATEGORIES.get(intent, {})
    label = category.get('label', 'General')
    doctor = category.get('doctor', 'General Practitioner')
    self_care = category.get('self_care', [])

    urgency = mediguide_nlp.determine_urgency(
        intent,
        ' '.join(symptoms),
        severity,
    )

    if urgency == 'EMERGENCY':
        urgency_text = (
            '🚨 <strong>URGENT:</strong> Your symptoms suggest you '
            'should seek immediate medical attention. Please go to the '
            'nearest emergency room or call emergency services.'
        )
    elif urgency == 'HIGH':
        urgency_text = (
            '⚠️ <strong>High Priority:</strong> Please see a doctor '
            'as soon as possible, ideally within 24 hours.'
        )
    elif urgency == 'MEDIUM':
        urgency_text = (
            '📋 <strong>Moderate Priority:</strong> Schedule a doctor '
            'visit within the next few days.'
        )
    else:
        urgency_text = (
            '📝 <strong>Low Priority:</strong> Monitor your symptoms. '
            'If they persist or worsen, consult a doctor.'
        )

    symptoms_text = ', '.join(symptoms) if symptoms else 'Not specified'
    self_care_text = '\n'.join(f'• {tip}' for tip in self_care[:4])

    response = f"""{urgency_text}

<strong>Orthopedic Concern:</strong> {label}
<strong>Your Symptoms:</strong> {symptoms_text}
<strong>Severity:</strong> {severity.capitalize()} | <strong>Duration:</strong> {duration.capitalize()}

<strong>Recommended Doctor:</strong> {doctor}

<strong>General Self-Care Guidance:</strong>
{self_care_text}

<strong>Next Step:</strong> Check the partner clinic page for availability, services, and GPS directions.

<em>This is not a medical diagnosis. Please consult a licensed healthcare professional for proper evaluation and treatment.</em>"""

    return response.strip()


def process_message(message, state):
    if state is None:
        state = {'stage': 'ASK_SYMPTOMS'}

    stage = state.get('stage', 'ASK_SYMPTOMS')

    # Check for reset
    if is_reset(message):
        return {
            'reply': (
                "Conversation restarted. Tell me — what symptoms "
                "are you experiencing in your joints, muscles, bones, back, or neck?"
            ),
            'state': {'stage': 'ASK_SYMPTOMS'},
            'chips': [
                'Knee pain',
                'Back pain',
                'Twisted ankle',
                'Clinic info',
            ],
        }

    # Check for greeting
    if is_greeting(message) and stage == 'ASK_SYMPTOMS':
        return {
            'reply': (
                "Hello! I'm OrthoGuide, your orthopedic health assistant. "
                "I can help with joint pain, muscle strain, swelling, injuries, "
                "bone discomfort, and back or neck pain.\n\n"
                "Tell me what orthopedic symptom you are experiencing today."
            ),
            'state': {'stage': 'ASK_SYMPTOMS'},
            'chips': [
                'Knee pain',
                'Back pain',
                'Twisted ankle',
                'Shoulder pain',
            ],
        }

    # Check for goodbye
    if is_goodbye(message):
        return {
            'reply': (
                "Take care of yourself! Remember, if your symptoms "
                "worsen, please see a doctor. Stay healthy! 💙"
            ),
            'state': {'stage': 'ASK_SYMPTOMS'},
            'chips': [],
        }

    # Check for navigation intent (e.g. "go to map", "open map")
    if is_navigation(message):
        return {
            'reply': (
                "Opening the partner orthopedic clinic page with schedule, "
                "services, location, and directions."
            ),
            'state': state,
            'chips': [],
            'navigate_to': '/map',
        }

    # Check for facility request
    if is_facility_request(message):
        return {
            'reply': (
                "I can help you access the partner orthopedic clinic. "
                "The clinic page includes doctor availability, services, "
                "location, and GPS directions."
            ),
            'state': state,
            'chips': ['Clinic info', 'Describe my symptoms'],
            'navigate_to': '/map',
        }

    # ── STAGE: ASK_SYMPTOMS ──
    if stage == 'ASK_SYMPTOMS':
        # Check emergency first
        emergency = mediguide_nlp.check_emergency(message)
        if emergency == 'MENTAL_HEALTH_CRISIS':
            return {
                'reply': (
                    "💙 I hear you, and I want you to know that "
                    "you matter. Please reach out for help:\n\n"
                    "• National Crisis Hotline: 1553\n"
                    "• HOPELINE: (02) 804-4673\n"
                    "• 0917-558-4673 (Globe/TM)\n"
                    "• 0918-873-4673 (Smart/Sun)\n\n"
                    "You are not alone. A trained counselor can "
                    "help you through this."
                ),
                'state': {'stage': 'ASK_SYMPTOMS'},
                'chips': ['I want to talk about something else'],
            }

        if emergency == 'EMERGENCY':
            return {
                'reply': (
                    "🚨 This sounds like a medical EMERGENCY!\n\n"
                    "Please call emergency services or go to the "
                    "nearest emergency room IMMEDIATELY.\n\n"
                    "• Emergency Hotline: 911\n"
                    "• Philippine Red Cross: 143\n\n"
                    "Do not delay seeking urgent medical care."
                ),
                'state': {'stage': 'ASK_SYMPTOMS'},
                'chips': ['Find nearest hospital'],
            }

        # Classify the symptoms
        result = mediguide_nlp.classify(message)
        if result and result['confidence'] > 0.15:
            state = {
                'stage': 'ASK_SEVERITY',
                'intent': result['intent'],
                'symptoms': result['extracted_symptoms'],
                'confidence': result['confidence'],
                'original_message': message,
            }
            label = CATEGORIES.get(
                result['intent'], {},
            ).get('label', result['intent'])

            return {
                'reply': (
                    f"I understand you may be experiencing "
                    f"<strong>{label}</strong> symptoms "
                    f"({', '.join(result['extracted_symptoms'])}).\n\n"
                    f"How severe are your symptoms?"
                ),
                'state': state,
                'chips': ['Mild', 'Moderate', 'Severe'],
            }
        else:
            return {
                'reply': (
                    "I want to help, but I need more details about "
                    "your orthopedic symptoms. Could you describe the "
                    "affected body part and what happened? For example:\n\n"
                    "• 'My knee hurts after running'\n"
                    "• 'I twisted my ankle'\n"
                    "• 'My lower back is stiff'"
                ),
                'state': {'stage': 'ASK_SYMPTOMS'},
                'chips': [
                    'Knee pain',
                    'Back pain',
                    'Swelling',
                    'Muscle strain',
                ],
            }

    # ── STAGE: ASK_SEVERITY ──
    if stage == 'ASK_SEVERITY':
        severity = detect_severity(message)
        state['severity'] = severity
        state['stage'] = 'ASK_DURATION'

        return {
            'reply': (
                f"Got it — {severity} severity. "
                f"How long have you been experiencing these symptoms?"
            ),
            'state': state,
            'chips': [
                'Just today',
                'A few days',
                'More than a week',
            ],
        }

    # ── STAGE: ASK_DURATION ──
    if stage == 'ASK_DURATION':
        duration = detect_duration(message)
        state['duration'] = duration
        state['stage'] = 'GUIDANCE'

        guidance = build_guidance_response(state)
        return {
            'reply': guidance,
            'state': {'stage': 'ASK_SYMPTOMS'},
            'chips': [
                'Describe new symptoms',
                'Clinic info',
                'Start over',
            ],
        }

    # Fallback
    return {
        'reply': (
            "I'm here to help with orthopedic concerns only. "
            "Could you describe your joint, muscle, bone, back, neck, or injury symptoms?"
        ),
        'state': {'stage': 'ASK_SYMPTOMS'},
        'chips': [
            'Joint pain',
            'Muscle strain',
            'Swelling',
        ],
    }


@app.route('/api/chat', methods=['POST'])
def chat():
    try:
        data = request.get_json()
        if not data or 'message' not in data:
            return jsonify({
                "error": "Invalid request. 'message' is required",
            }), 400

        message = data['message'].strip()
        conversation_state = data.get('state', None)

        if not message:
            return jsonify({
                "error": "'message' cannot be empty",
            }), 400

        logging.info(f"Chat: '{message}' | State: {conversation_state}")

        result = process_message(message, conversation_state)

        return jsonify({
            'reply': result['reply'],
            'state': result['state'],
            'chips': result.get('chips', []),
            'navigate_to': result.get('navigate_to'),
        })

    except Exception as e:
        logging.error(f"Chat error: {e}")
        return jsonify({"error": "Internal server error"}), 500


# ═══════════════════════════════════════════════════
# FACILITIES ENDPOINT
# ═══════════════════════════════════════════════════

@app.route('/api/facilities', methods=['GET'])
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


# ═══════════════════════════════════════════════════
# RUN
# ═══════════════════════════════════════════════════

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    is_dev = os.getenv('FLASK_ENV', 'production') == 'development'
    logging.info(f"Starting OrthoGuide API on port {port}")
    app.run(host='0.0.0.0', port=port, debug=is_dev)
