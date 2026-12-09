import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Backend al que el servidor de desarrollo de Vite reenvía /api (solo `npm run dev`).
const DEV_API_TARGET = process.env.DEV_API_TARGET || 'http://localhost:8080'

export default defineConfig({
  // VITE_BASE es la ruta pública de la app. En local es '/'; detrás del
  // edge-proxy es '/ecochain/' (prod) o '/ecochain-test/' (test).
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: DEV_API_TARGET,
        changeOrigin: true
      }
    }
  }
})
