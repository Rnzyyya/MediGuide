<!-- MediGuide Project Customization Instructions -->

# MediGuide Development Guide

## Project Overview

MediGuide is a Progressive Web App (PWA) built with React + Vite designed to serve as a symptom-guided health chatbot with nearby medical facility locator. The app is mobile-first, responsive, and works offline via service worker.

## Development Workflow

### Starting Development

```bash
npm run dev
```

Opens the app at `http://localhost:5173` with hot reload enabled.

### Building for Production

```bash
npm run build
```

Creates optimized production build in `dist/` folder.

### Previewing Production Build

```bash
npm run preview
```

Serves the production build locally for testing.

## Component Development Standards

### File Structure for New Components

Create components in `/src/components/` with the following structure:

```
ComponentName/
├── ComponentName.jsx      # Component logic
├── ComponentName.css      # Component styles
└── index.js              # Export (optional)
```

Or single file if simple:
```
src/components/ComponentName.jsx
src/components/ComponentName.css
```

### Component Template

```jsx
/**
 * ComponentName
 * Brief description of what this component does
 *
 * Props:
 * - propName: Description
 */
function ComponentName({ propName = 'default' }) {
  // State and hooks here

  // Handlers here

  // Render
  return (
    <div className="component-name">
      {/* JSX here */}
    </div>
  )
}

export default ComponentName
```

### CSS Conventions

- Use BEM naming: `.component-name__element--modifier`
- Use CSS variables for colors, spacing, typography
- Mobile-first approach with media queries
- Always include focus states for accessibility

## Code Style

- **Semi-colons**: No
- **Quotes**: Single quotes
- **Tab Width**: 2 spaces
- **Trailing Comma**: ES5 (JavaScript only, not JSON)
- **Print Width**: 100 characters

Configured in `.prettierrc` - Format on save enabled in VS Code.

## File Organization

```
src/
├── components/       # Reusable UI components
├── pages/           # Page components for routes
├── hooks/           # Custom React hooks
├── services/        # API services and business logic
├── styles/          # Additional stylesheets
├── assets/          # Images, icons, etc.
├── App.jsx          # Root component
├── App.css          # App layout styles
├── main.jsx         # Entry point
└── index.css        # Global styles & theme
```

## Routing

Routes are defined in `App.jsx` using React Router v6:

- `/` → Home.jsx (Landing page)
- `/chat` → Chat.jsx (Chatbot interface)
- `/map` → Map.jsx (Facility locator)

To add a new route:

1. Create page component in `src/pages/`
2. Import in `App.jsx`
3. Add `<Route path="/path" element={<Page />} />` in Routes

## Styling Guidelines

### Theme Variables

Use CSS variables from `src/index.css` for all styling:

```css
color: var(--color-primary);
padding: var(--spacing-4);
font-size: var(--font-size-lg);
border-radius: var(--radius-md);
box-shadow: var(--shadow-md);
transition: all var(--transition-base);
```

### Common Colors

- Primary: `--color-primary` (#0f766e)
- Accent: `--color-accent` (#7c3aed)
- Neutral shades: `--color-neutral-{50,100,...,900}`

### Responsive Design

Mobile-first breakpoints:

```css
/* Mobile default (≤480px) */
.component { /* mobile styles */ }

/* Tablet (481px+) */
@media (min-width: 481px) { /* tablet styles */ }

/* Desktop (1024px+) */
@media (min-width: 1024px) { /* desktop styles */ }
```

## Service Worker & PWA

- Service worker located at `/public/serviceWorker.js`
- Implements cache-first strategy for static assets
- Auto-registration in `src/main.jsx`
- PWA config in `vite.config.js` using vite-plugin-pwa
- Manifest auto-generated with app metadata

To test PWA features:
1. Build: `npm run build`
2. Preview: `npm run preview`
3. Open DevTools → Application → Service Workers

## Common Tasks

### Add Icon to Bottom Navigation

Edit `src/components/BottomNavigation.jsx`:

```jsx
import { IconName } from 'lucide-react'

// Add to navItems array in component
{
  id: 'icon-id',
  label: 'Label',
  path: '/path',
  icon: IconName,
  ariaLabel: 'Aria label'
}
```

Icons from [lucide-react](https://lucide.dev) - 292 available.

### Call API Service

```jsx
import { chatService } from '../services/api'

// In component
const response = await chatService.sendMessage(message, sessionId)
```

Available services:
- `chatService` - Chat/symptom related APIs
- `facilityService` - Facility lookup APIs
- `healthService` - Health information APIs
- `userService` - User profile APIs

### Use Custom Hooks

```jsx
import { useLocalStorage, useGeolocation } from '../hooks/useCustomHooks'

function Component() {
  const [value, setValue] = useLocalStorage('key', 'default')
  const { coords, loading, error } = useGeolocation()
}
```

Available hooks:
- `useLocalStorage` - localStorage persistence
- `useAsync` - Async operation management
- `useGeolocation` - User location
- `usePrevious` - Previous value tracking

### Add Environment Variables

1. Create `.env.local` (not tracked in git)
2. Add variable: `VITE_API_URL=http://localhost:3000`
3. Access in code: `import.meta.env.VITE_API_URL`

See `.env.example` for reference.

## Testing

Component testing not yet configured. To add:

```bash
npm install -D vitest @testing-library/react
```

Create `ComponentName.test.jsx` next to component.

## Browser Support

- Chrome/Edge (latest)
- Firefox (latest)
- Safari 14+
- iOS Safari 12+
- Android Chrome 51+

## Performance Tips

- Use React Router lazy loading for pages
- Implement image optimization
- Monitor bundle size: `npm run build -- --analyze`
- Service worker caches everything, new updates checked on load

## Accessibility Checklist

- [ ] Semantic HTML (`nav`, `main`, `article`, etc.)
- [ ] ARIA labels for icons/buttons
- [ ] Focus visible states on interactive elements
- [ ] Color contrast minimum 4.5:1
- [ ] Keyboard navigation support
- [ ] Alt text for images

## Debugging

- **Network Issues**: DevTools → Network tab
- **Service Worker**: DevTools → Application → Service Workers
- **Cache Issues**: Clear DevTools → Application → Clear Storage
- **Console Errors**: DevTools → Console

## Deployment

### To Netlify:

1. Connect git repo
2. Build command: `npm run build`
3. Publish directory: `dist`
4. Enable "Redirects for SPA"

### To Vercel:

1. Import project
2. Framework: Vite
3. Auto-detects build settings

### Requirements:

- HTTPS (required for PWA)
- Server pushes index.html for 404s
- Service worker served as-is (no compression)

## Git Workflow

- Branch naming: `feature/name`, `bugfix/name`, `docs/name`
- Commit messages: Present tense ("Add feature" not "Added")
- PR description: Include issue numbers, testing steps

## Resources

- [Vite Docs](https://vitejs.dev)
- [React Documentation](https://react.dev)
- [React Router v6](https://reactrouter.com)
- [PWA Checklist](https://developers.google.com/web/progressive-web-apps/checklist)
- [Lucide Icons](https://lucide.dev)

## Common Issues & Solutions

### Service Worker not updating
→ Hard refresh (Ctrl+Shift+R), clear cache in DevTools

### Build fails with "module not found"
→ Check import paths use forward slashes `/`

### Hot reload not working
→ Restart dev server: Ctrl+C then `npm run dev`

### Styles not applying
→ Check CSS variables exist, no typos in class names

## Quick Command Reference

| Command | Action |
|---------|--------|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview prod build |
| `npm install` | Install dependencies |
| `npm update` | Update dependencies |

---

**Last Updated**: March 21, 2026 | **Version**: 1.0.0
