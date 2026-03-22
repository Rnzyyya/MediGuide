# MediGuide Chatbot - Test Scenarios

Complete test scenarios to validate all chatbot functionality.

## Test Environment Setup

1. **Start Dev Server**: `npm run dev`
2. **Navigate to**: http://localhost:5173/chat
3. **Open DevTools**: F12 (for console debugging)

## Test Scenarios

### Scenario 1: Respiratory Symptoms

**Objective**: Verify respiratory symptom detection and guidance

**Steps**:
1. Send message: "I've had a cough for 3 days"
2. Expected: Bot identifies respiratory issue
3. Verify response contains:
   - ✓ "Symptom: Respiratory Issue"
   - ✓ One self-care tip from [stay hydrated, rest, humidifier, salt water, honey]
   - ✓ "Recommended Doctor: General Practitioner or ENT Specialist"
   - ✓ Medical disclaimer footer
4. Verify quick reply chips appear: "Tell me more", "Find nearby clinic", "Start over"

**Pass Criteria**:
- Response appears within 1 second
- Text formatting is correct (bold headers)
- Typing indicator shows during processing
- Quick replies are clickable
- Medical disclaimer is present

---

### Scenario 2: Emergency Detection

**Objective**: Verify emergency alert system triggers correctly

**Steps**:
1. Send message: "I have severe chest pain and can't breathe"
2. Expected: Red alert message appears
3. Verify message contains:
   - ✓ "🚨 This sounds serious"
   - ✓ "clinical services call"
   - ✓ Red border/background styling
4. Verify quick replies: "Find nearest hospital", "Call emergency (911)"
5. Click "Call emergency" - should show alert with emergency number

**Pass Criteria**:
- Emergency message appears immediately (should NOT have 1s delay)
- Styling is visually distinct (red border)
- Emergency buttons appear
- Alert is actually displayed

---

### Scenario 3: Gastrointestinal Symptoms

**Objective**: Test GI category detection

**Steps**:
1. Send: "I have nausea and stomach cramps"
2. Expected: Gastrointestinal guidance
3. Verify includes:
   - ✓ "Symptom: Gastrointestinal Issue"
   - ✓ Self-care tip about bland foods, hydration, or rest
   - ✓ "Recommended Doctor: General Practitioner or Gastroenterologist"

**Pass Criteria**:
- Correct symptom category identified
- All response sections present
- Formatting applies correctly

---

### Scenario 4: Neurological Symptoms

**Objective**: Test neurological category

**Steps**:
1. Send: "I'm experiencing a terrible headache and dizziness"
2. Verify response mentions:
   - ✓ "Neurological Issue"
   - ✓ Self-care about dark rooms, compresses, or relaxation
   - ✓ "Neurologist" in doctor recommendation

**Pass Criteria**:
- Correct category detected
- Accurate doctor recommendation

---

### Scenario 5: Mental Health Symptoms

**Objective**: Test mental health category

**Steps**:
1. Send: "I've been feeling anxious and stressed lately"
2. Verify:
   - ✓ "Mental Health Concern" identified
   - ✓ Self-care about meditation, exercise, or sleep
   - ✓ "Psychiatrist or Psychologist" recommended

**Pass Criteria**:
- Mental health category triggers
- Appropriate recommendations provided

---

### Scenario 6: Skin Conditions

**Objective**: Test skin category

**Steps**:
1. Send: "I have an itchy rash on my arms"
2. Verify:
   - ✓ "Skin Condition" detected
   - ✓ Self-care about cleanliness, moisturizer, or avoiding triggers
   - ✓ "Dermatologist" mentioned

**Pass Criteria**:
- Skin category triggers correctly
- Doctor specialization mentioned

---

### Scenario 7: Fever/Infection

**Objective**: Test fever and infection category

**Steps**:
1. Send: "I have a fever and feel generally unwell"
2. Verify:
   - ✓ "Fever or Infection" detected
   - ✓ Self-care about monitoring, hydration, rest
   - ✓ "General Practitioner" recommended

**Pass Criteria**:
- Fever category triggers
- Appropriate guidance provided

---

### Scenario 8: Musculoskeletal Pain

**Objective**: Test joint and muscle category

**Steps**:
1. Send: "My back hurts and I have joint pain"
2. Verify:
   - ✓ "Musculoskeletal Issue" detected
   - ✓ Self-care about ice/heat, rest, compression
   - ✓ "Orthopedist or Physical Therapist" recommended

**Pass Criteria**:
- Musculoskeletal category identified
- Specialist recommendation included

---

### Scenario 9: No Symptom Match

**Objective**: Verify clarification request for ambiguous input

**Steps**:
1. Send: "hello there how are you"
2. Expected: Bot requests clarification
3. Verify message says:
   - ✓ "I didn't quite catch"
   - ✓ Asks to describe symptoms more specifically
   - ✓ Provides examples (pain, fever, cough, nausea)

**Pass Criteria**:
- Clarification message appears
- Suggests being more specific
- Quick replies still functional

---

### Scenario 10: Quick Reply - "Tell me more"

**Objective**: Test "Tell me more" quick reply functionality

**Steps**:
1. Receive bot response with quick replies
2. Click "Tell me more" button
3. Expected: Input field is pre-populated or focused
4. Typing becomes possible for more detail

**Pass Criteria**:
- Button is clickable
- Input properly responds
- Focus state is visual

---

### Scenario 11: Quick Reply - "Find nearby clinic"

**Objective**: Test navigation/action from quick reply

**Steps**:
1. After symptom response, click "Find nearby clinic"
2. Expected: Message sent with "I need to find a nearby clinic"
3. Bot responds with facility guidance

**Pass Criteria**:
- Message is sent automatically
- Bot processes the request
- Quick reply functionality works end-to-end

---

### Scenario 12: Quick Reply - "Start over"

**Objective**: Verify conversation reset

**Steps**:
1. Have several messages in conversation
2. Click "Start over" quick reply
3. Expected: All messages cleared
4. Initial greeting appears
5. Original quick replies show again

**Pass Criteria**:
- All previous messages gone
- Greeting message appears
- Fresh conversation state
- Suggestions reset

---

### Scenario 13: Reset Button in Header

**Objective**: Test reset button (↻) in chat header

**Steps**:
1. Have conversation with multiple messages
2. Click reset button (↻) in top-right of header
3. Expected: Same behavior as "Start over" quick reply
4. Conversation resets completely

**Pass Criteria**:
- Button is visible and clickable
- Conversation fully resets
- Same as quick reply "Start over"

---

### Scenario 14: Typing Indicator

**Objective**: Verify typing indicator animation

**Steps**:
1. Send any message
2. Observe 3 animated dots in message area
3. Dots animate bouncing up and down
4. After ~1 second, bot response replaces indicator

**Pass Criteria**:
- Indicator appears immediately
- Animation is smooth
- Appears for ~1 second
- Indicates "bot is processing"

---

### Scenario 15: Message History

**Objective**: Test message list maintains proper state

**Steps**:
1. Send 5 different messages
2. Scroll up/down in message list
3. All previous messages visible
4. New messages append to bottom

**Pass Criteria**:
- All messages remain visible
- Scrolling works smoothly
- Order is correct (oldest to newest)
- No message duplicates

---

### Scenario 16: Auto-Scroll

**Objective**: Verify auto-scroll to latest message

**Steps**:
1. Scroll to top of message list
2. Send a new message
3. Expected: Automatically scrolls to show new message
4. No need to manually scroll

**Pass Criteria**:
- Auto-scroll works smoothly
- New messages always visible
- Scroll position updated in real-time

---

### Scenario 17: Text Input Behavior

**Objective**: Test message input field

**Steps**:
1. Click chat input textarea
2. Type message with multiple lines
3. Press Enter+Shift = new line
4. Press Enter (alone) = send message
5. After send, input clears

**Pass Criteria**:
- Focus works on click
- Multi-line input possible
- Enter sends message
- Shift+Enter adds line
- Input clears after send

---

### Scenario 18: Send Button States

**Objective**: Test send button enable/disable states

**Steps**:
1. When input is empty: button is disabled (grayed out)
2. As you type: button becomes enabled (color)
3. After sending: button disabled while bot processes
4. Once response arrives: button enabled again

**Pass Criteria**:
- Button visual state matches functionality
- Disabled state prevents clicks
- Immediate state feedback on typing

---

### Scenario 19: Responsive Design - Mobile

**Objective**: Test mobile layout (≤480px)

**Steps**:
1. Open DevTools (F12)
2. Toggle device toolbar (Ctrl+Shift+M)
3. Select iPhone SE or similar
4. Verify:
   - Messages max-width: 88% of screen
   - Input area fits without scrolling horizontally
   - Font sizes readable
   - Buttons are finger-sized (40px+)
   - No horizontal scrollbar

**Pass Criteria**:
- Layout is fully responsive
- Touch targets are appropriate
- Text is readable
- No layout breaks

---

### Scenario 20: Responsive Design - Desktop

**Objective**: Test desktop layout (≥1024px)

**Steps**:
1. On desktop monitor (1920px+)
2. Open http://localhost:5173/chat
3. Chat container should be:
   - Max-width: 480px
   - Centered horizontally
   - Has visible left/right borders
   - Has box shadow

**Pass Criteria**:
- Desktop layout is centered
- Max-width enforced
- Visual framing applied
- Professional appearance

---

### Scenario 21: HTML Rendering

**Objective**: Verify HTML formatting in bot responses

**Steps**:
1. Send symptom that triggers formatted response
2. Verify visual styling:
   - ✓ Section headers (Symptom, Self-Care, Doctor) are bold
   - ✓ Section headers appear on new lines
   - ✓ Self-care tips are clear and readable
   - ✓ Medical disclaimer is clearly visible

**Pass Criteria**:
- HTML renders correctly
- Formatting improves readability
- No HTML tags visible
- Professional appearance

---

### Scenario 22: Medical Disclaimer

**Objective**: Verify disclaimer appears in all responses

**Steps**:
1. Send 5 different symptoms
2. For EACH response, verify:
   - ✓ "Important:" disclaimer visible
   - ✓ "This is not a medical diagnosis"
   - ✓ "Please consult a licensed healthcare professional"
3. Verify emergency responses do NOT have disclaimer (only urgent action)

**Pass Criteria**:
- Disclaimer in 100% of non-emergency responses
- Not in emergency messages
- Consistent format and wording
- Legally appropriate

---

### Scenario 23: Multiple Keyword Overlap

**Objective**: Test behavior when message matches multiple categories

**Steps**:
1. Send: "I have a headache and nausea"
2. Bot detects first match (could be neurological or GI)
3. Response is appropriate for detected category

**Pass Criteria**:
- Bot returns valid response
- One category is selected
- Response is coherent
- No errors

---

### Scenario 24: Emoji and Special Characters

**Objective**: Test edge cases with special input

**Steps**:
1. Send message with emoji: "😷 I feel sick"
2. Send message with numbers: "I have 102°F fever"
3. Send message with punctuation: "Help! It hurts!!"
4. All should be processed normally

**Pass Criteria**:
- No crashes or errors
- Emoji processed correctly
- Numbers handled properly
- Punctuation doesn't break matching

---

### Scenario 25: Long Messages

**Objective**: Test handling of long user input

**Steps**:
1. Type a very long symptom description (500+ characters)
2. Send the message
3. Long message appears in chat bubble
4. Bot still responds appropriately

**Pass Criteria**:
- Long messages wrap properly
- Bubble size adjusts
- No text overflow
- Bot processes full message

---

### Scenario 26: Keyboard Navigation

**Objective**: Test keyboard-only usage

**Steps**:
1. Don't use mouse at all
2. Tab through interface elements
3. Tab to input field (visible focus)
4. Type message
5. Press Enter to send
6. Tab to quick reply buttons
7. Press Enter to activate suggestion

**Pass Criteria**:
- All elements are tab-accessible
- Focus is always visible
- Enter key sends messages
- Buttons respond to Enter key press

---

### Scenario 27: Window Resize

**Objective**: Test behavior on window resize

**Steps**:
1. Open chat in responsive size
2. Resize browser window larger/smaller
3. Chat layout should adapt smoothly
4. Messages should reflow
5. No broken layout

**Pass Criteria**:
- Layout is responsive
- Smooth transition
- No jumping or flickering
- Professional appearance at all sizes

---

### Scenario 28: Multiple Rapid Messages

**Objective**: Stress test with rapid input

**Steps**:
1. Send 3 messages very quickly in succession
2. Each should queue and process in order
3. Typing indicators should show correctly

**Pass Criteria**:
- No messages lost
- Order maintained
- No UI glitches
- Responsive throughout

---

### Scenario 29: Build and Preview

**Objective**: Test production build

**Steps**:
1. Run: `npm run build`
2. Run: `npm run preview`
3. Open http://localhost:4173/chat
4. Verify all chatbot features work in production build
5. Check performance (instant responses)

**Pass Criteria**:
- Build completes without errors
- All features functional
- Fast response times
- Professional appearance

---

### Scenario 30: Console Errors

**Objective**: Verify no console errors

**Steps**:
1. Open DevTools Console tab
2. Perform all previous test scenarios
3. Verify no red error messages

**Pass Criteria**:
- No JavaScript errors
- No console warnings about React
- Clean console output
- Production-ready code

---

## Test Summary Checklist

After running all scenarios:

- [ ] All 7 symptom categories detected correctly
- [ ] Emergency keywords trigger alert properly
- [ ] Quick replies functional and clickable
- [ ] Reset functionality works
- [ ] Typing indicator visible
- [ ] Messages display correctly
- [ ] Mobile layout responsive
- [ ] Desktop layout centered
- [ ] HTML formatting working
- [ ] Medical disclaimer persistent
- [ ] Keyboard navigation functional
- [ ] No console errors
- [ ] Production build works
- [ ] Performance is acceptable

## Performance Metrics

Track these during testing:

| Metric | Expected | Actual |
|--------|----------|--------|
| Initial load | <3s | ___ |
| Bot response | 1s + delay | ___ |
| Message render | <100ms | ___ |
| Typing indicator | Visible | ___ |
| Scroll smoothness | 60fps | ___ |
| Button responsiveness | Instant | ___ |

## Bug Report Template

If issues are found, use this template:

```
**Title**: [Brief description]

**Scenario**: [Which test scenario failed]

**Steps**:
1. [Step 1]
2. [Step 2]
3. [Step 3]

**Expected**: [What should happen]

**Actual**: [What actually happened]

**Browser**: [Chrome, Firefox, Safari, etc.]

**Device**: [Desktop, iPad, iPhone, etc.]

**Console Error**: [Any error messages]
```

---

**MediGuide Chatbot Test Suite** | Version 1.0 | March 21, 2026
