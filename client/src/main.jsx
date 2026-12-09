import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { API_BASE } from './api.js'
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
    // Se registra bajo la ruta pública de la app (BASE_URL): el scope queda
    // limitado a /ecochain/ o /ecochain-test/ sin pisar a otros proyectos.
    // Se le pasa la ruta de la API para que sepa qué peticiones cachear.
    const base = import.meta.env.BASE_URL
    navigator.serviceWorker
      .register(`${base}sw.js?api=${encodeURIComponent(API_BASE)}`, { scope: base })
      .catch(() => {
        // Sin service worker la app sigue funcionando, solo pierde el modo offline.
      })
  })
}
