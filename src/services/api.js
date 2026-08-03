/**
 * API Service Module
 * Handles all HTTP requests to backend services
 */

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'
const API_TIMEOUT = Number(import.meta.env.VITE_API_TIMEOUT || 65000)

/**
 * Fetch with timeout
 * @param {string} url - API endpoint
 * @param {Object} options - Fetch options
 * @param {number} timeout - Timeout in milliseconds
 * @returns {Promise<Response>}
 */
async function fetchWithTimeout(url, options = {}, timeout = API_TIMEOUT) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    })
    clearTimeout(timeoutId)
    return response
  } catch (error) {
    clearTimeout(timeoutId)
    throw error
  }
}

/**
 * API request wrapper
 * @param {string} endpoint - API endpoint
 * @param {Object} options - Fetch options
 * @returns {Promise<Object>} - Parsed response data
 */
async function apiRequest(endpoint, options = {}) {
  const url = `${API_URL}${endpoint}`

  const defaultHeaders = {
    'Content-Type': 'application/json'
  }

  const response = await fetchWithTimeout(url, {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers
    }
  })

  if (!response.ok) {
    const error = new Error(`API Error: ${response.status}`)
    error.status = response.status
    error.response = await response.json().catch(() => ({}))
    throw error
  }

  try {
    return await response.json()
  } catch {
    return null
  }
}

/**
 * Chat Service
 * Handles chat-related API calls
 */
export const chatService = {
  /**
   * Send a message to the chatbot
   * @param {string} message - User message
   * @param {string} sessionId - Chat session ID
   * @returns {Promise<Object>} - Bot response
   */
  async sendMessage(message, sessionId) {
    return apiRequest('/chat/message', {
      method: 'POST',
      body: JSON.stringify({ message, sessionId })
    })
  },

  /**
   * Get chat history
   * @param {string} sessionId - Chat session ID
   * @returns {Promise<Array>} - Message history
   */
  async getHistory(sessionId) {
    return apiRequest(`/chat/history/${sessionId}`)
  },

  /**
   * Create new chat session
   * @returns {Promise<Object>} - Session info with ID
   */
  async createSession() {
    return apiRequest('/chat/session', {
      method: 'POST'
    })
  },

  /**
   * Get symptom suggestions
   * @param {string} query - Search query
   * @returns {Promise<Array>} - Suggested symptoms
   */
  async getSuggestions(query) {
    return apiRequest(`/chat/suggestions?q=${encodeURIComponent(query)}`)
  }
}

/**
 * Facility Service
 * Handles facility lookup API calls
 */
export const facilityService = {
  /**
   * Find nearby facilities
   * @param {Object} coordinates - { latitude, longitude }
   * @param {number} radius - Search radius in kilometers
   * @param {string} type - Facility type filter (hospital, clinic, etc.)
   * @returns {Promise<Array>} - List of facilities
   */
  async findNearby(coordinates, radius = 5, type = null) {
    const params = new URLSearchParams({
      lat: coordinates.latitude,
      lng: coordinates.longitude,
      radius
    })

    if (type) {
      params.append('type', type)
    }

    return apiRequest(`/facilities/nearby?${params}`)
  },

  /**
   * Get facility details
   * @param {string} facilityId - Facility ID
   * @returns {Promise<Object>} - Facility details
   */
  async getDetails(facilityId) {
    return apiRequest(`/facilities/${facilityId}`)
  },

  /**
   * Search facilities by name or location
   * @param {string} query - Search query
   * @returns {Promise<Array>} - Search results
   */
  async search(query) {
    return apiRequest(`/facilities/search?q=${encodeURIComponent(query)}`)
  },

  /**
   * Get facility operating hours
   * @param {string} facilityId - Facility ID
   * @returns {Promise<Object>} - Hours and status
   */
  async getHours(facilityId) {
    return apiRequest(`/facilities/${facilityId}/hours`)
  },

  /**
   * Get directions
   * @param {string} facilityId - Facility ID
   * @returns {Promise<Object>} - Directions URL and info
   */
  async getDirections(facilityId) {
    return apiRequest(`/facilities/${facilityId}/directions`)
  }
}

/**
 * Health Service
 * Handles health-related API calls
 */
export const healthService = {
  /**
   * Get health information
   * @param {string} topic - Health topic
   * @returns {Promise<Object>} - Health information
   */
  async getInfo(topic) {
    return apiRequest(`/health/info/${encodeURIComponent(topic)}`)
  },

  /**
   * Get emergency contacts
   * @returns {Promise<Array>} - Emergency contact numbers
   */
  async getEmergencyContacts() {
    return apiRequest('/health/emergency-contacts')
  },

  /**
   * Report health issue
   * @param {Object} issue - Issue details
   * @returns {Promise<Object>} - Report confirmation
   */
  async reportIssue(issue) {
    return apiRequest('/health/report', {
      method: 'POST',
      body: JSON.stringify(issue)
    })
  }
}

/**
 * User Service
 * Handles user-related API calls
 */
export const userService = {
  /**
   * Get user profile
   * @returns {Promise<Object>} - User information
   */
  async getProfile() {
    return apiRequest('/user/profile')
  },

  /**
   * Update user profile
   * @param {Object} profile - Profile data to update
   * @returns {Promise<Object>} - Updated profile
   */
  async updateProfile(profile) {
    return apiRequest('/user/profile', {
      method: 'PUT',
      body: JSON.stringify(profile)
    })
  },

  /**
   * Get user preferences
   * @returns {Promise<Object>} - User preferences
   */
  async getPreferences() {
    return apiRequest('/user/preferences')
  },

  /**
   * Update user preferences
   * @param {Object} preferences - Preferences to update
   * @returns {Promise<Object>} - Updated preferences
   */
  async updatePreferences(preferences) {
    return apiRequest('/user/preferences', {
      method: 'PUT',
      body: JSON.stringify(preferences)
    })
  }
}

export default {
  chatService,
  facilityService,
  healthService,
  userService
}
