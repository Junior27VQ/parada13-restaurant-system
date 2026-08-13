import React from 'react';
import { useAuth } from '../context/AuthContext';
import '../styles/Navbar.css';

export default function Navbar() {
  const { usuarioActual, logout } = useAuth();

  if (!usuarioActual) return null;

  // Extraer la inicial del nombre para el avatar
  const inicial = usuarioActual.name ? usuarioActual.name.charAt(0).toUpperCase() : 'U';

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <h3>System Bar-Restaurante</h3>
      </div>
      
      <div className="navbar-user">
        <div className="user-profile">
          <div className="user-avatar">{inicial}</div>
          <div className="user-info">
            <span className="user-name">{usuarioActual.name}</span>
            <span className="user-role">{usuarioActual.role}</span>
          </div>
        </div>
        
        <button onClick={logout} className="btn-logout">
          Cerrar Sesión
        </button>
      </div>
    </nav>
  );
}