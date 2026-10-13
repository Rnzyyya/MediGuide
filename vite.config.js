import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { releaseManifestPlugin } from './scripts/build-release.mjs'

export default defineConfig({
  plugins: [react(), releaseManifestPlugin()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  build: {
    outDir: 'dist',
  },
})
