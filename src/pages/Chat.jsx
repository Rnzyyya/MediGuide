import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Send, MessageCircle, RotateCcw, ShieldCheck } from 'lucide-react'
import Message from '../components/Message'
import TypingIndicator from '../components/TypingIndicator'
import ChatBookingReviewDialog from '../components/ChatBookingReviewDialog'
import ChatAssessmentFeedback from '../components/ChatAssessmentFeedback'
import PrivacyDialog from '../components/PrivacyDialog'
import { consentStorage, hasChatConsent as readChatConsent, rememberChatConsent, forgetChatConsent } from '../services/chatPrivacy'
import { sendMessageToAPI } from '../services/chatEngine'
import { createAppointmentPrefill, createChatBookingDraft } from '../services/chatBookingHandoff'
import { chatDestinationLabel } from '../services/chatBookingCopy'
import { createChatFeedbackContext } from '../services/chatFeedback'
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
const BACKEND_WAKE_TIMEOUT = 65000

function Chat() {
  // State management
  const [messageList, setMessageList] = useState([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [language, setLanguage] = useState('')
  const [chips, setChips] = useState(null)
  const [conversationState, setConversationState] = useState({ ...INITIAL_STATE })
  const [bookingDraft, setBookingDraft] = useState(null)
  const [announcement, setAnnouncement] = useState(null)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [hasChatConsent, setHasChatConsent] = useState(
    () => readChatConsent(consentStorage(window)),
  )
  const requestVersion = useRef(0)
  const requestAbort = useRef(null)
  const pendingRef = useRef(false)
  const nearBottomRef = useRef(true)
  const inputRef = useRef(null)
  const messageListRef = useRef(null)
  const focusAfterConsentRef = useRef(false)
  const navigate = useNavigate()

  // Wake the optional hosted NLP service without blocking the local chat experience.
  useEffect(() => {
    if (!hasChatConsent) return
    fetch(`${config.API_URL}/api/health`, {
      signal: AbortSignal.timeout(BACKEND_WAKE_TIMEOUT),
    }).catch(() => {})
  }, [hasChatConsent])

  useEffect(() => () => {
    requestVersion.current += 1
    requestAbort.current?.abort()
  }, [])

  useEffect(() => {
    if (hasChatConsent && focusAfterConsentRef.current) {
      focusAfterConsentRef.current = false
      inputRef.current?.focus({ preventScroll: true })
    }
  }, [hasChatConsent])

  // Announce only the latest reply, excluding timestamps and collapsed guidance.
  useEffect(() => {
    const latest = messageList.at(-1)
    if (isLoading || latest?.type !== 'bot') {
      setAnnouncement(null)
      return
    }
    const content = messageListRef.current
      ?.querySelector(`[data-message-id="${latest.id}"] .message__text`)?.cloneNode(true)
    if (!content) return
    content.querySelectorAll('details:not([open])').forEach((details) => {
      details.replaceWith(details.querySelector('summary')?.textContent || '')
    })
    content.querySelectorAll('[hidden], [aria-hidden="true"]').forEach((node) => node.remove())
    content.querySelectorAll('p, dt, dd, li, summary, br').forEach((node) => node.append(' '))
    setAnnouncement({
      id: latest.id,
      text: content.textContent.replace(/\s+/g, ' ').trim(),
      language: latest.language === 'filipino' ? 'fil' : 'en',
      emergency: Boolean(latest.isEmergency),
    })
  }, [messageList, isLoading])

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto'
      inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 120)}px`
    }
  }, [input])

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
    setChips(['Knee pain', 'Masakit ang tuhod', 'Back pain'])
  }, [hasChatConsent])

  // Auto-scroll to latest message
  useEffect(() => {
    if (nearBottomRef.current) scrollToBottom()
  }, [messageList, isLoading])

  // Keep the latest reply visible on rotation or composer resize, unless reading history.
  useEffect(() => {
    const area = messageListRef.current
    if (!area) return
    const observer = new ResizeObserver(() => {
      if (nearBottomRef.current) area.scrollTo({ top: area.scrollHeight, behavior: 'instant' })
    })
    observer.observe(area)
    return () => observer.disconnect()
  }, [hasChatConsent])

  /**
   * Scroll to bottom of message list
   */
  const scrollToBottom = () => {
    const area = messageListRef.current
    if (!area) return
    area.scrollTo({
      top: area.scrollHeight,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }

  /**
   * Handle sending a user message
   */
  const handleSendMessage = async (overrideText) => {
    const messageText = overrideText || input
    if (!messageText.trim() || pendingRef.current || !hasChatConsent) return
    pendingRef.current = true
    const version = ++requestVersion.current
    const controller = new AbortController()
    requestAbort.current = controller
    nearBottomRef.current = true
    inputRef.current?.focus({ preventScroll: true })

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
      const state = { ...conversationState }
      if (language) state.preferred_language = language
      else delete state.preferred_language
      const result = await sendMessageToAPI(messageText, state, { signal: controller.signal })
      if (version !== requestVersion.current) return

      const botMessage = {
        id: Date.now() + 1,
        type: 'bot',
        content: result.botReply,
        timestamp: new Date(),
        isHTML: true,
        isEmergency: result.isEmergency,
        language: result.newState.language,
        navigateTo: ['/appointments', '/map'].includes(result.navigateTo) ? result.navigateTo : null,
        bookingDraft: result.navigateTo === '/appointments'
          ? createChatBookingDraft(result.newState)
          : null,
        feedbackContext: createChatFeedbackContext(
          result.newState,
          result.source,
          result.botReply,
        ),
      }

      setConversationState(result.newState)
      setLanguage(result.newState.preferred_language || '')
      setMessageList((prev) => [...prev, botMessage])
      setChips(result.showChips)

    } catch (error) {
      if (version !== requestVersion.current) return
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
      if (version === requestVersion.current) {
        requestAbort.current = null
        pendingRef.current = false
        setIsLoading(false)
      }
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
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  /**
   * Reset entire conversation
   */
  const handleReset = () => {
    requestVersion.current += 1
    requestAbort.current?.abort()
    requestAbort.current = null
    pendingRef.current = false
    nearBottomRef.current = true
    setConversationState({ ...INITIAL_STATE })
    const initialMessage = {
      id: Date.now(),
      type: 'bot',
      content: GREETING_MESSAGE,
      timestamp: new Date(),
      isHTML: false
    }
    setMessageList([initialMessage])
    setChips(['Knee pain', 'Masakit ang tuhod', 'Back pain'])
    setInput('')
    setIsLoading(false)
    setBookingDraft(null)
    inputRef.current?.focus({ preventScroll: true })
  }

  const handleDestination = (message) => {
    if (message.navigateTo === '/appointments' && message.bookingDraft) {
      setBookingDraft(message.bookingDraft)
      return
    }
    navigate(message.navigateTo)
  }

  const continueToBooking = () => {
    const prefill = createAppointmentPrefill(bookingDraft)
    if (!prefill) return
    setBookingDraft(null)
    navigate('/appointments', { state: { chatBookingDraft: prefill } })
  }

  const handleAcceptChatConsent = () => {
    rememberChatConsent(consentStorage(window))
    focusAfterConsentRef.current = true
    setHasChatConsent(true)
  }

  const handleWithdrawChatConsent = () => {
    forgetChatConsent(consentStorage(window))
    requestVersion.current += 1
    requestAbort.current?.abort()
    requestAbort.current = null
    pendingRef.current = false
    setIsLoading(false)
    setInput('')
    setMessageList([])
    setAnnouncement(null)
    setConversationState({ ...INITIAL_STATE })
    setBookingDraft(null)
    setChips(null)
    setHasChatConsent(false)
    setPrivacyOpen(false)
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
          <MessageCircle size={24} aria-hidden="true" />
        </div>
        <h1 className="chat-header__title">Orthopedic Chatbot</h1>
        <div className="chat-header__controls" role="group" aria-label="Conversation controls">
          <button type="button" className="privacy-header-button" onClick={() => setPrivacyOpen(true)} aria-label="Privacy & Data" title="Privacy & Data"><ShieldCheck size={20} aria-hidden="true" /></button>
          <select className="chat-language" aria-label="Reply language" value={language} disabled={isLoading} onChange={(event) => setLanguage(event.target.value)}>
            <option value="">Auto</option>
            <option value="english">English</option>
            <option value="filipino">Filipino</option>
          </select>
          <button
            className="chat-header__reset"
            onClick={handleReset}
            aria-label="Reset conversation"
            title="Start new conversation"
          >
            <RotateCcw size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Messages Container — fills remaining space, ONLY this scrolls */}
      <div ref={messageListRef} className="chat-message-list" role="log" aria-label="Conversation" aria-live="off" tabIndex={0} onScroll={(event) => {
        const area = event.currentTarget
        nearBottomRef.current = area.scrollHeight - area.scrollTop - area.clientHeight < 80
      }} style={{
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
              <ShieldCheck size={26} aria-hidden="true" />
            </div>
            <h2>Privacy consent before chat</h2>
            <p>
              OrthoGuide will process the symptom text you type to provide
              general, non-diagnostic orthopedic guidance. Do not include
              passwords, ID numbers, or details you do not want processed.
            </p>
            <p>Your text and conversation context may be sent to the hosted service. Chat history stays in page memory; bookings, clinic messages, uploads and optional feedback have separate storage. Read the full notice before choosing.</p>
            <button type="button" onClick={() => setPrivacyOpen(true)}>Read Privacy &amp; Data</button>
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
            <MessageCircle size={48} aria-hidden="true" />
            <p>Start a conversation about orthopedic symptoms</p>
          </div>
        ) : (
          messageList.map((message) => (
            <div key={message.id} data-message-id={message.id} className="chat-message-wrapper">
              <Message
                type={message.type}
                content={message.content}
                timestamp={message.timestamp}
                isHTML={message.isHTML}
                isEmergency={message.isEmergency}
                language={message.language}
              />
              {message.feedbackContext && <ChatAssessmentFeedback context={message.feedbackContext} />}
              {message.navigateTo && <button className="chat-chip-btn" type="button" lang={message.language === 'filipino' ? 'fil' : 'en'} onClick={() => handleDestination(message)}>
                {chatDestinationLabel(message.navigateTo, Boolean(message.bookingDraft), message.language)}
              </button>}
            </div>
          ))
        )}

        {/* Typing Indicator */}
        {isLoading && (
          <div className="chat-message-wrapper" aria-hidden="true">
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

      </div>

      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" lang={isLoading ? ((language || conversationState.language) === 'filipino' ? 'fil' : 'en') : announcement?.language}>
        {isLoading
          ? ((language || conversationState.language) === 'filipino' ? 'Sumasagot ang OrthoGuide.' : 'OrthoGuide is replying.')
          : announcement && !announcement.emergency && <span key={announcement.id}>{announcement.text}</span>}
      </div>
      <div className="visually-hidden" role="alert" aria-atomic="true" lang={announcement?.language}>
        {announcement?.emergency && <span key={announcement.id}>{announcement.text}</span>}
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
          <div className="chat-quick-replies" role="group" aria-label="Suggested replies">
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
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Describe orthopedic symptoms..."
            className="chat-input"
            rows={1}
            maxLength={1000}
            aria-label="Message input"
            disabled={!hasChatConsent}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: '20px',
              border: '1.5px solid #e5e7eb',
              fontSize: '14px',
              resize: 'none',
              fontFamily: 'inherit',
              lineHeight: '1.4',
              maxHeight: '80px',
              minHeight: '44px',
              overflowY: 'auto',
            }}
          />
          <button
            onClick={() => handleSendMessage()}
            className="chat-send-btn"
            aria-label="Send message"
            disabled={!input.trim() || isLoading || !hasChatConsent}
          >
            <Send size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <ChatBookingReviewDialog
        draft={bookingDraft}
        onChange={(field, value) => setBookingDraft((current) => ({ ...current, [field]: value }))}
        onCancel={() => setBookingDraft(null)}
        onContinue={continueToBooking}
      />
      <PrivacyDialog open={privacyOpen} onClose={() => setPrivacyOpen(false)} language={language} onWithdraw={hasChatConsent ? handleWithdrawChatConsent : undefined} />
    </div>
  )
}

export default Chat
