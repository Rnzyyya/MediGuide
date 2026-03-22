from flask import Flask, request, jsonify
from flask_cors import CORS
import requests
import os
import logging
import re
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

# Allow requests from local dev and Vercel frontend
CORS(app, resources={
    r"/api/*": {
        "origins": [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "https://*.vercel.app",
            "https://mediaguide.vercel.app"
        ]
    }
})

logging.basicConfig(level=logging.INFO)

# Simple chatbot logic to replace Rasa
class SimpleChatbot:
    def __init__(self):
        self.symptom_keywords = {
            'respiratory': {
                'keywords': ['cough', 'cold', 'flu', 'sneeze', 'congestion', 'sore throat', 'shortness of breath', 'asthma'],
                'condition': 'Respiratory Issue',
                'doctor': 'General Practitioner or ENT Specialist',
                'advice': 'Stay hydrated, rest, use a humidifier, and gargle with salt water.'
            },
            'gastrointestinal': {
                'keywords': ['nausea', 'vomiting', 'diarrhea', 'stomach pain', 'bloating', 'indigestion'],
                'condition': 'Gastrointestinal Issue',
                'doctor': 'General Practitioner or Gastroenterologist',
                'advice': 'Rest your digestive system, stay hydrated, and eat bland foods.'
            },
            'musculoskeletal': {
                'keywords': ['pain', 'muscle', 'joint', 'back pain', 'arthritis', 'sprain', 'fracture'],
                'condition': 'Musculoskeletal Issue',
                'doctor': 'General Practitioner, Orthopedist, or Physical Therapist',
                'advice': 'Apply ice for first 48 hours, rest the affected area, and use supportive devices.'
            },
            'neurological': {
                'keywords': ['headache', 'migraine', 'dizziness', 'numbness', 'seizure', 'memory loss'],
                'condition': 'Neurological Issue',
                'doctor': 'General Practitioner or Neurologist',
                'advice': 'Stay in a quiet, dark room, apply cold compress, and practice relaxation techniques.'
            },
            'mental_health': {
                'keywords': ['anxiety', 'depression', 'stress', 'panic', 'insomnia', 'burnout'],
                'condition': 'Mental Health Concern',
                'doctor': 'General Practitioner, Psychiatrist, or Psychologist',
                'advice': 'Practice mindfulness, exercise regularly, connect with others, and maintain sleep schedule.'
            },
            'skin': {
                'keywords': ['rash', 'acne', 'eczema', 'itching', 'dermatitis', 'burn'],
                'condition': 'Skin Condition',
                'doctor': 'General Practitioner or Dermatologist',
                'advice': 'Keep area clean and dry, apply moisturizer, and avoid irritants.'
            },
            'fever_infection': {
                'keywords': ['fever', 'infection', 'chills', 'sweats', 'uti', 'tonsillitis'],
                'condition': 'Fever or Infection',
                'doctor': 'General Practitioner',
                'advice': 'Monitor temperature, stay hydrated, rest, and seek help if fever exceeds 103°F.'
            }
        }

        self.emergency_keywords = [
            'chest pain', 'heart attack', 'difficulty breathing', 'can\'t breathe',
            'stroke', 'facial drooping', 'slurred speech', 'unconscious', 'heavy bleeding',
            'choking', 'suicidal', 'severe injury'
        ]

        self.intents = {
            'greet': ['hello', 'hi', 'hey', 'good morning', 'good afternoon'],
            'goodbye': ['bye', 'goodbye', 'see you', 'farewell'],
            'describe_symptoms': ['i have', 'i feel', 'i\'m experiencing', 'my symptom'],
            'ask_self_care': ['what should i do', 'how to treat', 'home remedy', 'self care'],
            'ask_doctor_type': ['which doctor', 'what specialist', 'who should i see'],
            'ask_nearby_facility': ['where is hospital', 'find clinic', 'nearby medical', 'emergency room', 'clinic near me', 'find a clinic', 'hospital near me', 'medical center', 'urgent care', 'doctor near me', 'nearest hospital', 'closest clinic', 'find hospital', 'locate clinic', 'nearby clinic', 'find nearby', 'show me clinics', 'show hospitals', 'medical facilities', 'health centers', 'find a clinic near me', 'clinic nearby', 'hospital nearby', 'medical help near me', 'healthcare near me', 'doctor nearby', 'pharmacy near me', 'drugstore near me'],
            'affirm': ['yes', 'yeah', 'sure', 'okay', 'right'],
            'deny': ['no', 'nope', 'not really', 'wrong']
        }

    def detect_intent(self, message):
        message_lower = message.lower()

        # Check emergency first
        for keyword in self.emergency_keywords:
            if keyword in message_lower:
                return 'emergency'

        # Check other intents with more sophisticated matching
        for intent, keywords in self.intents.items():
            for keyword in keywords:
                if keyword in message_lower:
                    return intent

        # Additional pattern matching for facility requests
        facility_patterns = [
            r'find.*clinic',
            r'find.*hospital',
            r'find.*doctor',
            r'find.*medical',
            r'nearby.*clinic',
            r'nearby.*hospital',
            r'nearby.*doctor',
            r'clinic.*near',
            r'hospital.*near',
            r'doctor.*near',
            r'locate.*clinic',
            r'locate.*hospital',
            r'show.*clinic',
            r'show.*hospital'
        ]

        for pattern in facility_patterns:
            if re.search(pattern, message_lower):
                return 'ask_nearby_facility'

        return 'describe_symptoms'  # Default fallback

    def detect_symptoms(self, message):
        message_lower = message.lower()
        for category, data in self.symptom_keywords.items():
            for keyword in data['keywords']:
                if keyword in message_lower:
                    return data
        return None

    def generate_response(self, message):
        intent = self.detect_intent(message)

        if intent == 'emergency':
            return {
                'response': "🚨 This sounds like a medical emergency! Please call emergency services (911) immediately or go to the nearest hospital. Don't delay seeking urgent medical care. This is not a medical diagnosis. Please consult a licensed healthcare professional.",
                'suggestions': [
                    {'id': 1, 'text': '📍 Find nearest hospital', 'action': 'find_hospital'},
                    {'id': 2, 'text': 'Call emergency (911)', 'action': 'call_emergency'}
                ],
                'is_emergency': True
            }

        elif intent == 'greet':
            return {
                'response': "Hello! I'm MediGuide, your compassionate health assistant. I'm here to help you understand your symptoms and guide you towards the right care. How are you feeling today?",
                'suggestions': [
                    {'id': 1, 'text': 'Tell me more', 'action': 'more_details'},
                    {'id': 2, 'text': 'Find nearby clinic', 'action': 'find_clinic'},
                    {'id': 3, 'text': 'Start over', 'action': 'restart'}
                ]
            }

        elif intent == 'goodbye':
            return {
                'response': "Take care of yourself! Remember, I'm here if you need health guidance again. This is not a medical diagnosis. Please consult a licensed healthcare professional.",
                'suggestions': []
            }

        elif intent == 'describe_symptoms':
            symptom_data = self.detect_symptoms(message)
            if symptom_data:
                response = f"""
<strong>Symptom:</strong> {symptom_data['condition']}

<strong>Self-Care Tips:</strong>
{symptom_data['advice']}

<strong>Recommended Doctor:</strong>
{symptom_data['doctor']}

⚠️ <strong>Important:</strong> This is not a medical diagnosis. Please consult a licensed healthcare professional for proper evaluation and treatment.
""".strip()
                return {
                    'response': response,
                    'suggestions': [
                        {'id': 1, 'text': 'Tell me more', 'action': 'more_details'},
                        {'id': 2, 'text': 'Find nearby clinic', 'action': 'find_clinic'},
                        {'id': 3, 'text': 'Start over', 'action': 'restart'}
                    ]
                }
            else:
                return {
                    'response': "I didn't quite catch what you're experiencing. Could you describe your symptoms more specifically? For example, are you experiencing any pain, fever, cough, nausea, or other concerns?",
                    'suggestions': [
                        {'id': 1, 'text': 'Tell me more', 'action': 'more_details'},
                        {'id': 2, 'text': 'Find nearby clinic', 'action': 'find_clinic'}
                    ]
                }

        elif intent == 'ask_self_care':
            symptom_data = self.detect_symptoms(message)
            if symptom_data:
                return {
                    'response': f"For {symptom_data['condition'].lower()}, here are some self-care suggestions: {symptom_data['advice']} This is not a medical diagnosis. Please consult a licensed healthcare professional.",
                    'suggestions': [
                        {'id': 1, 'text': 'Tell me more', 'action': 'more_details'},
                        {'id': 2, 'text': 'Find nearby clinic', 'action': 'find_clinic'}
                    ]
                }
            else:
                return {
                    'response': "I'd be happy to provide self-care advice once you describe your symptoms. What are you experiencing?",
                    'suggestions': [
                        {'id': 1, 'text': 'Tell me more', 'action': 'more_details'}
                    ]
                }

        elif intent == 'ask_doctor_type':
            symptom_data = self.detect_symptoms(message)
            if symptom_data:
                return {
                    'response': f"For {symptom_data['condition'].lower()}, I recommend consulting {symptom_data['doctor'].lower()}. They can provide a proper diagnosis and treatment plan. This is not a medical diagnosis. Please consult a licensed healthcare professional.",
                    'suggestions': [
                        {'id': 1, 'text': 'Find nearby clinic', 'action': 'find_clinic'},
                        {'id': 2, 'text': 'Tell me more', 'action': 'more_details'}
                    ]
                }
            else:
                return {
                    'response': "To recommend the right healthcare professional, I need to know more about your symptoms. Could you describe what you're experiencing?",
                    'suggestions': [
                        {'id': 1, 'text': 'Tell me more', 'action': 'more_details'}
                    ]
                }

        elif intent == 'ask_nearby_facility':
            return {
                'response': "I can help you find nearby medical facilities. Would you like me to show you hospitals and clinics in your area on the map?",
                'suggestions': [
                    {'id': 1, 'text': 'Show me on map', 'action': 'show_map'},
                    {'id': 2, 'text': 'Tell me more', 'action': 'more_details'}
                ]
            }

        else:
            return {
                'response': "I'm here to help with health-related questions. Could you please rephrase your question or tell me about your symptoms?",
                'suggestions': [
                    {'id': 1, 'text': 'Tell me more', 'action': 'more_details'},
                    {'id': 2, 'text': 'Find nearby clinic', 'action': 'find_clinic'}
                ]
            }

# Initialize chatbot
chatbot = SimpleChatbot()

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'message': 'MediGuide API running'})

@app.route('/api/chat', methods=['POST'])
def chat():
    try:
        data = request.get_json()
        if not data or 'message' not in data or 'sender_id' not in data:
            return jsonify({"error": "Invalid request. Requires 'message' and 'sender_id'"}), 400

        message = data['message']
        sender_id = data['sender_id']

        logging.info(f"Processing message from {sender_id}: {message}")

        # Use our simple chatbot instead of Rasa
        response_data = chatbot.generate_response(message)

        logging.info(f"Chatbot response: {response_data['response'][:100]}...")

        return jsonify({"response": response_data['response'], "suggestions": response_data.get('suggestions', [])})

    except Exception as e:
        logging.error(f"Chat error: {e}")
        return jsonify({"error": "Internal server error"}), 500

@app.route('/api/facilities', methods=['GET'])
def facilities():
    try:
        lat = request.args.get('lat')
        lon = request.args.get('lon')
        radius = request.args.get('radius', '5000')

        if not lat or not lon:
            return jsonify({"error": "Latitude and longitude are required"}), 400

        # Overpass API query for medical facilities within radius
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
        response = requests.post(overpass_url, data={'data': overpass_query}, timeout=25)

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
                el_lat = element.get('lat') or (element.get('center', {}).get('lat'))
                el_lon = element.get('lon') or (element.get('center', {}).get('lon'))

                if el_lat is None or el_lon is None:
                    continue

                name = tags.get('name') or tags.get('name:en', 'Medical Facility')
                ftype = tags.get('amenity') or tags.get('healthcare', 'facility')
                street = tags.get('addr:street', '')
                city = tags.get('addr:city', '')
                address = ', '.join(filter(None, [street, city])) or 'Address not available'

                facility = {
                    "id": eid,
                    "name": name,
                    "lat": el_lat,
                    "lon": el_lon,
                    "type": ftype,
                    "address": address
                }
                facilities_list.append(facility)

            logging.info(f"Found {len(facilities_list)} facilities")
            return jsonify({"facilities": facilities_list})
        else:
            logging.error(f"Overpass API error: {response.status_code}")
            return jsonify({"error": "Failed to fetch facilities"}), 500

    except requests.exceptions.Timeout:
        logging.error("Overpass API timed out")
        return jsonify({"error": "Search timed out. The map service may be busy."}), 504
    except requests.exceptions.RequestException as e:
        logging.error(f"Overpass request error: {e}")
        return jsonify({"error": "Network error"}), 500
    except Exception as e:
        logging.error(f"Unexpected error in facilities: {e}")
        return jsonify({"error": "Internal server error"}), 500

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    is_dev = os.getenv('FLASK_ENV', 'production') == 'development'
    logging.info(f"Starting Flask app on port {port}")
    app.run(host='0.0.0.0', port=port, debug=is_dev)