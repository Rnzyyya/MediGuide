# MediGuide - Progressive Web App

A modern, mobile-first Progressive Web App (PWA) built with React and Vite that serves as a symptom-guided health chatbot with nearby medical facility locator.

## 🚀 Features

- **Progressive Web App (PWA)**: Install as native app, works offline with service worker
- **Symptom Checker Chatbot**: AI-powered chatbot interface for health guidance
- **Facility Locator**: Find nearby hospitals, clinics, and medical centers
- **Mobile-First Design**: Optimized for mobile devices with responsive layout
- **Offline Support**: Service worker with cache-first strategy for static assets
- **Modern Tech Stack**: React 18, Vite, React Router v6
- **Accessibility**: WCAG-compliant components with semantic HTML and ARIA labels
- **Theme System**: Comprehensive CSS variables for consistent theming

## 📋 Project Structure

```
mediguide/
├── public/
│   └── serviceWorker.js          # Service worker with caching strategy
├── src/
│   ├── components/
│   │   ├── BottomNavigation.jsx   # Mobile bottom nav bar
│   │   └── BottomNavigation.css   # Navigation styles
│   ├── pages/
│   │   ├── Home.jsx               # Landing/home page
│   │   ├── Chat.jsx               # Chatbot interface
│   │   ├── Map.jsx                # Facility locator
│   │   └── pages.css              # Page styles
│   ├── hooks/                      # Custom React hooks (future)
│   ├── services/                   # API services (future)
│   ├── assets/                     # Images, icons, etc. (future)
│   ├── styles/                     # Additional stylesheets
│   ├── App.jsx                    # Root component with routing
│   ├── App.css                    # App layout styles
│   ├── main.jsx                   # Entry point
│   └── index.css                  # Global styles & theme
├── index.html                     # HTML entry point
├── vite.config.js                 # Vite configuration with PWA plugin
├── package.json                   # Dependencies and scripts
├── .gitignore                     # Git ignore rules
└── README.md                      # This file
```

## 🎨 Design System

### Color Palette

- **Primary (Teal)**: `#0f766e` - Main brand color
- **Primary Light**: `#14b8a6`
- **Accent (Purple)**: `#7c3aed` - Secondary accent
- **Neutral Grays**: Complete grayscale from `#f9fafb` to `#111827`
- **Semantic Colors**: Success, warning, error, info

### Responsive Breakpoints

- **Mobile**: ≤480px (full width)
- **Tablet**: 481px - 1023px (max-width 480px centered)
- **Desktop**: ≥1024px (480px fixed width, centered)

### Typography

- Font Family: System fonts (-apple-system, BlinkMacSystemFont, Segoe UI, Roboto)
- Monospace: Menlo, Monaco, Courier New
- Font Sizes: xs (0.75rem) → 4xl (2.25rem)
- Line Heights: tight (1.25) → loose (2)

## 📱 Routing

| Route | Component | Purpose |
|-------|-----------|---------|
| `/` | Home | Landing page with feature overview |
| `/chat` | Chat | Interactive chatbot interface |
| `/map` | Map | Facility locator with list |

## 🔧 Installation & Setup

### Prerequisites

- Node.js 16+ and npm 7+
- Modern browser with PWA support

### Installation

1. **Clone the repository**
   ```bash
   cd MediGuide
   npm install
   ```

2. **Start development server**
   ```bash
   npm run dev
   ```
   Opens at `http://localhost:5173`

3. **Build for production**
   ```bash
   npm run build
   ```
   Output goes to `dist/`

4. **Preview production build**
   ```bash
   npm run preview
   ```

## 📦 Dependencies

### Core
- **react@18.2.0**: UI library
- **react-dom@18.2.0**: React DOM rendering
- **react-router-dom@6.20.0**: Client-side routing

### Build Tools
- **vite@5.0.0**: Lightning-fast build tool
- **@vitejs/plugin-react@4.0.0**: React support for Vite

### PWA
- **vite-plugin-pwa@0.17.4**: PWA features and manifest generation

### Icons
- **lucide-react@0.292.0**: Lightweight SVG icon library

## 🛠️ Service Worker

### Features
- **Cache-First Strategy**: Static assets cached for instant loading
- **Network Fallback**: Falls back to network if cache unavailable
- **Offline Support**: Shows offline page when disconnected
- **Auto-Update**: vite-plugin-pwa handles SW updates
- **Cache Management**: Built-in cache cleanup on activation

### Implementation
The service worker is registered in `src/main.jsx` and serves files from `/public/serviceWorker.js`.

```javascript
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/serviceWorker.js')
  })
}
```

## 📲 PWA Installation

### Android
1. Open the app in Chrome/Edge
2. Tap menu → "Install app"
3. Open from home screen

### iOS
1. Open the app in Safari
2. Tap share → "Add to Home Screen"
3. Open from home screen

### Desktop
1. Open in Chrome/Edge
2. Click the install icon in address bar
3. Open from applications

## 🎯 Component Highlights

### BottomNavigation
- Mobile-first design with three main routes
- Active state indicators
- Accessibility features (ARIA labels, keyboard navigation)
- Responsive icon display

### Home Page
- Hero section with app branding
- Feature cards with CTAs
- Information section with disclaimer

### Chat Page
- Message history display
- Real-time input with send button
- Typing indicator animation
- Accessible form controls

### Map Page
- Map placeholder for integration
- Facility listing with details
- Distance and status indicators
- Call and directions buttons

## 🎨 CSS Architecture

- **CSS Variables**: Theme system with 30+ custom properties
- **Mobile-First**: Base styles for mobile, enhanced for larger screens
- **Utility Classes**: Reusable helper classes
- **BEM Methodology**: Block-Element-Modifier naming convention
- **Accessibility**: Focus states, reduced motion preferences

## ♿ Accessibility

- Semantic HTML (nav, main, section articles)
- ARIA labels and roles
- Keyboard navigation support
- Focus visible states
- Color contrast compliance
- Reduced motion preferences

## 🔒 Web Standards

- **Manifest.json**: Complete PWA manifest with icons
- **Viewport Meta**: Proper mobile viewport configuration
- **Theme Color**: Customizable theme color
- **Apple Web App**: iOS progressive web app support
- **HTTPS Ready**: All PWA features require HTTPS in production

## 📈 Performance

- **Code Splitting**: Separate vendor chunks for React and Router
- **Asset Optimization**: PNG/SVG compression
- **Service Worker**: Static asset caching
- **Lazy Loading**: Route-based code splitting ready
- **Minification**: Production builds are minified

## 🚀 Deployment

### Build for Production
```bash
npm run build
```

### Deploy to Netlify/Vercel
1. Connect git repository
2. Set build command: `npm run build`
3. Set publish directory: `dist`
4. Enable redirects for SPA routing

### Private Appointment Documents

Run `backend/appointment_documents_migration.sql` in Supabase, then add
`SUPABASE_SERVICE_ROLE_KEY` to the backend host only. Never expose this key as
a `VITE_*` variable or place it in the frontend deployment. Appointment files
are stored in the private `appointment-documents` bucket and are accessed only
through authorized API requests.

### Completed Clinical Record Amendments

Run `backend/clinical_amendments_migration.sql` in Supabase before deploying a
backend version that includes controlled amendments. Draft encounters remain
editable, but completed encounters are locked. Corrections are appended with a
required reason, the authenticated staff identity, and a server timestamp; the
original completed record is not overwritten. Secretaries cannot read or write
clinical amendments.

### Privacy-Safe Chatbot Feedback

Run `backend/chatbot_feedback_migration.sql` in Supabase before enabling chatbot
feedback in production. The public feedback endpoint accepts only fixed,
structured assessment metadata and an enumerated rating reason. It rejects chat
transcripts, names, email addresses, contact numbers, and free-text comments.
Rows expire after 12 months and direct Supabase client access is blocked by RLS.
Only a super admin can access the aggregate-only feedback summary API.
The super-admin **Chatbot Insights** section shows response counts, the helpful
rate, and reason/language/category/source breakdowns for the last 30 days,
last 90 days, or all retained feedback. It flags periods with fewer than 20
responses. The helpful rate reflects submitted opinions, not clinical accuracy.
Run `npm run test:insights` to check
the dashboard's data handling and role-gated navigation.

### API Rate Limits

The backend applies bounded per-process sliding-window limits to chat, password
exposure checks, public appointment lookup and creation, document uploads, and
live directions. Requests use a keyed hash of the client address, and raw
addresses and authorization tokens are not stored by the limiter. Set a strong
backend-only `RATE_LIMIT_SECRET` in production. Enable `TRUST_PROXY_HEADERS`
only when the API is behind a trusted reverse proxy, as configured for Render.
On Render, the limiter prefers Cloudflare's protected `CF-Connecting-IP`
header and uses the nearest forwarded address only as a fallback.
A `429` response includes `Retry-After` and rate-limit headers. If the API is
scaled to multiple workers or instances,
replace this limiter with a shared Redis-backed limiter so limits apply across
the entire deployment.

### Clinic Staff Registration

Clinic staff create their own account at `/staff-access`; manual Supabase
invitations are no longer required. Keep email confirmation enabled, add
`https://<your-domain>/staff-access` to the Supabase Auth redirect allow list,
and configure custom SMTP before production to avoid the hosted email quota.
New accounts have no clinic permissions until a super admin approves the
request and assigns a role. Super admins sign in at `/super-admin`.

The separate super-admin URL is an organizational boundary, not a security
control. The backend validates the Supabase access token and required role for
every protected request.

### Deploy to Static Hosting
1. Build the project: `npm run build`
2. Upload `dist/` folder to your hosting provider
3. Configure server to redirect 404s to `index.html`
4. Ensure HTTPS is enabled for PWA features

## 📝 Environment Variables

Create a `.env.local` file:
```env
VITE_API_URL=https://api.example.com
VITE_APP_VERSION=1.0.0
```

Add `OPENROUTESERVICE_API_KEY` to the backend host to enable private, in-app
driving and walking directions. The key must remain backend-only and must never
use a `VITE_` prefix. User coordinates are sent to the routing provider only
after the user requests directions and grants browser location permission; the
application does not store or log them.

Access in code with `import.meta.env.VITE_*`

## 🔄 Service Worker Updates

The PWA automatically checks for SW updates. To manually trigger:

```javascript
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.controller?.postMessage({
    type: 'SKIP_WAITING'
  })
}
```

## 🐛 Troubleshooting

### PWA Not Installing
- Check HTTPS (required in production)
- Verify manifest.json is valid
- Check browser console for errors
- Clear cache and service worker

### Service Worker Issues
- Check DevTools → Application → Service Workers
- Look at Network tab for SW registration
- Clear cache: Application → Clear Storage

### Cache Problems
- Open DevTools → Application → Cache Storage
- Delete old caches manually
- Service worker auto-cleans on activation

## 📚 Resources

- [Vite Documentation](https://vitejs.dev)
- [React Router v6](https://reactrouter.com)
- [PWA Manifest Spec](https://www.w3.org/TR/appmanifest/)
- [Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [Vite PWA Plugin](https://vite-plugin-pwa.web.app/)
- [Lucide Icons](https://lucide.dev)

## 📄 License

MIT License - Feel free to use this project for personal and commercial use.

## 🤝 Contributing

Contributions are welcome! Please follow the existing code style and add tests for new features.

## ⚠️ Medical Disclaimer

MediGuide is an informational application and not a substitute for professional medical advice. Always consult with qualified healthcare providers for medical diagnosis and treatment.

---

**MediGuide** - Your AI Health Companion 💙
