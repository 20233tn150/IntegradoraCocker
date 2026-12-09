/*
 * EcoChain - Service Worker (PWA)
 *
 * - Instalable: el app shell queda guardado en caché.
 * - Modo offline: las navegaciones y los GET de la API se sirven desde
 *   la caché cuando no hay red (se muestra el último dato cargado).
 * - Peticiones que NO son GET: nunca se cachean; si no hay red se
 *   responde un error 503 con mensaje claro para que la interfaz lo
 *   muestre al usuario.
 */
const CACHE = 'ecochain-v2'

// Ruta de la API (la pasa main.jsx en ?api=...). Puede ser absoluta
// (/ecochain-api) o relativa; se resuelve contra la URL del service worker.
const API_PATH = new URL(
  new URL(self.location.href).searchParams.get('api') || 'api',
  self.location.href
).pathname.replace(/\/$/, '')
const esApi = (url) => url.pathname === API_PATH || url.pathname.startsWith(`${API_PATH}/`)

// Rutas relativas al service worker: así la caché funciona igual en la
// raíz del dominio que bajo un prefijo de path (proxy inverso).
const APP_SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'favicon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-512-maskable.png',
  'icons/apple-touch-icon.png'
]

const respuestaSinRed = (mensaje) =>
  new Response(
    JSON.stringify({
      status: 503,
      error: 'Service Unavailable',
      message:
        mensaje ||
        'Sin conexión a internet. El cambio no se envió; reintenta cuando vuelva la red.'
    }),
    { status: 503, headers: { 'Content-Type': 'application/json;charset=UTF-8' } }
  )

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(
          // Solo borra cachés viejas de EcoChain: el dominio es compartido con otras apps.
          claves
            .filter((clave) => clave.startsWith('ecochain-') && clave !== CACHE)
            .map((clave) => caches.delete(clave))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event

  // -------------------------------------------------- escrituras (no GET)
  if (request.method !== 'GET') {
    event.respondWith(fetch(request).catch(() => respuestaSinRed()))
    return
  }

  const url = new URL(request.url)

  // -------------------------------------------------- navegaciones (SPA)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((respuesta) => {
          const copia = respuesta.clone()
          caches.open(CACHE).then((cache) => cache.put('index.html', copia))
          return respuesta
        })
        .catch(() =>
          caches
            .match('index.html')
            .then((cacheada) => cacheada || respuestaSinRed('Sin conexión y no hay versión guardada de la app.'))
        )
    )
    return
  }

  // -------------------------------------------------- API en GET
  if (esApi(url)) {
    event.respondWith(
      fetch(request)
        .then((respuesta) => {
          if (respuesta.ok) {
            const copia = respuesta.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copia))
          }
          return respuesta
        })
        .catch(() =>
          caches
            .match(request)
            .then(
              (cacheada) =>
                cacheada ||
                respuestaSinRed('Sin conexión y no hay datos guardados de esta pantalla.')
            )
        )
    )
    return
  }

  // -------------------------------------------------- estáticos (assets, iconos)
  event.respondWith(
    caches.match(request).then(
      (cacheada) =>
        cacheada ||
        fetch(request).then((respuesta) => {
          if (respuesta.ok) {
            const copia = respuesta.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copia))
          }
          return respuesta
        })
    )
  )
})
