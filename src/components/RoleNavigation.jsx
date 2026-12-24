import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

const enlaces = [
  {
    id: 'dashboard',
    texto: 'Resumen',
    icono: '▦',
    ruta: '/dashboard',
    roles: ['admin', 'dueño']
  },
  {
    id: 'pedidos',
    texto: 'Toma Pedidos POS',
    icono: '🧾',
    ruta: '/mesero',
    roles: ['mesero', 'caja', 'admin', 'dueño']
  },
  {
    id: 'cocina',
    texto: 'Cocina (KDS)',
    icono: '♨',
    ruta: '/cocina',
    roles: ['cocina', 'admin', 'dueño']
  },
  {
    id: 'caja',
    texto: 'Caja y facturación',
    icono: '▤',
    ruta: '/caja',
    roles: ['caja', 'admin', 'dueño']
  },
  {
    id: 'inventario-compras',
    texto: 'Inventario y compras',
    icono: '▧',
    ruta: '/inventario',
    roles: ['admin', 'providers']
  },
  {
    id: 'reportes',
    texto: 'Reportes y finanzas',
    icono: '↗',
    ruta: '/reporte-caja',
    roles: ['admin', 'dueño']
  },
  {
    id: 'rentabilidad',
    texto: 'Rentabilidad',
    icono: '$',
    ruta: '/rentabilidad',
    roles: ['admin', 'dueño'],
  },
  {
    id: 'historial',
    texto: 'Historial',
    icono: '◷',
    ruta: '/historial',
    roles: ['mesero', 'cocina', 'caja', 'admin', 'dueño']
  },
  {
    id: 'configuracion',
    texto: 'Configuración',
    icono: '⚙',
    ruta: '/configuracion',
    roles: ['admin']
  }
];

export default function RoleNavigation() {
  const { usuarioActual } = useAuth();
  const opcionesVisibles = enlaces.filter((enlace) =>
    enlace.roles.includes(usuarioActual?.role)
  );

  return (
    <nav className="role-navigation" aria-label="Navegación del personal">
      <div className="role-navigation-list">
        {opcionesVisibles.map((enlace) => (
          enlace.proximo ? (
            <span
              className="role-navigation-link is-upcoming"
              key={enlace.id}
              aria-disabled="true"
              title={enlace.title || 'Esta sección estará disponible próximamente'}
            >
              <span className="role-navigation-icon" aria-hidden="true">{enlace.icono}</span>
              <span>{enlace.texto}</span>
              <small>Próximamente</small>
            </span>
          ) : (
            <NavLink
              className={({ isActive }) =>
                `role-navigation-link ${isActive ? 'is-active' : ''}`
              }
              key={enlace.id}
              to={enlace.ruta}
            >
              <span className="role-navigation-icon" aria-hidden="true">{enlace.icono}</span>
              <span>{enlace.texto}</span>
            </NavLink>
          )
        ))}
      </div>
    </nav>
  );
}
