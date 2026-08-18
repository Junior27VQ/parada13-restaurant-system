// src/App.jsx
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PedidosProvider } from './context/PedidosContext';

import LoginPage from './pages/LoginPage';
import MeseroPage from './pages/MeseroPage';
import CocinaPage from './pages/CocinaPage';
import CajaPage from './pages/CajaPage';
import HistorialComandasPage from './pages/HistorialComandasPage';
import DashboardPage from './pages/DashboardPage';
import Layout from './components/Layout';
import ReporteCajaPage from './components/ReporteCajaPage';

// Validación estricta por autenticación y roles
function RutaProtegida({ children, rolesPermitidos }) {
  const { usuarioActual } = useAuth();

  if (!usuarioActual) {
    return <Navigate to="/login" replace />;
  }

  // Si se especifican roles permitidos y el usuario no está en la lista, se redirige a su página principal
  if (rolesPermitidos && !rolesPermitidos.includes(usuarioActual.role)) {
    if (usuarioActual.role === 'mesero') return <Navigate to="/mesero" replace />;
    if (usuarioActual.role === 'cocina') return <Navigate to="/cocina" replace />;
    if (usuarioActual.role === 'caja') return <Navigate to="/caja" replace />;
    return <Navigate to="/historial" replace />;
  }

  return children;
}

function MainApp() {
  const { usuarioActual } = useAuth();

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        {/* Rutas Protegidas envueltas en el Layout */}
        <Route element={<RutaProtegida><Layout /></RutaProtegida>}>
          
          {/* Dashboard: Solo Admin / Dueño */}
          <Route 
            path="/dashboard" 
            element={
              <RutaProtegida rolesPermitidos={['admin', 'dueño']}>
                <DashboardPage />
              </RutaProtegida>
            } 
          />

          {/* MeseroPage: Mesero, Caja, Admin, Dueño */}
          <Route 
            path="/mesero" 
            element={
              <RutaProtegida rolesPermitidos={['mesero', 'caja', 'admin', 'dueño']}>
                <MeseroPage />
              </RutaProtegida>
            } 
          />

          {/* CocinaPage: Cocina, Admin, Dueño */}
          <Route 
            path="/cocina" 
            element={
              <RutaProtegida rolesPermitidos={['cocina', 'admin', 'dueño']}>
                <CocinaPage />
              </RutaProtegida>
            } 
          />

          {/* CajaPage: Caja, Admin, Dueño */}
          <Route 
            path="/caja" 
            element={
              <RutaProtegida rolesPermitidos={['caja', 'admin', 'dueño']}>
                <CajaPage />
              </RutaProtegida>
            } 
          />

          {/* HistorialComandasPage: Acceso para Todos */}
          <Route 
            path="/historial" 
            element={
              <RutaProtegida rolesPermitidos={['mesero', 'cocina', 'caja', 'admin', 'dueño']}>
                <HistorialComandasPage />
              </RutaProtegida>
            } 
          />

          {/* ReporteDiario: Acceso para Admin */}
            <Route 
              path="/reporte-caja" 
              element={
                <RutaProtegida rolesPermitidos={['admin', 'dueño']}>
                  <ReporteCajaPage />
                </RutaProtegida>
              } 
            />
        </Route>

        {/* Redirección inteligente al iniciar sesión */}
        <Route 
          path="/" 
          element={
            usuarioActual ? (
              usuarioActual.role === 'mesero' ? <Navigate to="/mesero" /> :
              usuarioActual.role === 'cocina' ? <Navigate to="/cocina" /> :
              usuarioActual.role === 'caja' ? <Navigate to="/caja" /> :
              <Navigate to="/dashboard" />
            ) : (
              <Navigate to="/login" />
            )
          } 
        />

        <Route path="*" element={<Navigate to="/login" />} />
      </Routes>
    </Router>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <PedidosProvider>
        <MainApp />
      </PedidosProvider>
    </AuthProvider>
  );
}