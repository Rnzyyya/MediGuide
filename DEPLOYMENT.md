# Deployment Guide - MediGuide

This guide covers deploying MediGuide to various hosting platforms.

## Pre-Deployment Checklist

- [ ] All tests passing
- [ ] Build completes without errors: `npm run build`
- [ ] No console errors/warnings in production build
- [ ] Service worker tested in preview: `npm run preview`
- [ ] Environment variables configured in `.env.local`
- [ ] HTTPS enabled on hosting platform
- [ ] Manifest.json valid and accessible
- [ ] Icons and assets loading correctly

## Building for Production

```bash
# Install dependencies
npm install

# Build optimized production assets
npm run build

# Test production build locally
npm run preview
```

Output goes to `dist/` folder. This is what gets deployed.

## Deployment Platforms

### Netlify (Recommended for PWA)

#### Method 1: Git Connected

1. Sign up at [netlify.com](https://netlify.com)
2. Click "New site from Git"
3. Select your repository
4. Configure build:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
5. Enable "Redirects for SPA" in deployment settings
6. Deploy

#### Method 2: Manual Deploy

```bash
npm install -g netlify-cli
npm run build
netlify deploy --prod --dir=dist
```

#### Netlify Configuration File

Create `netlify.toml`:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/serviceWorker.js"
  [headers.values]
    Cache-Control = "max-age=0, must-revalidate"
    Service-Worker-Allowed = "/"

[[headers]]
  for = "/*.woff2"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"
```

### Vercel

1. Sign up at [vercel.com](https://vercel.com)
2. Import your repository
3. Vercel auto-detects Vite:
   - Framework: Vite
   - Build command: `npm run build`
   - Output directory: `dist`
4. Deploy

Vercel automatically:
- Enables HTTPS
- Configures SPA redirects
- Sets appropriate cache headers
- Optimizes images

### GitHub Pages

Requires manual build and push:

```bash
# Build the project
npm run build

# Copy dist to docs folder (if using docs for GH Pages)
cp -r dist/* docs/

# Push to GitHub
git add .
git commit -m "Deploy: production build"
git push origin main
```

**Note**: GitHub Pages is free but slower for PWAs. Netlify/Vercel recommended.

### Firebase Hosting

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize Firebase in project
firebase init

# Build
npm run build

# Deploy
firebase deploy
```

Create `firebase.json`:

```json
{
  "hosting": {
    "public": "dist",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "rewrites": [
      {
        "source": "**",
        "destination": "/index.html"
      }
    ],
    "headers": [
      {
        "source": "/serviceWorker.js",
        "headers": [
          {
            "key": "Cache-Control",
            "value": "no-cache"
          },
          {
            "key": "Service-Worker-Allowed",
            "value": "/"
          }
        ]
      }
    ]
  }
}
```

### AWS S3 + CloudFront

1. Create S3 bucket for static hosting
2. Build project: `npm run build`
3. Upload `dist/` contents to S3
4. Create CloudFront distribution pointing to S3
5. Configure origin response to redirect 404 → index.html
6. Set cache behaviors:
   - Default: 86400s
   - `/index.html`: 0s
   - `/serviceWorker.js`: 0s
   - Static assets: 31536000s

### Azure Static Web Apps

```bash
# Install Azure CLI
npm install -g @azure/static-web-apps-cli

# Build
npm run build

# Deploy
swa deploy dist
```

Create `staticwebapp.config.json`:

```json
{
  "routes": [
    {
      "route": "/*",
      "serve": "/index.html",
      "statusCode": 200
    }
  ],
  "responseOverrides": {
    "404": {
      "rewrite": "/index.html"
    }
  }
}
```

## Environment Configuration

### Production Environment Variables

Create `.env.production.local`:

```env
VITE_API_URL=https://api.mediguide.app
VITE_API_TIMEOUT=10000
VITE_APP_ENV=production
VITE_ENABLE_ANALYTICS=true
VITE_CHAT_API_KEY=your-production-key
```

**Note**: Never commit `.env.production.local` to git.

## PWA-Specific Deployment Considerations

### HTTPS Requirement

PWA features require HTTPS in production:
- Service worker registration
- Manifest file loading
- Offline functionality

All recommended platforms provide free HTTPS.

### Service Worker Cache Strategy

The service worker caches:
- Static assets (JS, CSS, images)
- HTML documents (network-first)
- API responses (short-lived)

### Cache Headers

Configure your hosting platform:

```
/serviceWorker.js:
  Cache-Control: no-cache, max-age=0, must-revalidate
  Service-Worker-Allowed: /

/*.js, /*.css:
  Cache-Control: public, max-age=31536000, immutable

/index.html:
  Cache-Control: no-cache, max-age=0, must-revalidate
```

### Manifest File

Ensure `manifest.json` is accessible at root:
- Location: `/manifest.json`
- Content-Type: `application/manifest+json`
- No authentication required

## Performance Optimization

### Before Deployment

```bash
# Analyze bundle size
npm run build -- --emptyOutDir

# Check production bundle
ls -lh dist/
```

Target sizes:
- Total: < 500KB
- JS bundle: < 300KB
- CSS: < 50KB

### Compression

Most platforms auto-enable gzip compression.

Manual nginx example:

```nginx
gzip on;
gzip_types text/plain text/css application/javascript application/json;
gzip_min_length 1000;
```

### Image Optimization

Use modern formats:
- WebP for images
- SVG for icons (current)
- Responsive images with srcset

## Monitoring & Analytics

### Error Tracking

Add error handler (example with Sentry):

```javascript
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_APP_ENV,
});
```

### Performance Monitoring

```javascript
if ('performance' in window && 'PerformanceObserver' in window) {
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      console.log('Performance:', entry);
    }
  });
  observer.observe({ entryTypes: ['navigation', 'resource', 'paint'] });
}
```

### PWA Analytics

Track PWA installs and usage:

```javascript
window.addEventListener('beforeinstallprompt', (e) => {
  // Log PWA install prompt shown
  console.log('PWA install prompt shown');
});

window.addEventListener('appinstalled', () => {
  // Log PWA installed
  console.log('PWA installed');
});
```

## SSL/TLS Certificates

All recommended platforms provide free SSL certificates:
- Netlify: Automatic via Let's Encrypt
- Vercel: Automatic for vercel.app
- Firebase: Automatic for firebase.app domain
- GitHub Pages: Automatic for github.io

Custom domains:
- Most platforms support free certificates
- Some may require cert upload

## Database & Backend Setup

If using a backend service:

1. Deploy API server first
2. Update `VITE_API_URL` in environment
3. Ensure CORS configured:

```javascript
// Backend CORS example
app.use(cors({
  origin: ['https://mediguide.app', 'https://www.mediguide.app'],
  credentials: true
}));
```

4. Deploy frontend pointing to backend URL

## Rollback Procedures

### Netlify
1. Deployments tab
2. Select previous deployment
3. Click "Publish deploy"

### Vercel
1. Deployments tab
2. Right-click previous deployment
3. Select "Create Production Deployment"

### Manual Deploy
Keep backup of previous `dist/` folder:

```bash
# Create backup
cp -r dist dist-backup-$(date +%s)

# Deploy new version
npm run build && deploy

# Rollback if needed
cp -r dist-backup-<timestamp>/* hosting/
```

## Domain Configuration

### Custom Domain

1. Purchase domain (GoDaddy, Namecheap, etc.)
2. Point DNS to platform:
   - Netlify: IP or DNS records
   - Vercel: DNS records
   - Firebase: Google-managed DNS
3. Configure in platform dashboard
4. Wait for DNS propagation (15 min - 48 hours)

### Subdomain

Update manifest.json and app:

```json
{
  "start_url": "/mediguide/",
  "scope": "/mediguide/"
}
```

```jsx
<Router basename="/mediguide">
  {/* routes */}
</Router>
```

## Continuous Deployment

### GitHub Actions Example

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Netlify

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      - run: npm install
      - run: npm run build
      - uses: nwtgck/actions-netlify@v2
        with:
          publish-dir: './dist'
          production-branch: main
          production-deploy-true
```

## Security Checklist

- [ ] HTTPS enabled
- [ ] Security headers configured
- [ ] CORS properly configured
- [ ] No sensitive data in client code
- [ ] Environment variables secured
- [ ] Dependencies up-to-date
- [ ] Service worker Content Security Policy
- [ ] API authentication/authorization

Required headers:

```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Content-Security-Policy: default-src 'self'
Permissions-Policy: geolocation=(), camera=(), microphone=()
```

## Post-Deployment Testing

1. **PWA Installation Test**
   - Desktop: Install button appears
   - Mobile: Install prompt appears
   - Launch standalone: App opens full-screen

2. **Offline Testing**
   - Enable offline in DevTools
   - Navigate pages: Works offline
   - API calls: Show cached or error

3. **Performance Test**
   - First contentful paint: < 2s
   - Time to interactive: < 3s
   - Lighthouse score: 90+

4. **Accessibility Test**
   - Keyboard navigation works
   - Screen reader friendly
   - Color contrast sufficient

5. **Cross-browser Test**
   - Chrome/Edge: Works
   - Firefox: Works
   - Safari: Works
   - iOS Safari: Works
   - Android Chrome: Works

## Troubleshooting Deployments

### Service Worker Not Updating
- Clear platform cache manually
- Check cache headers on serviceWorker.js
- Force browser cache clear

### CORS Errors
- Check API server CORS configuration
- Verify domain in allowlist
- Check request headers

### Build Fails
- Check Node/npm versions match
- Verify all dependencies installed
- Check for environment variable issues

### PWA Not Installing
- Verify HTTPS enabled
- Check manifest.json syntax
- Clear browser cache and service worker

## Support

For deployment issues:
- Check platform documentation
- Review server logs
- Test locally with `npm run preview`
- Check browser DevTools
- Clear cache and rebuild

---

**Last Updated**: March 21, 2026 | **Version**: 1.0.0
