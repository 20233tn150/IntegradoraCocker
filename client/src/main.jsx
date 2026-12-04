import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

// PWA: registra el service worker solo en producción
// (en desarrollo Vite ya sirve los archivos y el SW ensuciaría la caché).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // Ruta relativa: el scope queda limitado a la ubicación de la app
    // (raíz o prefijo del proxy inverso) sin pisar a otros proyectos.
    navigator.serviceWorker.register('sw.js').catch(() => {
      // Sin service worker la app sigue funcionando, solo pierde el modo offline.
    })
  })
}
