import { useEffect, useRef, useState } from 'react'
import Dashboard from './modules/Dashboard.jsx'
import Registro from './modules/Registro.jsx'
import Catalogos from './modules/Catalogos.jsx'
import Envios from './modules/Envios.jsx'
import Usuarios from './modules/Usuarios.jsx'
import Login from './components/Login.jsx'
import Icon from './components/Icons.jsx'
import { api, getToken, setToken } from './api.js'

const MODULOS = [
  {
    id: 'dashboard',
    roles: ['SUPERADMIN'],
    nav: 'Panel',
    titulo: 'Panel ejecutivo',
    subtitulo: 'Dónde se fuga, cuánto cuesta y si la operación está mejorando.',
    icono: 'dashboard'
  },
  {
    id: 'registro',
    roles: ['SUPERADMIN', 'OPERADOR', 'SUPERVISOR'],
    nav: 'Registro',
    titulo: 'Registro de merma',
    subtitulo: 'Alta, edición y eliminación de lotes generados en planta.',
    icono: 'box'
  },
  {
    id: 'catalogos',
    roles: ['SUPERADMIN', 'SUPERVISOR'],
    nav: 'Catálogos',
    titulo: 'Catálogos y costos',
    subtitulo: 'Áreas, máquinas y costo por kilo: la base para valorizar la pérdida.',
    icono: 'tag'
  },
  {
    id: 'envios',
    roles: ['SUPERADMIN', 'SUPERVISOR'],
    nav: 'Salida',
    titulo: 'Salida a reciclaje',
    subtitulo: 'Selecciona lotes, regístralos como enviados y anota lo recuperado.',
    icono: 'truck'
  },
  {
    id: 'usuarios',
    roles: ['SUPERADMIN'],
    nav: 'Usuarios',
    titulo: 'Gestión de usuarios',
    subtitulo: 'Alta, baja y roles de las cuentas del sistema. Solo SuperAdmin.',
    icono: 'users'
  }
]

const fechaLarga = new Intl.DateTimeFormat('es-MX', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
}).format(new Date())

const iniciales = (nombre = '') =>
  nombre.split(/\s+/).filter(Boolean).map((parte) => parte[0]).join('').slice(0, 2) || '?'

export default function App() {
  const [sesion, setSesion] = useState(null)
  const [comprobando, setComprobando] = useState(true)
  const [avisoSesion, setAvisoSesion] = useState('')
  const [activo, setActivo] = useState('registro')
  const [perfilAbierto, setPerfilAbierto] = useState(false)
  const [enLinea, setEnLinea] = useState(() => navigator.onLine !== false)
  const [promptInstalacion, setPromptInstalacion] = useState(null)
  const [yaInstalada, setYaInstalada] = useState(
    () =>
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      window.navigator.standalone === true
  )
  const perfilRef = useRef(null)

  // Modo offline: avisa en la interfaz cuando se pierde la conexión.
  useEffect(() => {
    const volver = () => setEnLinea(true)
    const salir = () => setEnLinea(false)
    window.addEventListener('online', volver)
    window.addEventListener('offline', salir)
    return () => {
      window.removeEventListener('online', volver)
      window.removeEventListener('offline', salir)
    }
  }, [])

  // PWA: captura el evento para mostrar el botón "Instalar app".
  useEffect(() => {
    const ofrecer = (evento) => {
      evento.preventDefault()
      setPromptInstalacion(evento)
    }
    const instalada = () => {
      setYaInstalada(true)
      setPromptInstalacion(null)
    }
    window.addEventListener('beforeinstallprompt', ofrecer)
    window.addEventListener('appinstalled', instalada)
    return () => {
      window.removeEventListener('beforeinstallprompt', ofrecer)
      window.removeEventListener('appinstalled', instalada)
    }
  }, [])

  useEffect(() => {
    api.onSesionTerminada(() => {
      setSesion(null)
      setAvisoSesion('Tu sesión expiró o no es válida. Inicia sesión de nuevo.')
    })

    if (!getToken()) {
      setComprobando(false)
      return undefined
    }

    api.auth.me()
      .then((usuario) => setSesion({ usuario }))
      .catch(() => setToken(''))
      .finally(() => setComprobando(false))
    return undefined
  }, [])

  const rol = sesion?.usuario.rol || ''
  const esAdmin = rol === 'SUPERADMIN'
  const esSupervisor = rol === 'SUPERVISOR'
  const modulo = MODULOS.find((item) => item.id === activo) || MODULOS[0]
  const visibles = MODULOS.filter((item) => item.roles.includes(rol))
  // Operador registra (CRUD), Supervisor revisa (solo lectura) y SuperAdmin controla.
  const soloLectura = esSupervisor

  const destinoPorDefecto = (rolActual) => {
    const moduloPorRol = {
      SUPERADMIN: 'dashboard',
      SUPERVISOR: 'registro',
      OPERADOR: 'registro'
    }
    return moduloPorRol[rolActual] || 'registro'
  }

  const destinoInicial = (rolActual) => {
    const param = new URLSearchParams(window.location.search).get('modulo')
    return MODULOS.find((item) => item.id === param && item.roles.includes(rolActual))?.id
      || destinoPorDefecto(rolActual)
  }

  useEffect(() => {
    if (!sesion) return undefined
    const permitido = MODULOS.find(
      (item) => item.id === activo && item.roles.includes(sesion.usuario.rol)
    )
    if (!permitido) {
      setActivo(destinoPorDefecto(sesion.usuario.rol))
    }
    return undefined
  }, [sesion, activo, rol])

  const handleLogin = async (data) => {
    setToken(data.token)
    setSesion({ usuario: data.usuario, token: data.token })
    setAvisoSesion('')
    setActivo(destinoInicial(data.usuario.rol))
  }

  // Cerrar perfil móvil al tocar fuera del botón
  useEffect(() => {
    if (!perfilAbierto) return undefined
    const handler = (e) => {
      if (perfilRef.current && !perfilRef.current.contains(e.target)) {
        setPerfilAbierto(false)
      }
    }
    document.addEventListener('pointerdown', handler)
    return () => document.removeEventListener('pointerdown', handler)
  }, [perfilAbierto])

  const handleLogout = async () => {
    if (!window.confirm('¿Estás seguro de que quieres cerrar sesión?')) {
      return
    }
    setPerfilAbierto(false)
    try {
      await api.auth.logout()
    } catch {
      // El token ya puede estar inválido: igual salimos de la app.
    }
    setToken('')
    setSesion(null)
    setAvisoSesion('')
    setActivo('registro')
  }

  const navegar = (id) => {
    const destino = MODULOS.find((item) => item.id === id)
    if (destino && (esAdmin || destino.roles.includes(rol))) {
      setActivo(id)
    }
  }

  const instalarApp = async () => {
    if (!promptInstalacion) return
    promptInstalacion.prompt()
    try {
      await promptInstalacion.userChoice
    } catch {
      // El usuario canceló: no pasa nada.
    }
    setPromptInstalacion(null)
  }

  if (comprobando) {
    return (
      <div className="boot-screen" role="status">
        <Icon name="leaf" size={26} />
        <p>Verificando tu sesión...</p>
      </div>
    )
  }

  if (!sesion) {
    return <Login onLogin={handleLogin} aviso={avisoSesion} />
  }

  const usuario = sesion.usuario

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark"><Icon name="leaf" size={21} /></span>
          <div>
            <strong>EcoChain</strong>
            <small>Auditoría de merma</small>
          </div>
        </div>

        <nav className="nav" aria-label="Módulos de EcoChain">
          <p className="sidebar-eyebrow">Módulos</p>
          {visibles.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${activo === item.id ? 'active' : ''}`}
              onClick={() => setActivo(item.id)}
              aria-current={activo === item.id ? 'page' : undefined}
            >
              <Icon name={item.icono} size={18} />
              <span>{item.nav}</span>
            </button>
          ))}

          {/* Perfil del usuario (móvil: dentro de la barra flotante) */}
          {perfilAbierto ? (
            <button
              ref={perfilRef}
              type="button"
              className="nav-item user-item user-item-logout"
              onClick={handleLogout}
              aria-label="Cerrar sesión"
            >
              <Icon name="doorOpen" size={16} />
              <span>Cerrar</span>
            </button>
          ) : (
            <button
              type="button"
              className="nav-item user-item"
              onClick={() => setPerfilAbierto(true)}
              aria-expanded={false}
              aria-label="Abrir opciones de perfil"
            >
              <Icon name="user" size={16} />
              <span>Perfil</span>
            </button>
          )}
        </nav>

        <div className="sidebar-foot">
          {/* <p className="sidebar-eyebrow">Sesión activa</p> */}
          <div className="user-row">
            <span className="user-avatar">{iniciales(usuario.nombre)}</span>
            <span className="user-name-block">
              <strong>{usuario.nombre}</strong>
              <small>{esAdmin ? 'SuperAdmin' : esSupervisor ? 'Supervisor' : 'Operador'}</small>
            </span>
          </div>
          <button type="button" className="logout-btn" onClick={handleLogout}>
            <Icon name="logout" size={15} />
            Cerrar sesión
          </button>
          {/* <p className="role-hint">
            El rol decide qué módulos ves y qué puedes crear, editar o eliminar.
          </p> */}
        </div>
      </aside>

      <div className="main">
        {!enLinea && (
          <div className="offline-banner" role="status">
            <Icon name="alert" size={15} />
            <span>
              Sin conexión: estás viendo los datos guardados en caché. Los cambios no se
              enviarán hasta que vuelva la red.
            </span>
          </div>
        )}

        <header className="topbar">
          <div>
            <p className="eyebrow">EcoChain / {modulo.nav}</p>
            <h1>{modulo.titulo}</h1>
            <p className="topbar-sub">{modulo.subtitulo}</p>
          </div>
          <div className="topbar-meta">
            <span className="topbar-date">
              <Icon name="calendar" size={15} />
              {fechaLarga}
            </span>
            {promptInstalacion && !yaInstalada && (
              <button type="button" className="btn btn-accent btn-sm install-btn" onClick={instalarApp}>
                <Icon name="download" size={15} />
                Instalar app
              </button>
            )}
            {/* <span className="role-chip">{esAdmin ? 'SuperAdmin' : 'Operador'}</span> */}
          </div>
        </header>

        <main className="content">
          {activo === 'dashboard' && <Dashboard onNavigate={navegar} />}
          {activo === 'registro' && <Registro soloLectura={soloLectura} />}
          {activo === 'catalogos' && <Catalogos soloLectura={soloLectura} />}
          {activo === 'envios' && <Envios soloLectura={soloLectura} />}
          {activo === 'usuarios' && <Usuarios usuarioActual={usuario} />}
        </main>
      </div>
    </div>
  )
}
