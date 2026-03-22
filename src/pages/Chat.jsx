import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Send, MessageCircle, RotateCcw } from 'lucide-react'
import Message from '../components/Message'
import TypingIndicator from '../components/TypingIndicator'
import QuickReplies from '../components/QuickReplies'
import { chatEngine } from '../services/chatEngine'
import { STATES } from '../services/conversationManager'
import './pages.css'

/**
 * Chat/Chatbot page component
 * Rule-based chatbot interface with symptom detection and guidance
 * Features:
 * - Scrollable message history
 * - Fixed input at bottom (mobile-first)
 * - Typing indicator while bot processes
 * - Quick reply suggestion chips
 * - Emergency detection with urgent messaging
 * - Integration with chatEngine for symptom analysis
 */
function Chat() {
  // State management
  const [messageList, setMessageList] = useState([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [currentSuggestions, setCurrentSuggestions] = useState([])
  const [conversationState, setConversationState] = useState(chatEngine.initializeConversation())
  const [lastBotPrompt, setLastBotPrompt] = useState('')
  const messagesEndRef = useRef(null)
  const [sessionId] = useState(() => `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`)
  const navigate = useNavigate()

  // Initialize chat on component mount
  useEffect(() => {
    const initialMessage = {
      id: Date.now(),
      type: 'bot',
      content: chatEngine.GREETING_MESSAGE,
      timestamp: new Date(),
      isHTML: false
    }
    setMessageList([initialMessage])
    setCurrentSuggestions(chatEngine.FOLLOW_UP_SUGGESTIONS)
  }, [])

  // Auto-scroll to latest message
  useEffect(() => {
    scrollToBottom()
  }, [messageList, isLoading])

  /**
   * Scroll to bottom of message list
   */
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  /**
   * Handle sending a user message
   */
  const handleSendMessage = async (overrideText) => {
    const messageText = overrideText || input
    if (!messageText.trim()) return

    // Add user message to list
    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: messageText,
      timestamp: new Date(),
      isHTML: false
    }

    setMessageList((prev) => [...prev, userMessage])
    setInput('')
    setCurrentSuggestions([])
    setIsLoading(true)

    const normalizedInput = messageText.trim().toLowerCase()
    const acknowledgeMapPrompt =
      lastBotPrompt &&
      lastBotPrompt.toLowerCase().includes('show you hospitals and clinics in your area on the map')

    if (
      acknowledgeMapPrompt &&
      ['yes', 'y', 'sure', 'ok', 'okay'].includes(normalizedInput)
    ) {
      // Redirect to map if user confirms after facility prompt
      setMessageList((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          type: 'bot',
          content: 'Sure! Redirecting you to the map now…',
          timestamp: new Date(),
          isHTML: false
        }
      ])
      setIsLoading(false)
      navigate('/map?category=hospital')
      return
    }

    try {
      // Process message through new NLP-based chat engine pipeline
      const { botReply, updatedState, entities } = await chatEngine.sendMessage(messageText, conversationState)

      const botMessage = {
        id: Date.now() + 1,
        type: 'bot',
        content: botReply.message,
        timestamp: new Date(),
        isHTML: true,
        suggestions: botReply.suggestions || [],
        isEmergency: botReply.isEmergency,
        confidence: botReply.confidence,
        entities
      }

      setConversationState(updatedState)
      setMessageList((prev) => [...prev, botMessage])
      setCurrentSuggestions(botReply.suggestions || [])
      setLastBotPrompt(botMessage.content)

      if (botReply.mapRedirect) {
        setIsLoading(false)
        navigate('/map')
        return
      }
    } catch (error) {
      console.error('Chat error:', error)
      const errorMessage = {
        id: Date.now() + 1,
        type: 'bot',
        content:
          'Sorry, I encountered an error processing your message. Please try again.',
        timestamp: new Date(),
        isHTML: false
      }
      setMessageList((prev) => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Handle quick reply selection
   */
  const handleQuickReply = (suggestion) => {
    switch (suggestion.action) {
      case 'more_details':
        setInput('Tell me more about your symptoms')
        setTimeout(() => {
          document.querySelector('.chat-input')?.focus()
        }, 100)
        break
      case 'find_clinic':
        navigate('/map?category=clinic')
        break
      case 'show_map':
        navigate('/map')
        break
      case 'restart': {
        // Reset conversation fully including state
        const freshState = chatEngine.initializeConversation()
        freshState.state = 'ASK_SYMPTOMS'
        setConversationState(freshState)
        setCurrentSuggestions([])
        setInput('')
        const restartMsg = {
          id: Date.now(),
          type: 'bot',
          content: chatEngine.GREETING_MESSAGE,
          timestamp: new Date(),
          isHTML: false
        }
        setMessageList([restartMsg])
        setCurrentSuggestions(chatEngine.FOLLOW_UP_SUGGESTIONS)
        break
      }
      case 'find_hospital':
        navigate('/map?category=hospital')
        break
      case 'call_emergency':
        // In real app, could integrate with phone dialer
        alert(
          'In an emergency, please call 911 (or your local emergency number) immediately.'
        )
        break
      default:
        setInput(suggestion.text)
    }
  }

  /**
   * Handle keyboard input
   */
  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  /**
   * Reset entire conversation
   */
  const handleReset = () => {
    const freshState = chatEngine.initializeConversation()
    freshState.state = 'ASK_SYMPTOMS'
    setConversationState(freshState)
    const initialMessage = {
      id: Date.now(),
      type: 'bot',
      content: chatEngine.GREETING_MESSAGE,
      timestamp: new Date(),
      isHTML: false
    }
    setMessageList([initialMessage])
    setCurrentSuggestions(chatEngine.FOLLOW_UP_SUGGESTIONS)
    setInput('')
    setIsLoading(false)
  }

  // Determine if we should show chips instead of text input
  const showSeverityChips = conversationState.state === STATES.CLARIFY_SEVERITY && !isLoading
  const showDurationChips = conversationState.state === STATES.CLARIFY_DURATION && !isLoading
  const showChips = showSeverityChips || showDurationChips

  return (
    <div className="page page--chat">
      {/* Chat Header */}
      <div className="chat-header">
        <div className="chat-header__icon">
          <MessageCircle size={24} />
        </div>
        <h1 className="chat-header__title">Symptom Checker</h1>
        <button
          className="chat-header__reset"
          onClick={handleReset}
          aria-label="Reset conversation"
          title="Start new conversation"
        >
          <RotateCcw size={20} />
        </button>
      </div>

      {/* Messages Container */}
      <div className="chat-messages">
        {messageList.length === 0 ? (
          <div className="chat-empty-state">
            <MessageCircle size={48} />
            <p>Start a conversation about your symptoms</p>
          </div>
        ) : (
          messageList.map((message) => (
            <div key={message.id} className="chat-message-wrapper">
              <Message
                type={message.type}
                content={message.content}
                timestamp={message.timestamp}
                isHTML={message.isHTML}
                isEmergency={message.isEmergency}
              />
              {message.entities && message.type === 'bot' && (
                <div className="entity-tags">
                  {message.entities.symptoms?.length > 0 && (
                    <span className="entity-chip">🏷 Symptom: {message.entities.symptoms.join(', ')}</span>
                  )}
                  {message.entities.severity && (
                    <span className="entity-chip">🔥 Severity: {message.entities.severity}</span>
                  )}
                  {message.entities.duration && (
                    <span className="entity-chip">⏱ Duration: {message.entities.duration}</span>
                  )}
                  {message.entities.bodyParts?.length > 0 && (
                    <span className="entity-chip">🦴 Body part: {message.entities.bodyParts.join(', ')}</span>
                  )}
                </div>
              )}
              {import.meta.env.DEV && message.type === 'bot' && message.confidence != null && (
                <div className="confidence-bar">
                  <div className="confidence-bar__fill" style={{ width: `${Math.min(message.confidence * 100, 100)}%` }} />
                  <span className="confidence-label">
                    Confidence: {message.confidence === 0 ? '—' : `~${Math.round(message.confidence * 10) * 10}%`}
                  </span>
                </div>
              )}
              {message.suggestions && !isLoading && (
                <QuickReplies
                  suggestions={message.suggestions}
                  onSelect={handleQuickReply}
                  disabled={isLoading}
                />
              )}
            </div>
          ))
        )}

        {/* Typing Indicator */}
        {isLoading && (
          <div className="chat-message-wrapper">
            <div className="message message--bot">
              <div className="message__avatar">
                <div className="avatar">
                  <span className="avatar__icon">🤖</span>
                </div>
              </div>
              <div className="message__bubble">
                <TypingIndicator />
              </div>
            </div>
          </div>
        )}

        {/* Scroll anchor */}
        <div ref={messagesEndRef} />
      </div>

      {/* Chip-based input for severity */}
      {showSeverityChips && (
        <div className="chat-chips-area">
          <span className="chat-chips-area__label">Select severity:</span>
          <div className="chat-chips-area__buttons">
            {['Mild', 'Moderate', 'Severe'].map((label) => (
              <button
                key={label}
                className="chat-chip-btn"
                onClick={() => handleSendMessage(label.toLowerCase())}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Chip-based input for duration */}
      {showDurationChips && (
        <div className="chat-chips-area">
          <span className="chat-chips-area__label">Select duration:</span>
          <div className="chat-chips-area__buttons">
            {['Less than a day', 'A few days', 'A week or more'].map((label) => (
              <button
                key={label}
                className="chat-chip-btn"
                onClick={() => handleSendMessage(label.toLowerCase())}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Area — hidden when chips are shown */}
      {!showChips && (
        <div className="chat-input-area">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Describe your symptoms..."
            className="chat-input"
            rows="3"
            aria-label="Message input"
            disabled={isLoading}
          />
          <button
            onClick={handleSendMessage}
            className="chat-send-btn"
            aria-label="Send message"
            disabled={!input.trim() || isLoading}
          >
            <Send size={20} />
          </button>
        </div>
      )}
    </div>
  )
}

export default Chat
