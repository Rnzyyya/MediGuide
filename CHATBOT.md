# MediGuide Chatbot Implementation Guide

## Overview

The MediGuide chatbot is a rule-based symptom detection system built with React. It provides preliminary guidance before Phase 3 integration with Rasa AI. The system is modular and designed to be easily swapped for API-based responses.

## Architecture

### Components

#### 1. **Chat Page** (`src/pages/Chat.jsx`)
Main chatbot interface that manages:
- Message history state
- User input handling
- Loading states with typing indicators
- Quick reply suggestions
- Auto-scrolling to latest message
- Session management

#### 2. **Message Component** (`src/components/Message.jsx`)
Renders individual messages with:
- User messages (right-aligned, teal gradient bubble)
- Bot messages (left-aligned, gray bubble with robot avatar)
- HTML support for formatted responses
- Timestamps
- Emergency state styling

#### 3. **TypingIndicator** (`src/components/TypingIndicator.jsx`)
Animated dots showing bot is "processing":
- 3 bouncing dots
- 1.4s animation cycle
- Reduces motion support

#### 4. **QuickReplies** (`src/components/QuickReplies.jsx`)
Suggestion chips for quick responses:
- Configurable suggestions array
- Click handlers for suggestion actions
- Disabled state during bot processing
- Accessible buttons with ARIA labels

#### 5. **Chat Engine** (`src/services/chatEngine.js`)
Core rule-based conversation logic

## Chat Engine Details

### Symptom Categories

The chat engine detects 7 symptom categories with keyword matching:

```javascript
{
  respiratory: { keywords: [...], selfCares: [...], doctorType: "..." }
  gastrointestinal: { ... }
  musculoskeletal: { ... }
  neurological: { ... }
  mentalHealth: { ... }
  skin: { ... }
  feverInfection: { ... }
}
```

Each category includes:
- **Keywords**: Array of symptom keywords (case-insensitive)
- **Self-Care Tips**: Array of 5 actionable recommendations (randomly selected)
- **Doctor Type**: Recommended healthcare professional
- **Condition**: Human-readable category name

### Emergency Detection

Keywords that trigger immediate emergency response:
- `chest pain`, `chest tightness`
- `difficulty breathing`, `shortness of breath`
- `stroke`, `facial drooping`, `slurred speech`
- `unconscious`, `fainted`
- `severe bleeding`, `choking`
- `suicidal`, `self harm`

Emergency message:
```
🚨 This sounds serious. Please call emergency services or go to the nearest hospital immediately. Don't delay in getting professional medical help.
```

### Response Flow

1. **User Input** → Lowercase normalization
2. **Emergency Check** → Scan emergency keywords first
3. **Symptom Detection** → Match keywords against categories
4. **Response Generation** → Format self-care tips and recommendations
5. **HTML Support** → Bold section headers, formatted lists
6. **Medical Disclaimer** → Append to all non-emergency responses
7. **Suggestions** → Provide quick reply options

### Key Functions

#### `detectSymptomCategory(message: string)`
Analyzes user message for symptom keywords.

Returns:
```javascript
{
  type: 'emergencyxxx' | categoryName,
  isEmergency: boolean,
  keywords: [...],
  selfCares: [...],
  doctorType: string,
  condition: string
}
```

#### `generateResponse(userMessage: string)`
Creates bot response based on detected symptoms.

Returns:
```javascript
{
  message: string,           // HTML-formatted response
  suggestions: [],           // Quick reply chips
  isEmergency: boolean,
  symptomCategory: string    // For analytics
}
```

#### `processUserMessage(message: string, delayMs: number)`
Async function with configurable delay (default 1000ms).

```javascript
const response = await chatEngine.processUserMessage(userMessage, 1000)
```

#### `initializeSession()`
Creates initial chat state with greeting message.

## Message Flow

```
User Input
    ↓
handleSendMessage()
    ↓
Add user message to state
Clear suggestions
Set isLoading = true
    ↓
chatEngine.processUserMessage(input, 1000ms)
    ↓
detectSymptomCategory()
    ↓
generateResponse()
    ↓
Set isLoading = false
    ↓
Add bot message to state
Show quick reply suggestions
Auto-scroll to message
```

## Sample Interactions

### Respiratory Symptom
```
User: "I have a persistent cough and sore throat"
Bot: Detects "cough", "sore throat"
Response:
  Symptom: Respiratory Issue
  Self-Care: [random tip from array]
  Doctor: General Practitioner or ENT Specialist
  Disclaimer: [medical disclaimer]
Suggestions: [Tell me more, Find clinic, Start over]
```

### Emergency
```
User: "I'm having chest pain and difficulty breathing"
Bot: Detects "chest pain", "difficulty breathing"
Response: 🚨 This sounds serious...
Suggestions: [Find hospital, Call 911]
```

### No Match
```
User: "Just checking in"
Bot: Unclear - asks for clarification
Response: "I didn't quite catch what you're experiencing..."
Suggestions: [Tell me more, Find clinic, Start over]
```

## Integration with Chat Page

### State Management

```javascript
const [messageList, setMessageList] = useState([])     // All messages
const [input, setInput] = useState('')                  // Current input
const [isLoading, setIsLoading] = useState(false)      // Bot processing
const [currentSuggestions, setCurrentSuggestions] = [] // Quick replies
```

### Quick Reply Actions

| Action | Behavior |
|--------|----------|
| `more_details` | Focus input, prepopulate "Tell me more" |
| `find_clinic` | Send message to find clinic |
| `restart` | Reset conversation to greeting |
| `find_hospital` | Send emergency hospital search |
| `call_emergency` | Show alert with emergency number |

### Auto-Scroll Behavior

Messages auto-scroll to bottom when:
- New message appears
- Bot is typing
- User changes viewport

Uses `useRef` anchor and `scrollIntoView({ behavior: 'smooth' })`

## Styling

### Mobile-First Design

**Mobile (≤480px)**
- Full width chat container
- 88% max message width
- Smaller fonts and padding
- Bottom input area with safe area padding (for notches)

**Tablet (481px+)**
- Max-width 480px, centered
- Standard padding
- Box shadow for depth

**Desktop (≥1024px)**
- Fixed 480px width
- Centered with left/right borders
- Prominent box shadow

### CSS Classes

```
.chat-header                  # Header with gradient
.chat-header__title          # "Symptom Checker" title
.chat-header__icon           # MessageCircle icon
.chat-header__reset          # Reset conversation button (✻)

.chat-messages               # Scrollable message container
.chat-message-wrapper        # Message + suggestions
.chat-empty-state            # Empty state display
.chat-input-area             # Fixed bottom input
.chat-input                  # Textarea element
.chat-send-btn               # Send button

.message                     # Message wrapper
.message--user               # User message styling
.message--bot                # Bot message styling
.message--emergency          # Emergency message (red border)
.message__avatar             # Bot avatar
.message__bubble             # Message bubble container
.message__text               # Message content
.message__text--html         # HTML formatted content

.quick-replies               # Container
.quick-replies__chip         # Individual suggestion button

.typing-indicator            # 3 animated dots
.typing-indicator__dot       # Individual dot
```

## Testing the Chatbot

### Test Case 1: Respiratory Symptom
1. Open `/chat` route
2. Type: "I have a cough and sore throat"
3. Expected: Respiratory guidance with self-care tips

### Test Case 2: Emergency
1. Type: "chest pain and trouble breathing"
2. Expected: Red alert message, emergency action buttons

### Test Case 3: Multiple Symptoms
1. Type: "stomach pain and nausea"
2. Expected: Gastrointestinal guidance

### Test Case 4: No Match
1. Type: "hello there"
2. Expected: Clarification request

### Test Case 5: Quick Replies
1. Wait for bot response
2. Click suggestion chips
3. Expected: Appropriate action (restart, more details, etc.)

### Test Case 6: Reset
1. Click reset button (↻) in header
2. Expected: Conversation restarts with greeting

## Modular Design for Future APIs

The chat engine is designed to be easily replaced with API calls:

### Current Implementation
```javascript
async function processUserMessage(userMessage, delayMs = 1000) {
  return new Promise((resolve) => {
    setTimeout(() => {
      const response = generateResponse(userMessage)
      resolve(response)
    }, delayMs)
  })
}
```

### Future API Implementation
```javascript
async function processUserMessage(userMessage, delayMs = 1000) {
  try {
    const response = await fetch(`${API_URL}/chat`, {
      method: 'POST',
      body: JSON.stringify({ message: userMessage, sessionId })
    })
    return await response.json()
  } catch (error) {
    return generateResponse(userMessage) // Fallback
  }
}
```

## Extending the Chat Engine

### Add New Symptom Category

1. Add to `SYMPTOM_KEYWORDS`:
```javascript
myCategory: {
  keywords: ['symptom1', 'symptom2', 'symptom3'],
  selfCares: [
    'Tip 1',
    'Tip 2',
    'Tip 3',
    'Tip 4',
    'Tip 5'
  ],
  doctorType: 'Specialist Name',
  condition: 'Condition Name'
}
```

2. Keywords are automatically detected in `detectSymptomCategory()`

### Add Emergency Keywords

1. Add string to `EMERGENCY_KEYWORDS` array:
```javascript
EMERGENCY_KEYWORDS = [
  'existing keywords...',
  'new_emergency_keyword'
]
```

2. Automatically triggers emergency response

### Customize Messages

Edit constants in `chatEngine.js`:
- `GREETING_MESSAGE` - Initial greeting
- `EMERGENCY_RESPONSE` - Emergency alert text
- `MEDICAL_DISCLAIMER` - Footer disclaimer
- `FOLLOW_UP_SUGGESTIONS` - Default quick replies

## Performance Considerations

### Bundle Size
- Chat engine: ~4KB minified
- Components: ~2KB total
- Total chat feature: ~6KB

### Runtime Performance
- Keyword matching: O(n*m) where n = categories, m = keywords
- Typical response: <100ms
- With delay simulation: 1000ms (configurable)

### Memory
- Messages stored in React state
- No server-side persistence in Phase 1
- Session ends when user closes app

## Accessibility

✓ ARIA labels on all buttons
✓ Semantic HTML (nav, main, section)
✓ Focus visible states
✓ Keyboard navigation (Enter to send)
✓ Reduced motion support
✓ Color contrast compliance
✓ Screen reader friendly

## Browser Support

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- iOS Safari 12+
- Android Chrome 51+

## Known Limitations

- Phase 1: Rule-based only (no ML)
- Keywords are substring-matched (case-insensitive)
- Single symptom per response
- No conversation context memory
- No multi-turn dialogues in current version
- Medical disclaimer required on all responses

## Phase 3: Rasa AI Integration

When integrating Rasa AI:

1. Replace `processUserMessage()` with API call to Rasa server
2. Maintain same response object structure
3. Add NLU entity extraction
4. Enable context-aware conversation
5. Support turn-by-turn dialogue
6. Add confidence scores for ambiguous inputs
7. Implement conversation analytics

Example integration point:
```javascript
async function processUserMessage(userMessage) {
  const rasaResponse = await fetch('http://rasa-server:5005/webhooks/rest/webhook', {
    method: 'POST',
    body: JSON.stringify({ message: userMessage })
  })
  // Transform Rasa response to MediGuide format
  return transformRasaResponse(await rasaResponse.json())
}
```

## Troubleshooting

### Symptom Not Detected
- Check keyword spelling in `SYMPTOM_KEYWORDS`
- Keywords are case-insensitive (converted to lowercase)
- Multiple words work (e.g., "sore throat")
- Punctuation is not removed (add variants if needed)

### Quick Replies Not Showing
- Check `response.suggestions` is not null
- Verify `onSelect` callback in QuickReplies component
- Ensure `currentSuggestions` state is updated

### Typing Indicator Not Showing
- Check `isLoading` state is true
- Verify `<TypingIndicator />` component is rendered
- Confirm animation CSS is loaded

### HTML Not Rendering
- Check `isHTML: true` in message object
- Verify HTML string has no XSS attack vectors
- Use `dangerouslySetInnerHTML` only for trusted content

## Resources

- [React Hooks Documentation](https://react.dev/reference/react)
- [Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [WCAG Accessibility Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)

---

**MediGuide Chatbot v1.0** | Last Updated: March 21, 2026
