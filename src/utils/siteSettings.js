export const SITE_SETTINGS_KEY = 'parada13-site-settings';
export const SYSTEM_USERS_KEY = 'parada13-system-users';

export const crearConfiguracionSitioInicial = () => ({
  direccion: 'Bandera vía Rioverde',
  horarios: [
    { id: 'lunes', dia: 'Lunes', abierto: false, apertura: '07:00', cierre: '15:00' },
    { id: 'martes', dia: 'Martes', abierto: true, apertura: '07:00', cierre: '15:00' },
    { id: 'miercoles', dia: 'Miércoles', abierto: true, apertura: '07:00', cierre: '15:00' },
    { id: 'jueves', dia: 'Jueves', abierto: true, apertura: '07:00', cierre: '15:00' },
    { id: 'viernes', dia: 'Viernes', abierto: true, apertura: '07:00', cierre: '15:00' },
    { id: 'sabado', dia: 'Sábado', abierto: true, apertura: '06:30', cierre: '16:30' },
    { id: 'domingo', dia: 'Domingo', abierto: true, apertura: '06:30', cierre: '16:30' },
  ],
  aperturaLunesFeriado: true,
  avisosHorario: {
    feriadosLargos: 'En feriados largos, el personal toma dos días de descanso. Las fechas dependen del último día trabajado; confirma cuáles serán los días de atención.',
    cierresImprevistos: 'Por desastres naturales, remodelaciones u otras contingencias podemos cerrar, generalmente entre semana. Los sábados y domingos casi siempre atendemos; consulta antes de visitarnos.',
  },
  contactos: [
    { id: 'contacto-1', numero: '098 119 0922', llamada: '+593981190922', whatsapp: '593981190922' },
    { id: 'contacto-2', numero: '093 983 3518', llamada: '+593939833518', whatsapp: '593939833518' },
  ],
});

const leerJsonLocal = (clave) => {
  const valor = localStorage.getItem(clave);
  return valor === null ? null : JSON.parse(valor);
};

export const leerConfiguracionSitio = () => {
  const inicial = crearConfiguracionSitioInicial();
  const guardada = leerJsonLocal(SITE_SETTINGS_KEY);
  if (!guardada) return inicial;

  const diasGuardados = Array.isArray(guardada.horarios) ? guardada.horarios : [];
  return {
    ...inicial,
    ...guardada,
    horarios: inicial.horarios.map((diaInicial) => (
      diasGuardados.find((diaGuardado) => diaGuardado.id === diaInicial.id) || diaInicial
    )),
    avisosHorario: {
      ...inicial.avisosHorario,
      ...(guardada.avisosHorario || {}),
    },
    contactos: Array.isArray(guardada.contactos) ? guardada.contactos : inicial.contactos,
  };
};

export const guardarConfiguracionSitio = (configuracion) => {
  localStorage.setItem(SITE_SETTINGS_KEY, JSON.stringify(configuracion));
};

export const crearUsuariosIniciales = () => [
  {
    id: 'usuario-admin-inicial',
    username: import.meta.env.VITE_ADMIN_USER,
    password: import.meta.env.VITE_ADMIN_PASS,
    role: 'admin',
    nombre: 'Administrador',
  },
  {
    id: 'usuario-mesero-inicial',
    username: import.meta.env.VITE_MESERO_USER,
    password: import.meta.env.VITE_MESERO_PASS,
    role: 'mesero',
    nombre: 'Mesero',
  },
  {
    id: 'usuario-cocina-inicial',
    username: import.meta.env.VITE_COCINA_USER,
    password: import.meta.env.VITE_COCINA_PASS,
    role: 'cocina',
    nombre: 'Cocinero',
  },
  {
    id: 'usuario-caja-inicial',
    username: import.meta.env.VITE_CAJA_USER,
    password: import.meta.env.VITE_CAJA_PASS,
    role: 'caja',
    nombre: 'Cajero',
  },
  {
    id: 'usuario-proveedores-inicial',
    username: import.meta.env.VITE_PROVIDERS_USER,
    password: import.meta.env.VITE_PROVIDERS_PASS,
    role: 'providers',
    nombre: 'Inventario y compras',
  },
].filter((usuario) => usuario.username && usuario.password);

export const leerUsuariosSistema = () => {
  const usuariosGuardados = leerJsonLocal(SYSTEM_USERS_KEY);
  if (!usuariosGuardados) return crearUsuariosIniciales();

  const cuentaInventarioEnv = crearUsuariosIniciales().find(
    (usuario) => usuario.role === 'providers',
  );
  const cuentaInventarioGuardada = usuariosGuardados.some(
    (usuario) => usuario.id === cuentaInventarioEnv?.id
      || usuario.username === cuentaInventarioEnv?.username,
  );
  return cuentaInventarioEnv && !cuentaInventarioGuardada
    ? [...usuariosGuardados, cuentaInventarioEnv]
    : usuariosGuardados;
};

export const guardarUsuariosSistema = (usuarios) => {
  localStorage.setItem(SYSTEM_USERS_KEY, JSON.stringify(usuarios));
};
