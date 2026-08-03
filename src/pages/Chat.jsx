import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Send, MessageCircle, RotateCcw, ShieldCheck } from 'lucide-react'
import Message from '../components/Message'
import TypingIndicator from '../components/TypingIndicator'
import { sendMessageToAPI } from '../services/chatEngine'
import config from '../config'
import './pages.css'

/**
 * Chat/Chatbot page component
 * ML-powered chatbot interface with symptom detection and guidance
 * Features:
 * - Scrollable message history
 * - Fixed input at bottom (mobile-first)
 * - Typing indicator while bot processes
 * - Quick reply suggestion chips
 * - Emergency detection with urgent messaging
 * - Calls Flask backend for NLP-powered symptom analysis
 */

const GREETING_MESSAGE =
  "Hello! I'm OrthoGuide, your orthopedic health assistant. " +
  'I can help with joint pain, muscle strain, swelling, injuries, bone discomfort, and back or neck pain.\n\n' +
  'Tell me what orthopedic symptom you are experiencing today.'

const INITIAL_STATE = { stage: 'ASK_SYMPTOMS' }
const CHAT_CONSENT_KEY = 'orthoguide_chat_privacy_consent_v1'
const BACKEND_WAKE_TIMEOUT = 65000

function Chat() {
  // State management
  const [messageList, setMessageList] = useState([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [chips, setChips] = useState(null)
  const [conversationState, setConversationState] = useState({ ...INITIAL_STATE })
  const [serverOnline, setServerOnline] = useState(null)
  const [hasChatConsent, setHasChatConsent] = useState(
    () => window.localStorage.getItem(CHAT_CONSENT_KEY) === 'accepted',
  )
  const messagesEndRef = useRef(null)
  const navigate = useNavigate()

  // Check if Flask backend is reachable
  useEffect(() => {
    const checkServer = async () => {
      try {
        const res = await fetch(`${config.API_URL}/api/health`, {
          signal: AbortSignal.timeout(BACKEND_WAKE_TIMEOUT),
        })
        setServerOnline(res.ok)
      } catch {
        setServerOnline(false)
      }
    }
    checkServer()
  }, [])

  // Initialize chat on component mount
  useEffect(() => {
    if (!hasChatConsent) return

    const initialMessage = {
      id: Date.now(),
      type: 'bot',
      content: GREETING_MESSAGE,
      timestamp: new Date(),
      isHTML: false
    }
    setMessageList([initialMessage])
  }, [hasChatConsent])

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
    setChips(null)
    setIsLoading(true)

    try {
      const result = await sendMessageToAPI(messageText, conversationState)

      const botMessage = {
        id: Date.now() + 1,
        type: 'bot',
        content: result.botReply,
        timestamp: new Date(),
        isHTML: true
      }

      setConversationState(result.newState)
      setMessageList((prev) => [...prev, botMessage])
      setChips(result.showChips)

      // Auto-navigate if the response includes a navigateTo path
      if (result.navigateTo) {
        setTimeout(() => {
          navigate(result.navigateTo)
        }, 1200)
      }
    } catch (error) {
      console.error('Chat error:', error)
      const errorMessage = {
        id: Date.now() + 1,
        type: 'bot',
        content:
          'Sorry, I encountered an error processing your orthopedic symptom. Please try again.',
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
  const handleChipClick = (label) => {
    handleSendMessage(label.toLowerCase())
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
    setConversationState({ ...INITIAL_STATE })
    const initialMessage = {
      id: Date.now(),
      type: 'bot',
      content: GREETING_MESSAGE,
      timestamp: new Date(),
      isHTML: false
    }
    setMessageList([initialMessage])
    setChips(null)
    setInput('')
    setIsLoading(false)
  }

  const handleAcceptChatConsent = () => {
    window.localStorage.setItem(CHAT_CONSENT_KEY, 'accepted')
    setHasChatConsent(true)
  }

  const showChips = chips && chips.length > 0 && !isLoading

  return (
    <div className="chat-layout" style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      maxHeight: '100%',
      overflow: 'hidden',
      position: 'relative',
    }}>
      {/* Chat Header */}
      <div className="chat-header" style={{ flexShrink: 0 }}>
        <div className="chat-header__icon">
          <MessageCircle size={24} />
        </div>
        <h1 className="chat-header__title">Orthopedic Chatbot</h1>
        <button
          className="chat-header__reset"
          onClick={handleReset}
          aria-label="Reset conversation"
          title="Start new conversation"
        >
          <RotateCcw size={20} />
        </button>
      </div>

      {serverOnline === null && (
        <div style={{
          flexShrink: 0,
          background: '#eff6ff',
          color: '#1e40af',
          padding: '6px 16px',
          textAlign: 'center',
          fontSize: '12px',
          borderBottom: '1px solid #bfdbfe',
        }}>
          Starting the orthopedic NLP service...
        </div>
      )}

      {serverOnline === false && (
        <div style={{
          flexShrink: 0,
          background: '#fef3c7',
          color: '#92400e',
          padding: '6px 16px',
          textAlign: 'center',
          fontSize: '12px',
          borderBottom: '1px solid #fde68a',
        }}>
          Running in basic orthopedic mode. Backend NLP is offline.
        </div>
      )}

      {/* Messages Container — fills remaining space, ONLY this scrolls */}
      <div className="chat-message-list" style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
        WebkitOverflowScrolling: 'touch',
        padding: '12px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--spacing-3)',
        background: 'var(--color-bg-secondary)',
      }}>
        {!hasChatConsent ? (
          <section className="chat-consent-panel">
            <div className="chat-consent-panel__icon">
              <ShieldCheck size={26} />
            </div>
            <h2>Privacy consent before chat</h2>
            <p>
              OrthoGuide will process the symptom text you type to provide
              general, non-diagnostic orthopedic guidance. Do not include
              passwords, ID numbers, or details you do not want processed.
            </p>
            <p>
              The chatbot is not a medical diagnosis or emergency service. For
              severe symptoms, injury, numbness, weakness, fever, or loss of
              bladder or bowel control, seek urgent in-person care.
            </p>
            <button type="button" onClick={handleAcceptChatConsent}>
              I understand and consent
            </button>
          </section>
        ) : messageList.length === 0 ? (
          <div className="chat-empty-state">
            <MessageCircle size={48} />
            <p>Start a conversation about orthopedic symptoms</p>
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
            </div>
          ))
        )}

        {/* Typing Indicator */}
        {isLoading && (
          <div className="chat-message-wrapper">
            <div className="message message--bot">
              <div className="message__avatar">
                <div className="avatar">
                  <span className="avatar__icon">&#x1f916;</span>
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

      {/* Bottom section — chips + input — NEVER covered by nav */}
      <div className="chat-composer" style={{
        flexShrink: 0,
        backgroundColor: 'white',
        borderTop: '1px solid #e5e7eb',
        padding: '8px 12px',
        paddingBottom: '12px',
      }}>
        {/* Quick reply chips */}
        {showChips && (
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '8px',
          }}>
            {chips.map((label) => (
              <button
                key={label}
                className="chat-chip-btn"
                onClick={() => handleChipClick(label)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Text input row — always visible */}
        <div style={{
          display: 'flex',
          gap: '8px',
          alignItems: 'flex-end',
        }}>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Describe orthopedic symptoms..."
            className="chat-input"
            rows={1}
            aria-label="Message input"
            disabled={isLoading || !hasChatConsent}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: '20px',
              border: '1.5px solid #e5e7eb',
              fontSize: '14px',
              outline: 'none',
              resize: 'none',
              fontFamily: 'inherit',
              lineHeight: '1.4',
              maxHeight: '80px',
              overflowY: 'auto',
            }}
          />
          <button
            onClick={() => handleSendMessage()}
            className="chat-send-btn"
            aria-label="Send message"
            disabled={!input.trim() || isLoading || !hasChatConsent}
          >
            <Send size={20} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default Chat
