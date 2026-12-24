import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import {
  crearConfiguracionSitioInicial,
  guardarConfiguracionSitio,
  guardarUsuariosSistema,
  leerConfiguracionSitio,
  leerUsuariosSistema,
} from '../utils/siteSettings';
import { createUniqueId } from '../utils/clock';
import '../styles/ConfiguracionPage.css';

const ROLES = [
  { value: 'admin', label: 'Administrador' },
  { value: 'mesero', label: 'Mesero' },
  { value: 'cocina', label: 'Cocina' },
  { value: 'caja', label: 'Caja' },
  { value: 'providers', label: 'Inventario y compras' },
];

const FORMULARIO_USUARIO_VACIO = {
  nombre: '',
  username: '',
  password: '',
  role: 'mesero',
};

export default function ConfiguracionPage() {
  const { usuarioActual, actualizarUsuarioSesion, logout } = useAuth();
  const [configuracion, setConfiguracion] = useState(leerConfiguracionSitio);
  const [usuarios, setUsuarios] = useState(leerUsuariosSistema);
  const [formularioUsuario, setFormularioUsuario] = useState(FORMULARIO_USUARIO_VACIO);
  const [usuarioEnEdicion, setUsuarioEnEdicion] = useState('');
  const [seccionActiva, setSeccionActiva] = useState('local');
  const [mensaje, setMensaje] = useState('');
  const [tipoMensaje, setTipoMensaje] = useState('success');

  const avisar = (texto, tipo = 'success') => {
    setMensaje(texto);
    setTipoMensaje(tipo);
  };

  const actualizarDia = (id, campo, valor) => {
    setConfiguracion((actual) => ({
      ...actual,
      horarios: actual.horarios.map((dia) => (
        dia.id === id ? { ...dia, [campo]: valor } : dia
      )),
    }));
  };

  const actualizarContacto = (id, campo, valor) => {
    setConfiguracion((actual) => ({
      ...actual,
      contactos: actual.contactos.map((contacto) => (
        contacto.id === id ? { ...contacto, [campo]: valor } : contacto
      )),
    }));
  };

  const guardarConfiguracion = (evento) => {
    evento.preventDefault();
    if (!configuracion.direccion.trim()) {
      avisar('Ingresa la dirección del local.', 'error');
      return;
    }
    if (!configuracion.contactos.length || configuracion.contactos.some(
      (contacto) => !contacto.numero.trim() || !contacto.llamada.trim() || !contacto.whatsapp.trim(),
    )) {
      avisar('Agrega al menos un contacto y completa sus datos de llamada y WhatsApp.', 'error');
      return;
    }
    if (configuracion.horarios.some(
      (dia) => dia.abierto && (
        !dia.apertura || !dia.cierre || dia.apertura >= dia.cierre
      ),
    )) {
      avisar('En cada día abierto, la hora de cierre debe ser posterior a la apertura.', 'error');
      return;
    }
    if (!configuracion.avisosHorario.feriadosLargos.trim() || !configuracion.avisosHorario.cierresImprevistos.trim()) {
      avisar('Completa los avisos de feriados largos y cierres imprevistos.', 'error');
      return;
    }

    const configuracionGuardada = {
      ...configuracion,
      direccion: configuracion.direccion.trim(),
      contactos: configuracion.contactos.map((contacto) => ({
        ...contacto,
        numero: contacto.numero.trim(),
        llamada: contacto.llamada.trim(),
        whatsapp: contacto.whatsapp.trim(),
      })),
      avisosHorario: {
        feriadosLargos: configuracion.avisosHorario.feriadosLargos.trim(),
        cierresImprevistos: configuracion.avisosHorario.cierresImprevistos.trim(),
      },
    };
    guardarConfiguracionSitio(configuracionGuardada);
    setConfiguracion(configuracionGuardada);
    avisar('Calendario, contactos y dirección guardados.');
  };

  const agregarContacto = () => {
    setConfiguracion((actual) => ({
      ...actual,
      contactos: [
        ...actual.contactos,
        { id: createUniqueId(), numero: '', llamada: '', whatsapp: '' },
      ],
    }));
  };

  const quitarContacto = (id) => {
    setConfiguracion((actual) => ({
      ...actual,
      contactos: actual.contactos.filter((contacto) => contacto.id !== id),
    }));
  };

  const reiniciarFormularioUsuario = () => {
    setFormularioUsuario(FORMULARIO_USUARIO_VACIO);
    setUsuarioEnEdicion('');
  };

  const editarUsuario = (usuario) => {
    setFormularioUsuario({
      nombre: usuario.nombre,
      username: usuario.username,
      password: '',
      role: usuario.role,
    });
    setUsuarioEnEdicion(usuario.id);
  };

  const guardarUsuario = (evento) => {
    evento.preventDefault();
    const nombre = formularioUsuario.nombre.trim();
    const username = formularioUsuario.username.trim();
    const password = formularioUsuario.password;

    if (!nombre || !username || (!usuarioEnEdicion && !password)) {
      avisar('Completa nombre, usuario y contraseña.', 'error');
      return;
    }
    if (/\s/.test(username)) {
      avisar('El nombre de usuario no puede contener espacios.', 'error');
      return;
    }
    if (!usuarioEnEdicion && password.length < 6) {
      avisar('La contraseña debe tener al menos 6 caracteres.', 'error');
      return;
    }
    if (
      password
      && usuarioEnEdicion
      && password.length < 6
    ) {
      avisar('La nueva contraseña debe tener al menos 6 caracteres.', 'error');
      return;
    }
    if (usuarios.some((usuario) => (
      usuario.id !== usuarioEnEdicion
      && usuario.username.toLowerCase() === username.toLowerCase()
    ))) {
      avisar('Ya existe una cuenta con ese nombre de usuario.', 'error');
      return;
    }

    const usuariosActualizados = usuarioEnEdicion
      ? usuarios.map((usuario) => (
        usuario.id === usuarioEnEdicion
          ? {
            ...usuario,
            nombre,
            username,
            role: formularioUsuario.role,
            ...(password ? { password } : {}),
          }
          : usuario
      ))
      : [
        ...usuarios,
        {
          id: createUniqueId(),
          nombre,
          username,
          password,
          role: formularioUsuario.role,
        },
      ];

    if (!usuariosActualizados.some((usuario) => usuario.role === 'admin')) {
      avisar('Debe quedar al menos un usuario administrador.', 'error');
      return;
    }

    guardarUsuariosSistema(usuariosActualizados);
    setUsuarios(usuariosActualizados);
    const usuarioActualizado = usuariosActualizados.find((usuario) => usuario.id === usuarioActual.id);
    if (usuarioActualizado) actualizarUsuarioSesion(usuarioActualizado);
    reiniciarFormularioUsuario();
    avisar(usuarioEnEdicion ? 'Usuario actualizado.' : 'Usuario creado.');
  };

  const eliminarUsuario = (usuario) => {
    if (!window.confirm(`¿Eliminar el usuario "${usuario.username}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    const usuariosActualizados = usuarios.filter((existente) => existente.id !== usuario.id);
    if (!usuariosActualizados.some((existente) => existente.role === 'admin')) {
      avisar('No se puede eliminar al último usuario administrador.', 'error');
      return;
    }

    guardarUsuariosSistema(usuariosActualizados);
    setUsuarios(usuariosActualizados);
    if (usuarioActual.id === usuario.id) logout();
    if (usuarioEnEdicion === usuario.id) reiniciarFormularioUsuario();
    avisar('Usuario eliminado.');
  };

  const reiniciarConfiguracion = () => {
    if (!window.confirm('¿Restaurar horarios, contactos y dirección iniciales?')) return;
    setConfiguracion(crearConfiguracionSitioInicial());
    avisar('Configuración inicial restaurada. Guarda para publicarla.');
  };

  return (
    <div className="config-page">
      <header className="config-page-heading">
        <div>
          <p className="config-eyebrow">ADMINISTRACIÓN DEL LOCAL</p>
          <h1>Configuración</h1>
          <p>Gestiona el horario público, los medios de contacto y los usuarios del sistema.</p>
        </div>
        <button type="button" className="config-button config-button-secondary" onClick={reiniciarConfiguracion}>
          Restaurar valores iniciales
        </button>
      </header>

      {mensaje && <p className={`config-message ${tipoMensaje}`} role="status">{mensaje}</p>}

      <nav className="config-tabs" aria-label="Secciones de configuración">
        <button
          type="button"
          className={seccionActiva === 'local' ? 'active' : ''}
          aria-pressed={seccionActiva === 'local'}
          onClick={() => setSeccionActiva('local')}
        >
          Horarios y contacto
        </button>
        <button
          type="button"
          className={seccionActiva === 'usuarios' ? 'active' : ''}
          aria-pressed={seccionActiva === 'usuarios'}
          onClick={() => setSeccionActiva('usuarios')}
        >
          Usuarios <span>{usuarios.length}</span>
        </button>
      </nav>

      {seccionActiva === 'local' ? (
        <form className="config-form" onSubmit={guardarConfiguracion}>
          <section className="config-card">
            <div className="config-section-heading">
              <div>
                <p className="config-eyebrow">CALENDARIO SEMANAL</p>
                <h2>Días y horario de atención</h2>
                <p>Activa los días de trabajo y define la hora de apertura y cierre.</p>
              </div>
            </div>
            <div className="config-schedule-list">
              {configuracion.horarios.map((dia) => (
                <article className="config-schedule-row" key={dia.id}>
                  <div className="config-day-info">
                    <strong>{dia.dia}</strong>
                    <span>{dia.abierto ? 'Atención habilitada' : 'Día de descanso'}</span>
                  </div>
                  <label className="config-day-toggle">
                    <input
                      type="checkbox"
                      checked={dia.abierto}
                      onChange={(evento) => actualizarDia(dia.id, 'abierto', evento.target.checked)}
                    />
                    <span>Abierto</span>
                  </label>
                  <label>
                    Apertura
                    <input
                      type="time"
                      value={dia.apertura}
                      disabled={!dia.abierto}
                      onChange={(evento) => actualizarDia(dia.id, 'apertura', evento.target.value)}
                    />
                  </label>
                  <label>
                    Cierre
                    <input
                      type="time"
                      value={dia.cierre}
                      disabled={!dia.abierto}
                      onChange={(evento) => actualizarDia(dia.id, 'cierre', evento.target.value)}
                    />
                  </label>
                </article>
              ))}
            </div>

            <label className="config-check-row">
              <input
                type="checkbox"
                checked={configuracion.aperturaLunesFeriado}
                onChange={(evento) => setConfiguracion((actual) => ({
                  ...actual,
                  aperturaLunesFeriado: evento.target.checked,
                }))}
              />
              <span>Indicar que el lunes puede abrir en feriado si todo el personal está de acuerdo.</span>
            </label>

            <div className="config-form-grid">
              <label>
                Aviso para feriados largos
                <textarea
                  rows="3"
                  value={configuracion.avisosHorario.feriadosLargos}
                  onChange={(evento) => setConfiguracion((actual) => ({
                    ...actual,
                    avisosHorario: {
                      ...actual.avisosHorario,
                      feriadosLargos: evento.target.value,
                    },
                  }))}
                />
              </label>
              <label>
                Aviso para cierres imprevistos
                <textarea
                  rows="3"
                  value={configuracion.avisosHorario.cierresImprevistos}
                  onChange={(evento) => setConfiguracion((actual) => ({
                    ...actual,
                    avisosHorario: {
                      ...actual.avisosHorario,
                      cierresImprevistos: evento.target.value,
                    },
                  }))}
                />
              </label>
            </div>
          </section>

          <section className="config-card">
            <div className="config-section-heading">
              <div>
                <p className="config-eyebrow">INFORMACIÓN PÚBLICA</p>
                <h2>Dirección y contactos</h2>
                <p>Estos datos se mostrarán en la página de bienvenida.</p>
              </div>
            </div>
            <label className="config-address-field">
              Dirección del local
              <input
                value={configuracion.direccion}
                onChange={(evento) => setConfiguracion((actual) => ({
                  ...actual,
                  direccion: evento.target.value,
                }))}
                required
              />
            </label>
            <div className="config-contact-list">
              {configuracion.contactos.map((contacto, indice) => (
                <article className="config-contact-row" key={contacto.id}>
                  <div className="config-contact-heading">
                    <strong>Contacto {indice + 1}</strong>
                    <button
                      type="button"
                      className="config-remove-button"
                      onClick={() => quitarContacto(contacto.id)}
                      aria-label={`Eliminar contacto ${indice + 1}`}
                    >
                      Eliminar
                    </button>
                  </div>
                  <div className="config-form-grid three-columns">
                    <label>
                      Número visible
                      <input
                        value={contacto.numero}
                        onChange={(evento) => actualizarContacto(contacto.id, 'numero', evento.target.value)}
                        placeholder="098 000 0000"
                        required
                      />
                    </label>
                    <label>
                      Número para llamada
                      <input
                        type="tel"
                        value={contacto.llamada}
                        onChange={(evento) => actualizarContacto(contacto.id, 'llamada', evento.target.value)}
                        placeholder="+593..."
                        required
                      />
                    </label>
                    <label>
                      WhatsApp (código de país y dígitos)
                      <input
                        inputMode="numeric"
                        value={contacto.whatsapp}
                        onChange={(evento) => actualizarContacto(contacto.id, 'whatsapp', evento.target.value)}
                        placeholder="593..."
                        required
                      />
                    </label>
                  </div>
                </article>
              ))}
            </div>
            <button type="button" className="config-button config-button-secondary" onClick={agregarContacto}>
              Agregar contacto
            </button>
          </section>

          <div className="config-form-footer">
            <p>Los cambios se guardan en este navegador y se muestran en Home.</p>
            <button type="submit" className="config-button config-button-primary">Guardar configuración</button>
          </div>
        </form>
      ) : (
        <section className="config-users-section">
          <div className="config-card">
            <div className="config-section-heading">
              <div>
                <p className="config-eyebrow">ACCESO AL SISTEMA</p>
                <h2>Usuarios y roles</h2>
                <p>Crea cuentas, cambia sus permisos o elimina accesos que ya no se utilicen.</p>
              </div>
              <span className="config-count">{usuarios.length} usuarios</span>
            </div>
            <div className="config-user-list">
              {usuarios.map((usuario) => (
                <article className="config-user-row" key={usuario.id}>
                  <div className="config-user-avatar" aria-hidden="true">
                    {usuario.nombre.charAt(0).toUpperCase()}
                  </div>
                  <div className="config-user-details">
                    <strong>{usuario.nombre}</strong>
                    <span>@{usuario.username}</span>
                  </div>
                  <span className={`config-role-badge role-${usuario.role}`}>
                    {ROLES.find((rol) => rol.value === usuario.role)?.label || usuario.role}
                  </span>
                  <div className="config-user-actions">
                    <button type="button" onClick={() => editarUsuario(usuario)}>Modificar</button>
                    <button type="button" className="danger" onClick={() => eliminarUsuario(usuario)}>Eliminar</button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <form className="config-card config-user-form" onSubmit={guardarUsuario}>
            <div className="config-section-heading">
              <div>
                <p className="config-eyebrow">{usuarioEnEdicion ? 'EDITAR CUENTA' : 'NUEVA CUENTA'}</p>
                <h2>{usuarioEnEdicion ? 'Modificar usuario' : 'Crear usuario'}</h2>
                <p>El rol determina qué secciones del sistema puede utilizar.</p>
              </div>
              {usuarioEnEdicion && (
                <button type="button" className="config-text-button" onClick={reiniciarFormularioUsuario}>
                  Cancelar edición
                </button>
              )}
            </div>
            <div className="config-form-grid user-fields">
              <label>
                Nombre
                <input
                  value={formularioUsuario.nombre}
                  onChange={(evento) => setFormularioUsuario((actual) => ({
                    ...actual,
                    nombre: evento.target.value,
                  }))}
                  autoComplete="name"
                  required
                />
              </label>
              <label>
                Nombre de usuario
                <input
                  value={formularioUsuario.username}
                  onChange={(evento) => setFormularioUsuario((actual) => ({
                    ...actual,
                    username: evento.target.value,
                  }))}
                  autoComplete="username"
                  required
                />
              </label>
              <label>
                {usuarioEnEdicion ? 'Nueva contraseña (opcional)' : 'Contraseña'}
                <input
                  type="password"
                  value={formularioUsuario.password}
                  onChange={(evento) => setFormularioUsuario((actual) => ({
                    ...actual,
                    password: evento.target.value,
                  }))}
                  autoComplete="new-password"
                  minLength="6"
                  required={!usuarioEnEdicion}
                />
              </label>
              <label>
                Rol
                <select
                  value={formularioUsuario.role}
                  onChange={(evento) => setFormularioUsuario((actual) => ({
                    ...actual,
                    role: evento.target.value,
                  }))}
                >
                  {ROLES.map((rol) => (
                    <option value={rol.value} key={rol.value}>{rol.label}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="config-form-footer">
              <p className="config-security-note">
                Prototipo: las cuentas se guardan en este navegador. No uses contraseñas reales; el almacenamiento local no es seguro para producción.
              </p>
              <button type="submit" className="config-button config-button-primary">
                {usuarioEnEdicion ? 'Guardar cambios' : 'Crear usuario'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
