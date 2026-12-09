// Ruta base de la API. VITE_API_URL la fija el build según el ambiente
// (p. ej. /ecochain-api en prod, /ecochain-test-api en test: el edge-proxy la
// reescribe a /api/...). Sin VITE_API_URL se usa "<BASE_URL>api", que en
// desarrollo es /api (proxy de Vite hacia el backend local).
export const API_BASE = (import.meta.env.VITE_API_URL || `${import.meta.env.BASE_URL}api`).replace(
  /\/$/,
  ''
)
const BASE = API_BASE

// Test y prod comparten dominio (y localStorage): la clave incluye la ruta
// pública de la app para que las sesiones no se mezclen.
const TOKEN_KEY = `ecochain-token:${import.meta.env.BASE_URL}`

let token = window.localStorage.getItem(TOKEN_KEY) || ''
let handlerDeSesionTerminada = () => {}

export function setToken(nuevoToken) {
  token = nuevoToken || ''
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token)
  } else {
    window.localStorage.removeItem(TOKEN_KEY)
  }
}

export function getToken() {
  return token
}

export function onSesionTerminada(fn) {
  handlerDeSesionTerminada = fn
}

function query(params = {}) {
  const entries = Object.entries(params).filter(
    ([, value]) => value !== '' && value !== null && value !== undefined
  )
  if (entries.length === 0) return ''
  return '?' + new URLSearchParams(entries).toString()
}

const MENSAJES_ERROR = {
  0: 'Sin conexión a internet. Revisa tu red e inténtalo de nuevo.',
  400: 'Los datos enviados no son válidos. Revisa los campos e intenta de nuevo.',
  401: 'Sesión no válida o no autorizada. Inicia sesión de nuevo.',
  403: 'No tienes permisos para realizar esta acción.',
  404: 'No se encontró la información solicitada.',
  409: 'No se pudo completar la operación por un conflicto con datos existentes.',
  500: 'Error interno del servidor. Intenta de nuevo en unos momentos.'
}

export function mensajeError(data = null, status = 0) {
  if (status === 0) return MENSAJES_ERROR[0]
  return data?.message || MENSAJES_ERROR[status] || MENSAJES_ERROR[500]
}

const OUTBOX_KEY = 'ecochain-outbox'

function leerOperaciones () {
  try {
    const guardadas = JSON.parse(window.localStorage.getItem(OUTBOX_KEY))
    return Array.isArray(guardadas) ? guardadas : []
  } catch {
    return []
  }
}

function guardarOperaciones (operaciones) {
  window.localStorage.setItem(OUTBOX_KEY, JSON.stringify(operaciones))
}

export function agregarOperacion (metodo, path, body, id) {
  const operaciones = leerOperaciones()
  operaciones.push({
    id: id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    metodo,
    path,
    body: body || null,
    fecha: new Date().toISOString()
  })
  guardarOperaciones(operaciones)
  return operaciones.length
}

export function obtenerPendientes () {
  return leerOperaciones()
}

export function eliminarOperacion (id) {
  guardarOperaciones(leerOperaciones().filter((operacion) => operacion.id !== id))
}

export function vaciarOperaciones () {
  const operaciones = leerOperaciones()
  guardarOperaciones([])
  return operaciones
}

let sincronizandoOutbox = false

export async function flushOutbox () {
  sincronizandoOutbox = true
  try {
    const operaciones = obtenerPendientes()
    let enviados = 0
    for (const operacion of operaciones) {
      try {
        await request(
          operacion.path,
          {
            method: operacion.metodo,
            body: operacion.body ? JSON.stringify(operacion.body) : undefined
          }
        )
        eliminarOperacion(operacion.id)
        enviados += 1
      } catch (error) {
        agregarOperacion(operacion.metodo, operacion.path, operacion.body, operacion.id)
      }
    }
    return enviados
  } finally {
    sincronizandoOutbox = false
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void flushOutbox() })
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await (async () => {
    try {
      return await fetch(`${BASE}${path}`, {
        headers,
        ...options
      })
    } catch {
      const error = new Error('Sin conexión a internet. Revisa tu red e inténtalo de nuevo.')
      error.status = 0
      const metodo = (options.method || 'GET').toUpperCase()
      if (metodo !== 'GET' && !sincronizandoOutbox) {
        agregarOperacion(metodo, path, options.body ? JSON.parse(options.body) : null)
        error.pendiente = true
        error.message = 'Sin conexión: el registro se guardó como pendiente y se enviará cuando vuelva la red.'
      }
      throw error
    }
  })()

  if (res.status === 204) return null

  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }

  if (res.status === 401 && !String(path).startsWith('/auth/login')) {
    handlerDeSesionTerminada()
  }

  if (!res.ok) {
    const err = new Error(mensajeError(data, res.status))
    err.status = res.status
    throw err
  }
  return data
}

export const api = {
  onSesionTerminada,

  auth: {
    login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
    me: () => request('/auth/me'),
    logout: () => request('/auth/logout', { method: 'POST' })
  },

  dashboard: (anio) => request(`/dashboard?anio=${anio}`),

  lotes: {
    list: (filtros) => request(`/lotes${query(filtros)}`),
    anios: () => request('/lotes/anios'),
    disponibles: () => request('/lotes/disponibles'),
    create: (body) => request('/lotes', { method: 'POST', body: JSON.stringify(body) }),
    update: (id, body) => request(`/lotes/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    remove: (id) => request(`/lotes/${id}`, { method: 'DELETE' })
  },

  materiales: {
    list: () => request('/materiales'),
    create: (body) => request('/materiales', { method: 'POST', body: JSON.stringify(body) }),
    update: (id, body) => request(`/materiales/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    remove: (id) => request(`/materiales/${id}`, { method: 'DELETE' })
  },

  areas: {
    list: () => request('/areas'),
    create: (body) => request('/areas', { method: 'POST', body: JSON.stringify(body) }),
    update: (id, body) => request(`/areas/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    remove: (id) => request(`/areas/${id}`, { method: 'DELETE' })
  },

  envios: {
    list: () => request('/envios'),
    create: (body) => request('/envios', { method: 'POST', body: JSON.stringify(body) }),
    remove: (id) => request(`/envios/${id}`, { method: 'DELETE' })
  },

  usuarios: {
    list: () => request('/usuarios'),
    create: (body) => request('/usuarios', { method: 'POST', body: JSON.stringify(body) }),
    update: (id, body) => request(`/usuarios/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    remove: (id) => request(`/usuarios/${id}`, { method: 'DELETE' })
  }
}
