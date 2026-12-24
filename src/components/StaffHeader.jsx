import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

const nombresRol = {
  admin: 'Administrador',
  dueño: 'Propietario',
  mesero: 'Mesero',
  cocina: 'Cocina',
  caja: 'Caja',
  providers: 'Inventario y compras',
};

export default function StaffHeader() {
  const { usuarioActual, logout } = useAuth();
  const inicial = usuarioActual?.nombre?.charAt(0).toUpperCase() || 'U';
  const nombreRol = nombresRol[usuarioActual?.role] || 'Personal';

  return (
    <div className="staff-header">
      <Link to="/" className="staff-brand" aria-label="Parada 13, volver al sitio público">
        <span className="staff-brand-mark">13</span>
        <span className="staff-brand-copy">
          <span className="staff-brand-name">PARADA 13 <small>BAR RESTAURANTE</small></span>
          <span className="staff-brand-subtitle">Marisquería y coctelería · Sistema POS</span>
        </span>
      </Link>

      <div className="staff-header-actions">
        <span className="staff-system-status">
          <span aria-hidden="true" />
          Sistema activo
        </span>
        <div className="staff-user">
          <span className="staff-user-avatar">{inicial}</span>
          <span className="staff-user-copy">
            <strong>{usuarioActual?.nombre || 'Usuario'}</strong>
            <small>{nombreRol}</small>
          </span>
        </div>
        <button className="staff-logout" type="button" onClick={logout}>
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
