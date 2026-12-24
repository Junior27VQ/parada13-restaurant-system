import { useAuth } from '../context/useAuth';
import { Link } from 'react-router-dom';
import logoParada13 from '../assets/Logo BRP13.png';
import '../styles/Navbar.css';

export default function Navbar({ mostrarAccesoPersonal = true }) {
  const { usuarioActual, logout } = useAuth();

  // Extraer la inicial del nombre para el avatar
  const inicial = usuarioActual?.nombre ? usuarioActual.nombre.charAt(0).toUpperCase() : 'U';

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <Link to="/" className="navbar-brand-link">
          <img src={logoParada13} alt="" />
          <span>Parada 13</span>
        </Link>
        <span className="navbar-slogan">Sabor de mar, fuego y tradición.</span>
      </div>

      {usuarioActual ? (
        <div className="navbar-user">
          <div className="user-profile">
            <div className="user-avatar">{inicial}</div>
            <div className="user-info">
              <span className="user-name">{usuarioActual.nombre}</span>
              <span className="user-role">{usuarioActual.role}</span>
            </div>
          </div>
          <Link to="/app" className="btn-login-nav">Ir al sistema</Link>
          <button onClick={logout} className="btn-logout">
            Cerrar Sesión
          </button>
        </div>
      ) : mostrarAccesoPersonal ? (
        <Link to="/login" className="btn-login-nav">Iniciar sesión</Link>
      ) : null}
    </nav>
  );
}