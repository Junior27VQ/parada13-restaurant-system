// src/components/Sidebar.jsx
import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/Sidebar.css';

export default function Sidebar() {
  const { usuarioActual } = useAuth();
  const [colapsado, setColapsado] = useState(false);

  const rol = usuarioActual?.role; // 'mesero', 'cocina', 'caja', 'admin' (o dueño)

  return (
    <aside className={`sidebar ${colapsado ? 'collapsed' : ''}`}>
      <button 
        onClick={() => setColapsado(!colapsado)} 
        className="sidebar-logo-btn"
        title={colapsado ? "Expandir menú" : "Contraer menú"}
      >
        <div className="logo-icon-wrapper">
          🐱🔥
        </div>
        <div className="logo-text-container">
          <span className="logo-title">Parada 13</span>
          <span className="logo-subtitle">Bar Restaurante</span>
        </div>
      </button>

      <nav className="sidebar-nav">
        {/* Dashboard: Solo Admin / Dueño */}
        {(rol === 'admin' || rol === 'dueño') && (
          <NavLink to="/dashboard" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} title="Dashboard Analítico">
            <span className="icon">📊</span>
            <span>Dashboard Analítico</span>
          </NavLink>
        )}

        {/* Tomar Pedido: Mesero, Caja y Admin/Dueño */}
        {(rol === 'mesero' || rol === 'caja' || rol === 'admin' || rol === 'dueño') && (
          <NavLink to="/mesero" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} title="Tomar Pedido">
            <span className="icon">📋</span>
            <span>Tomar Pedido</span>
          </NavLink>
        )}

        {/* Cocina: Cocina y Admin/Dueño */}
        {(rol === 'cocina' || rol === 'admin' || rol === 'dueño') && (
          <NavLink to="/cocina" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} title="Cocina (KDS)">
            <span className="icon">🍳</span>
            <span>Cocina (KDS)</span>
          </NavLink>
        )}

        {/* Caja: Caja y Admin/Dueño */}
        {(rol === 'caja' || rol === 'admin' || rol === 'dueño') && (
          <NavLink to="/caja" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} title="Control de Caja">
            <span className="icon">💰</span>
            <span>Control de Caja</span>
          </NavLink>
        )}

        {/* Historial: Todos tienen acceso */}
        <NavLink to="/historial" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} title="Historial / Seguimiento">
          <span className="icon">📜</span>
          <span>Historial / Seguimiento</span>
        </NavLink>
      </nav>
    </aside>
  );
}