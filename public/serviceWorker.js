/**
 * OrthoGuide Service Worker
 * Implements cache-first strategy for static assets with network fallback
 * Handles offline functionality and PWA features
 */

const CACHE_NAME = 'orthoguide-v4'
const NETWORK_TIMEOUT = 10000 // 10 seconds

// Assets to cache on install
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/favicon-32.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png'
]

/**
 * Install event - cache essential assets
 */
self.addEventListener('install', (event) => {
  console.log('[ServiceWorker] Installing...')
  
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[ServiceWorker] Caching essential assets')
      return cache.addAll(ASSETS_TO_CACHE).catch((error) => {
        console.warn('[ServiceWorker] Cache addAll error:', error)
        // Continue even if some assets fail to cache
        return Promise.resolve()
      })
    })
  )
  
  // Force the waiting service worker to become the active service worker
  self.skipWaiting()
})

/**
 * Activate event - clean up old caches
 */
self.addEventListener('activate', (event) => {
  console.log('[ServiceWorker] Activating...')
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[ServiceWorker] Deleting old cache:', cacheName)
            return caches.delete(cacheName)
          }
        })
      )
    })
  )
  
  // Claim all clients immediately
  self.clients.claim()
})

/**
 * Fetch event - implement cache-first strategy with network fallback
 */
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return
  }

  // Skip cross-origin requests
  if (url.origin !== self.location.origin) {
    return
  }

  // Version checks must not read or populate the offline application cache.
  if (url.pathname === '/release.json' || url.pathname === '/api/health') {
    return
  }

  // Handle different asset types with appropriate strategies
  event.respondWith(handleFetch(request))
})

/**
 * Handle fetch with cache-first strategy
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function handleFetch(request) {
  const url = new URL(request.url)

  // Determine if this is a static asset
  const isStaticAsset = /\.(js|css|png|jpg|jpeg|gif|svg|woff|woff2|ttf|eot|ico)$/i.test(url.pathname)
  const isHtmlDocument = request.headers.get('accept')?.includes('text/html')

  // Cache-first strategy for static assets
  if (isStaticAsset) {
    return cacheFirst(request)
  }

  // Network-first strategy for HTML documents and API calls
  if (isHtmlDocument || url.pathname.includes('/api')) {
    return networkFirst(request)
  }

  // Default: network-first with cache fallback
  return networkFirst(request)
}

/**
 * Cache-first strategy
 * Try cache first, fallback to network
 */
async function cacheFirst(request) {
  try {
    // Check cache first
    const cachedResponse = await caches.match(request)
    if (cachedResponse) {
      console.log('[ServiceWorker] Cache hit:', request.url)
      return cachedResponse
    }

    // Fallback to network
    const networkResponse = await fetchWithTimeout(request, NETWORK_TIMEOUT)
    
    // Cache successful responses for future use
    if (networkResponse.ok) {
      const cache = await caches.open(CACHE_NAME)
      cache.put(request, networkResponse.clone())
    }

    return networkResponse
  } catch (error) {
    console.warn('[ServiceWorker] Cache-first failed:', request.url, error)
    
    // Return a fallback response
    return caches.match(request) || createOfflineResponse()
  }
}

/**
 * Network-first strategy
 * Try network first, fallback to cache
 */
async function networkFirst(request) {
  try {
    const networkResponse = await fetchWithTimeout(request, NETWORK_TIMEOUT)
    
    // Cache successful responses
    if (networkResponse.ok) {
      const cache = await caches.open(CACHE_NAME)
      cache.put(request, networkResponse.clone())
    }

    return networkResponse
  } catch (error) {
    console.warn('[ServiceWorker] Network request failed:', request.url, error)

    // Fallback to cache
    const cachedResponse = await caches.match(request)
    if (cachedResponse) {
      console.log('[ServiceWorker] Returning cached response:', request.url)
      return cachedResponse
    }

    // Let React Router handle direct navigation to cached app routes.
    if (request.headers.get('accept')?.includes('text/html')) {
      const appShell = await caches.match('/index.html')
      if (appShell) {
        return appShell
      }
    }

    // Return offline response
    return createOfflineResponse()
  }
}

/**
 * Fetch with timeout
 * @param {Request} request
 * @param {number} timeout - Timeout in milliseconds
 * @returns {Promise<Response>}
 */
function fetchWithTimeout(request, timeout) {
  return Promise.race([
    fetch(request.clone()),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Fetch timeout')), timeout)
    )
  ])
}

/**
 * Create offline fallback response
 * @returns {Response}
 */
function createOfflineResponse() {
  return new Response(
    `<!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>OrthoGuide - Offline</title>
        <style>
          body { font-family: sans-serif; padding: 2rem; text-align: center; color: #333; }
          h1 { color: #1769aa; }
          p { color: #666; line-height: 1.6; }
        </style>
      </head>
      <body>
        <h1>You're Offline</h1>
        <p>OrthoGuide is currently unavailable. It looks like you've lost your internet connection.</p>
        <p>Please check your network and try again.</p>
      </body>
    </html>`,
    {
      status: 503,
      statusText: 'Service Unavailable',
      headers: {
        'Content-Type': 'text/html; charset=UTF-8'
      }
    }
  )
}

/**
 * Handle messages from clients
 * Allows clients to trigger cache updates or other SW actions
 */
self.addEventListener('message', (event) => {
  console.log('[ServiceWorker] Message received:', event.data)

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }

  if (event.data.type === 'CLEAR_CACHE') {
    caches.delete(CACHE_NAME).then(() => {
      console.log('[ServiceWorker] Cache cleared')
      event.ports[0].postMessage({ success: true })
    })
  }

  if (event.data.type === 'GET_CACHE_SIZE') {
    getCacheSize().then((size) => {
      event.ports[0].postMessage({ cacheSize: size })
    })
  }
})

/**
 * Calculate total cache size
 */
async function getCacheSize() {
  const cache = await caches.open(CACHE_NAME)
  const keys = await cache.keys()
  
  let totalSize = 0
  for (const request of keys) {
    const response = await cache.match(request)
    if (response) {
      const blob = await response.blob()
      totalSize += blob.size
    }
  }
  
  return totalSize
}

console.log('[ServiceWorker] Loaded and ready')
