// src/context/AuthContext.jsx
import React, { createContext, useState, useContext } from 'react';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  // Intentamos recuperar la sesión guardada en localStorage si recargan la página
  const [usuarioActual, setUsuarioActual] = useState(() => {
    const sesionGuardada = localStorage.getItem('usuarioActual');
    return sesionGuardada ? JSON.parse(sesionGuardada) : null;
  });

  const login = (username, password) => {
    // Definimos los usuarios usando las variables de entorno de Vite
    const usuariosPermitidos = [
      { username: import.meta.env.VITE_ADMIN_USER, password: import.meta.env.VITE_ADMIN_PASS, role: 'admin', nombre: 'Administrador' },
      { username: import.meta.env.VITE_MESERO_USER, password: import.meta.env.VITE_MESERO_PASS, role: 'mesero', nombre: 'Mesero' },
      { username: import.meta.env.VITE_COCINA_USER, password: import.meta.env.VITE_COCINA_PASS, role: 'cocina', nombre: 'Cocinero' },
      { username: import.meta.env.VITE_CAJA_USER, password: import.meta.env.VITE_CAJA_PASS, role: 'caja', nombre: 'Cajero' },
    ];

    const encontrado = usuariosPermitidos.find(
      (u) => u.username === username && u.password === password
    );

    if (encontrado) {
      const usuarioSesion = { role: encontrado.role, nombre: encontrado.nombre };
      setUsuarioActual(usuarioSesion);
      localStorage.setItem('usuarioActual', JSON.stringify(usuarioSesion));
      return true;
    }

    return false;
  };

  const logout = () => {
    setUsuarioActual(null);
    localStorage.removeItem('usuarioActual');
  };

  return (
    <AuthContext.Provider value={{ usuarioActual, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);