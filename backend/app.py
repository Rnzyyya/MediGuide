from flask import Flask, request, jsonify
from flask_cors import CORS
import requests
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
        'message': 'MediGuide API running',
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
    r'find.*(clinic|hospital|doctor|medical)',
    r'nearby.*(clinic|hospital|doctor)',
    r'(clinic|hospital|doctor).*near',
    r'locate.*(clinic|hospital)',
    r'show.*(clinic|hospital)',
    r'where.*(clinic|hospital)',
]

NAVIGATION_PHRASES = [
    'go to map', 'open map', 'show map', 'map page',
    'find nearby', 'nearby clinic', 'nearby hospital',
    'clinics near me', 'hospitals near me',
    'go to facilities', 'medical facilities',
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
    conditions = category.get('conditions', [])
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
    conditions_text = ', '.join(conditions[:5])
    self_care_text = '\n'.join(f'• {tip}' for tip in self_care[:4])

    response = f"""{urgency_text}

<strong>Category:</strong> {label}
<strong>Your Symptoms:</strong> {symptoms_text}
<strong>Severity:</strong> {severity.capitalize()} | <strong>Duration:</strong> {duration.capitalize()}

<strong>Possible Conditions:</strong>
{conditions_text}

<strong>Recommended Doctor:</strong> {doctor}

<strong>Self-Care Tips:</strong>
{self_care_text}

⚠️ <em>This is not a medical diagnosis. Please consult a licensed healthcare professional for proper evaluation and treatment.</em>"""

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
                "are you experiencing?"
            ),
            'state': {'stage': 'ASK_SYMPTOMS'},
            'chips': [
                'I have a headache',
                'I feel anxious',
                'I have a cough',
                'Find nearby clinic',
            ],
        }

    # Check for greeting
    if is_greeting(message) and stage == 'ASK_SYMPTOMS':
        return {
            'reply': (
                "Hello! I'm MediGuide, your health assistant. "
                "I can help you understand your symptoms and find "
                "nearby medical facilities.\n\n"
                "Tell me — what symptoms are you experiencing today?"
            ),
            'state': {'stage': 'ASK_SYMPTOMS'},
            'chips': [
                'I have a headache',
                'I feel anxious',
                'I have a cough',
                'Find nearby clinic',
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
                "I'll take you to the Map so you can find nearby "
                "medical facilities! 📍"
            ),
            'state': state,
            'chips': [],
            'navigate_to': '/map',
        }

    # Check for facility request
    if is_facility_request(message):
        return {
            'reply': (
                "I can help you find nearby medical facilities! "
                "Head over to the Map tab to see hospitals and "
                "clinics in your area. 📍"
            ),
            'state': state,
            'chips': ['Go to Map', 'Describe my symptoms'],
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
                    "your symptoms. Could you describe what you are "
                    "feeling? For example:\n\n"
                    "• 'I have a bad headache'\n"
                    "• 'My stomach hurts'\n"
                    "• 'I feel anxious and cannot sleep'"
                ),
                'state': {'stage': 'ASK_SYMPTOMS'},
                'chips': [
                    'I have a headache',
                    'My stomach hurts',
                    'I have a cough',
                    'I feel anxious',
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
                'Find nearby clinic',
                'Start over',
            ],
        }

    # Fallback
    return {
        'reply': (
            "I'm here to help with health concerns. "
            "Could you describe your symptoms?"
        ),
        'state': {'stage': 'ASK_SYMPTOMS'},
        'chips': [
            'I have a headache',
            'My stomach hurts',
            'I have a cough',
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
        })

    except Exception as e:
        logging.error(f"Chat error: {e}")
        return jsonify({"error": "Internal server error"}), 500


# ═══════════════════════════════════════════════════
# FACILITIES ENDPOINT
# ═══════════════════════════════════════════════════

@app.route('/api/facilities', methods=['GET'])
def facilities():
    try:
        lat = request.args.get('lat')
        lon = request.args.get('lon')
        radius = request.args.get('radius', '5000')

        if not lat or not lon:
            return jsonify({
                "error": "Latitude and longitude are required",
            }), 400

        overpass_query = f"""
        [out:json][timeout:25];
        (
          node["amenity"~"hospital|clinic|doctors|health_post|pharmacy|dentist|nursing_home"](around:{radius},{lat},{lon});
          way["amenity"~"hospital|clinic|doctors|health_post|pharmacy|dentist|nursing_home"](around:{radius},{lat},{lon});
          node["healthcare"~"hospital|clinic|doctor|centre|pharmacy"](around:{radius},{lat},{lon});
          way["healthcare"~"hospital|clinic|doctor|centre|pharmacy"](around:{radius},{lat},{lon});
        );
        out center;
        """

        overpass_url = "https://overpass-api.de/api/interpreter"
        response = requests.post(
            overpass_url,
            data={'data': overpass_query},
            timeout=25,
        )

        if response.status_code == 200:
            data = response.json()
            facilities_list = []
            seen_ids = set()

            for element in data.get('elements', []):
                eid = element.get('id')
                if eid in seen_ids:
                    continue
                seen_ids.add(eid)

                tags = element.get('tags', {})
                el_lat = element.get('lat') or (
                    element.get('center', {}).get('lat')
                )
                el_lon = element.get('lon') or (
                    element.get('center', {}).get('lon')
                )

                if el_lat is None or el_lon is None:
                    continue

                name = (
                    tags.get('name')
                    or tags.get('name:en', 'Medical Facility')
                )
                ftype = (
                    tags.get('amenity')
                    or tags.get('healthcare', 'facility')
                )
                street = tags.get('addr:street', '')
                city = tags.get('addr:city', '')
                address = (
                    ', '.join(filter(None, [street, city]))
                    or 'Address not available'
                )

                facility = {
                    "id": eid,
                    "name": name,
                    "lat": el_lat,
                    "lon": el_lon,
                    "type": ftype,
                    "address": address,
                }
                facilities_list.append(facility)

            logging.info(f"Found {len(facilities_list)} facilities")
            return jsonify({"facilities": facilities_list})
        else:
            logging.error(
                f"Overpass API error: {response.status_code}"
            )
            return jsonify({
                "error": "Failed to fetch facilities",
            }), 500

    except requests.exceptions.Timeout:
        logging.error("Overpass API timed out")
        return jsonify({
            "error": "Search timed out. The map service may be busy.",
        }), 504
    except requests.exceptions.RequestException as e:
        logging.error(f"Overpass request error: {e}")
        return jsonify({"error": "Network error"}), 500
    except Exception as e:
        logging.error(f"Unexpected error in facilities: {e}")
        return jsonify({"error": "Internal server error"}), 500


# ═══════════════════════════════════════════════════
# RUN
# ═══════════════════════════════════════════════════

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    is_dev = os.getenv('FLASK_ENV', 'production') == 'development'
    logging.info(f"Starting MediGuide API on port {port}")
    app.run(host='0.0.0.0', port=port, debug=is_dev)