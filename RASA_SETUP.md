# MediGuide Flask Chatbot Setup Guide

This guide explains how to set up and run the Flask-based chatbot backend for the MediGuide health assistant app. Due to Python version compatibility issues, we're using a custom Flask implementation instead of Rasa.

## Prerequisites

- Python 3.8+ (3.14 works fine)
- Node.js 16+ (for React frontend)
- pip and virtualenv

## Project Structure

```
MediGuide/
├── backend/                # Flask API server
│   ├── app.py             # Flask application with built-in chatbot
│   └── .env               # Environment variables
└── src/                   # React frontend (already exists)
    └── services/
        └── chatEngine.js  # Updated to use API with fallback
```

## 1. Install Dependencies

### Flask Backend Setup
```bash
cd MediGuide/backend
python -m venv flask_env
source flask_env/bin/activate  # On Windows: flask_env\Scripts\activate

# Install dependencies
pip install flask flask-cors requests python-dotenv
```

## 2. Start the Services

### Terminal 1: Start Flask Backend
```bash
cd MediGuide/backend
source flask_env/bin/activate  # On Windows: flask_env\Scripts\activate
python app.py
```
Backend will start on http://localhost:5000

### Terminal 2: Start React Frontend
```bash
cd MediGuide
npm run dev
```
Frontend will start on http://localhost:5174 (or next available port)

## 3. Test the Integration

1. Open http://localhost:5174/chat
2. Send a message like "I have a headache"
3. The frontend calls `/api/chat` → Flask chatbot → Response back

## 4. Test Facilities API

Test the facilities endpoint:
```bash
curl "http://localhost:5000/api/facilities?lat=40.7128&lon=-74.0060"
```

This should return nearby hospitals/clinics from OpenStreetMap.

## 5. Chatbot Features

### Intents Supported:
- **greet**: Hello, hi, hey, good morning
- **goodbye**: Bye, goodbye, see you later
- **describe_symptoms**: I have headache, I feel nauseous
- **ask_self_care**: What should I do, home remedies
- **ask_doctor_type**: Which doctor should I see
- **ask_nearby_facility**: Find a clinic near me
- **emergency**: Chest pain, can't breathe, etc.

### Symptom Categories:
- Respiratory (cough, cold, flu, sore throat)
- Gastrointestinal (nausea, stomach pain, diarrhea)
- Musculoskeletal (pain, muscle, joint, back pain)
- Neurological (headache, migraine, dizziness)
- Mental Health (anxiety, depression, stress)
- Skin (rash, acne, eczema, itching)
- Fever/Infection (fever, infection, chills)

### Emergency Detection:
Automatically detects emergency keywords and provides urgent response with hospital/clinic suggestions.

## 6. API Endpoints

### POST /api/chat
**Request:**
```json
{
  "message": "I have a headache",
  "sender_id": "user123"
}
```

**Response:**
```json
{
  "response": "<strong>Symptom:</strong> Neurological Issue...",
  "suggestions": [
    {"id": 1, "text": "Tell me more", "action": "more_details"},
    {"id": 2, "text": "Find nearby clinic", "action": "find_clinic"}
  ]
}
```

### GET /api/facilities
**Query Params:**
- lat: Latitude (required)
- lon: Longitude (required)

**Response:**
```json
{
  "facilities": [
    {
      "name": "City Hospital",
      "lat": 40.7128,
      "lon": -74.0060,
      "type": "hospital",
      "address": "123 Main St"
    }
  ]
}
```

## 7. Configuration

### Environment Variables (backend/.env)
```
PORT=5000
```

## 8. Development Workflow

1. **Modify chatbot logic** in `backend/app.py` (SimpleChatbot class)
2. **Add new symptoms** to `symptom_keywords` dictionary
3. **Add new intents** to `intents` dictionary
4. **Test in frontend** at http://localhost:5173/chat

## 9. Extending the Chatbot

### Adding New Symptoms:
```python
'new_category': {
    'keywords': ['keyword1', 'keyword2'],
    'condition': 'New Condition',
    'doctor': 'Specialist Name',
    'advice': 'Self-care advice here.'
}
```

### Adding New Intents:
```python
'intent_name': ['phrase1', 'phrase2', 'phrase3']
```

## 10. Production Deployment

### Flask
```bash
# Use production WSGI server
pip install gunicorn
gunicorn -w 4 app:app
```

### Frontend
```bash
npm run build
# Deploy dist/ folder to web server
```

## 11. Security Notes

- Facilities API uses public OpenStreetMap data
- No user data is stored (stateless design)
- CORS enabled for development; restrict in production
- Medical disclaimer included in all responses
- Emergency detection prioritizes safety

## 12. Future Enhancements

- Add user authentication
- Store conversation history
- Integrate with real medical APIs
- Add voice input/output
- Implement multi-turn conversations
- Add analytics and logging

---

**Setup Complete!** 🎉

Your MediGuide app now has:
- ✅ Flask-based chatbot with symptom detection
- ✅ Emergency alert system
- ✅ Self-care recommendations
- ✅ Doctor type suggestions
- ✅ Nearby facilities lookup
- ✅ React frontend with API integration
- ✅ Medical disclaimers and safety features

**Currently Running:**
- Flask Backend: http://localhost:5000
- React Frontend: http://localhost:5174/chat

Test the chatbot at http://localhost:5174/chat
python -m venv flask_env
source flask_env/bin/activate  # On Windows: flask_env\Scripts\activate

# Install dependencies
pip install flask flask-cors requests python-dotenv
```

## 2. Start the Services

### Terminal 1: Start Rasa Server
```bash
cd MediGuide/rasa
source rasa_env/bin/activate
rasa run --cors "*" --debug --port 5005
```

### Terminal 2: Start Flask Backend
```bash
cd MediGuide/backend
source flask_env/bin/activate
python app.py
```

### Terminal 3: Start React Frontend
```bash
cd MediGuide
npm run dev
```

## 3. Test the Integration

1. Open http://localhost:5173/chat
2. Send a message like "I have a headache"
3. The frontend calls `/api/chat` → Flask → Rasa → Response back

If Rasa is not running, it falls back to the rule-based engine automatically.

## 4. Test Facilities API

Test the facilities endpoint:
```bash
curl "http://localhost:5000/api/facilities?lat=40.7128&lon=-74.0060"
```

This should return nearby hospitals/clinics from OpenStreetMap.

## 5. Rasa Training Data Overview

### Intents (10+ examples each):
- **greet**: Hello, hi, good morning
- **goodbye**: Bye, see you later, farewell
- **describe_symptoms**: I have [headache](symptom), my [stomach](body_part) hurts
- **ask_self_care**: What should I do, home remedies
- **ask_doctor_type**: Which doctor should I see
- **emergency_symptom**: I can't breathe, chest pain
- **ask_nearby_facility**: Find a clinic near me
- **affirm**: Yes, yep, sure
- **deny**: No, nope, not really
- **out_of_scope**: What's the weather

### Entities:
- symptom: headache, nausea, cough, etc.
- body_part: head, stomach, arm, etc.
- duration: 2 days, a week, etc.
- severity: mild, severe, bad, etc.

### Slots:
- symptom (text)
- body_part (text)
- severity (text)

## 6. API Endpoints

### POST /api/chat
**Request:**
```json
{
  "message": "I have a headache",
  "sender_id": "user123"
}
```

**Response:**
```json
{
  "response": "Hello! I'm MediGuide..."
}
```

### GET /api/facilities
**Query Params:**
- lat: Latitude (required)
- lon: Longitude (required)

**Response:**
```json
{
  "facilities": [
    {
      "name": "City Hospital",
      "lat": 40.7128,
      "lon": -74.0060,
      "type": "hospital",
      "address": "123 Main St"
    }
  ]
}
```

## 7. Configuration

### Environment Variables (backend/.env)
```
RASA_URL=http://localhost:5005
PORT=5000
```

### Rasa Configuration
- **Pipeline**: DIETClassifier for intent/entity recognition
- **Policies**: Memoization, Rule, UnexpecTEDIntent, TED
- **Responses**: 15+ empathetic responses with medical disclaimer

## 8. Troubleshooting

### Rasa Issues
```bash
# Check Rasa status
rasa run --help

# View training data
rasa data validate

# Interactive training
rasa interactive
```

### Flask Issues
```bash
# Check Flask logs
python app.py  # Look for errors

# Test API directly
curl -X POST http://localhost:5000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"hello","sender_id":"test"}'
```

### Frontend Issues
```bash
# Check browser console for API errors
# Verify CORS headers in network tab
# Check if Flask server is running on port 5000
```

## 9. Development Workflow

1. **Modify Rasa training data** in `rasa/nlu.yml`, `rasa/stories.yml`, etc.
2. **Retrain model**: `rasa train`
3. **Restart Rasa server**
4. **Test in frontend** at http://localhost:5173/chat

## 10. Production Deployment

### Rasa
```bash
# Export trained model
rasa train
rasa export --domain domain.yml --config config.yml --training-data data/ --out models/

# Run in production
rasa run --model models/ --cors "*" --port 5005
```

### Flask
```bash
# Use production WSGI server
pip install gunicorn
gunicorn -w 4 app:app
```

### Frontend
```bash
npm run build
# Deploy dist/ folder to web server
```

## 11. Security Notes

- The facilities API uses public OpenStreetMap data
- No user data is stored (stateless design)
- CORS is enabled for development; restrict in production
- Medical disclaimer included in all responses
- Emergency detection prioritizes safety

## 12. Future Enhancements

- Add user authentication
- Store conversation history
- Integrate with real medical APIs
- Add voice input/output
- Implement multi-turn conversations
- Add analytics and logging

---

**Setup Complete!** 🎉

Your MediGuide app now has:
- ✅ Rasa chatbot with NLU and dialogue management
- ✅ Flask API backend with chat and facilities endpoints
- ✅ React frontend with API integration and fallback
- ✅ Emergency detection and medical disclaimers
- ✅ Mobile-responsive design

Test the chatbot at http://localhost:5173/chat