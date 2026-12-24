// src/context/AuthContext.jsx
import { useState } from 'react';
import { AuthContext } from './auth-context';
import { leerUsuariosSistema } from '../utils/siteSettings';

export const AuthProvider = ({ children }) => {
  // Intentamos recuperar la sesión guardada en localStorage si recargan la página
  const [usuarioActual, setUsuarioActual] = useState(() => {
    const sesionGuardada = localStorage.getItem('usuarioActual');
    return sesionGuardada ? JSON.parse(sesionGuardada) : null;
  });

  const login = (username, password) => {
    const usuariosPermitidos = leerUsuariosSistema();
    const encontrado = usuariosPermitidos.find((usuario) => (
      usuario.username === username.trim()
      && usuario.password === password
    ));

    if (encontrado) {
      const usuarioSesion = {
        id: encontrado.id,
        username: encontrado.username,
        role: encontrado.role,
        nombre: encontrado.nombre,
      };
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

  const actualizarUsuarioSesion = (usuario) => {
    const sesionActualizada = {
      id: usuario.id,
      username: usuario.username,
      role: usuario.role,
      nombre: usuario.nombre,
    };
    setUsuarioActual(sesionActualizada);
    localStorage.setItem('usuarioActual', JSON.stringify(sesionActualizada));
  };

  return (
    <AuthContext.Provider value={{
      usuarioActual,
      login,
      logout,
      actualizarUsuarioSesion,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
