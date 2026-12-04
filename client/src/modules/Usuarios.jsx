import { useEffect, useState } from 'react'
import { api } from '../api.js'
import Icon from '../components/Icons.jsx'
import Notice from '../components/Notice.jsx'
import Skeleton from '../components/Skeleton.jsx'
import Pagination, { usePagination } from '../components/Pagination.jsx'

const usuarioVacio = { nombre: '', email: '', password: '', rol: 'OPERADOR', activo: true }

const ROL_LABEL = { SUPERADMIN: 'SuperAdmin', OPERADOR: 'Operador' }

export default function Usuarios({ usuarioActual }) {
  const [usuarios, setUsuarios] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [form, setForm] = useState(usuarioVacio)
  const [editando, setEditando] = useState(null)

  const pag = usePagination(usuarios)

  const cargar = async () => {
    setLoading(true)
    setError('')
    try {
      setUsuarios(await api.usuarios.list())
    } catch (e) {
      setError(`No se pudieron cargar los usuarios: ${e.message}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargar()
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const guardar = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      if (editando) {
        const payload = {
          nombre: form.nombre.trim(),
          email: form.email.trim(),
          rol: form.rol,
          activo: form.activo
        }
        if (form.password) payload.password = form.password
        await api.usuarios.update(editando.id, payload)
        setNotice('Usuario actualizado.')
      } else {
        await api.usuarios.create({
          nombre: form.nombre.trim(),
          email: form.email.trim(),
          password: form.password,
          rol: form.rol,
          activo: form.activo
        })
        setNotice('Usuario creado. Ya puede iniciar sesión.')
      }
      setForm(usuarioVacio)
      setEditando(null)
      await cargar()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const editar = (usuario) => {
    setEditando(usuario)
    setForm({
      nombre: usuario.nombre || '',
      email: usuario.email || '',
      password: '',
      rol: usuario.rol || 'OPERADOR',
      activo: usuario.activo !== false
    })
  }

  const cambiarEstado = async (usuario) => {
    const activando = usuario.activo === false
    if (!activando && !window.confirm(`¿Desactivar a "${usuario.nombre}"? No podrá iniciar sesión.`)) return
    try {
      await api.usuarios.update(usuario.id, { activo: activando })
      setNotice(activando ? 'Usuario activado.' : 'Usuario desactivado. Se cerraron sus sesiones.')
      await cargar()
    } catch (e) {
      setError(e.message)
    }
  }

  const eliminar = async (usuario) => {
    if (!window.confirm(`¿Eliminar el usuario "${usuario.nombre}"? Esta acción no se puede deshacer.`)) return
    try {
      await api.usuarios.remove(usuario.id)
      setNotice('Usuario eliminado.')
      await cargar()
    } catch (e) {
      setError(e.message)
    }
  }

  const esYo = (usuario) => usuarioActual && usuario.id === usuarioActual.id

  return (
    <div className="module">
      {error && <Notice type="error" onClose={() => setError('')}>{error}</Notice>}
      {notice && <Notice type="success" onClose={() => setNotice('')}>{notice}</Notice>}

      <div className="catalog-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Seguridad</p>
              <h2>Alta de usuario</h2>
            </div>
            <span className="panel-tag">
              <Icon name="lock" size={14} />
            </span>
          </div>
          <p className="panel-note">
            Solo un SuperAdmin puede crear cuentas. El operador únicamente registra merma;
            el SuperAdmin administra catálogos, envíos y este módulo.
          </p>

          <form className="form-grid form-grid-compact" onSubmit={guardar}>
            <label className="field">
              <span>Nombre</span>
              <input
                required
                maxLength="100"
                placeholder="Nombre completo"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Correo electrónico</span>
              <input
                type="email"
                required
                maxLength="120"
                placeholder="usuario@ecochain.mx"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label className="field">
              <span>
                {editando ? 'Nueva contraseña (opcional)' : 'Contraseña (mínimo 8 caracteres)'}
              </span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={editando ? 0 : 8}
                required={!editando}
                placeholder={editando ? 'Déjalo en blanco para no cambiarla' : '••••••••'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Rol</span>
              <select
                value={form.rol}
                onChange={(e) => setForm({ ...form, rol: e.target.value })}
              >
                <option value="SUPERADMIN">SuperAdmin</option>
                <option value="OPERADOR">Operador</option>
              </select>
            </label>
            <label className="check-field">
              <input
                type="checkbox"
                checked={form.activo}
                onChange={(e) => setForm({ ...form, activo: e.target.checked })}
              />
              <span>Cuenta activa</span>
            </label>
            <div className="form-actions field-full">
              {editando && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => { setEditando(null); setForm(usuarioVacio) }}
                >
                  Cancelar
                </button>
              )}
              <button type="submit" className="btn btn-accent btn-sm" disabled={saving}>
                {editando ? 'Guardar cambios' : 'Crear usuario'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Directorio</p>
              <h2>Usuarios del sistema</h2>
            </div>
            <span className="panel-tag">{usuarios.length}</span>
          </div>
          <p className="panel-note">
            Desactivar cierra las sesiones del usuario sin borrar su historial.
            Siempre debe quedar al menos un SuperAdmin activo.
          </p>

          {loading ? (
            <Skeleton rows={4} />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Correo</th>
                    <th>Rol</th>
                    <th>Estado</th>
                    <th className="right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {usuarios.length === 0 ? (
                    <tr>
                      <td colSpan="5"><div className="empty-inline">Aún no hay usuarios.</div></td>
                    </tr>
                  ) : pag.slice.map((usuario) => (
                    <tr key={usuario.id}>
                      <td className="cell-strong">
                        {usuario.nombre}
                        {esYo(usuario) && <span className="mini-tag" style={{ marginLeft: 8 }}>Tú</span>}
                      </td>
                      <td>{usuario.email}</td>
                      <td>
                        <span className="mini-tag">{ROL_LABEL[usuario.rol] || usuario.rol}</span>
                      </td>
                      <td>
                        <span className={`badge ${usuario.activo ? 'activo' : 'inactivo'}`}>
                          {usuario.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => editar(usuario)}
                            aria-label={`Editar ${usuario.nombre}`}
                            title="Editar"
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          {!esYo(usuario) && (
                            <>
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => cambiarEstado(usuario)}
                                aria-label={usuario.activo ? `Desactivar ${usuario.nombre}` : `Activar ${usuario.nombre}`}
                                title={usuario.activo ? 'Desactivar' : 'Activar'}
                              >
                                <Icon name={usuario.activo ? 'eye' : 'refresh'} size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn danger"
                                onClick={() => eliminar(usuario)}
                                aria-label={`Eliminar ${usuario.nombre}`}
                                title="Eliminar"
                              >
                                <Icon name="trash" size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination pagina={pag.pagina} totalPaginas={pag.totalPaginas} total={pag.total} ir={pag.ir} />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
