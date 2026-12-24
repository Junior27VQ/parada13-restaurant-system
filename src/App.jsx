// src/App.jsx
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { PedidosProvider } from './context/PedidosContext';

import HomePage from './pages/HomePage';
import DesayunosAlmuerzosPage from './pages/DesayunosAlmuerzosPage';
import MenuALaCartaPage from './pages/MenuALaCartaPage';
import BebidasPostresPage from './pages/BebidasPostresPage';
import LoginPage from './pages/LoginPage';
import MeseroPage from './pages/MeseroPage';
import CocinaPage from './pages/CocinaPage';
import CajaPage from './pages/CajaPage';
import HistorialComandasPage from './pages/HistorialComandasPage';
import DashboardPage from './pages/DashboardPage';
import ConfiguracionPage from './pages/ConfiguracionPage';
import InventarioComprasPage from './pages/InventarioComprasPage';
import RentabilidadPage from './pages/RentabilidadPage';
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
    if (usuarioActual.role === 'providers') return <Navigate to="/inventario" replace />;
    return <Navigate to="/historial" replace />;
  }

  return children;
}

function MainApp() {
  const { usuarioActual } = useAuth();

  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/menu/desayunos-almuerzos" element={<DesayunosAlmuerzosPage />} />
        <Route path="/menu/a-la-carta" element={<MenuALaCartaPage />} />
        <Route path="/menu/bebidas-postres" element={<BebidasPostresPage />} />
        <Route
          path="/app"
          element={
            usuarioActual ? (
              usuarioActual.role === 'mesero' ? <Navigate to="/mesero" replace /> :
              usuarioActual.role === 'cocina' ? <Navigate to="/cocina" replace /> :
              usuarioActual.role === 'caja' ? <Navigate to="/caja" replace /> :
              usuarioActual.role === 'providers' ? <Navigate to="/inventario" replace /> :
              <Navigate to="/dashboard" replace />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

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

          <Route
            path="/configuracion"
            element={
              <RutaProtegida rolesPermitidos={['admin']}>
                <ConfiguracionPage />
              </RutaProtegida>
            }
          />

          <Route
            path="/inventario"
            element={
              <RutaProtegida rolesPermitidos={['admin', 'providers']}>
                <InventarioComprasPage />
              </RutaProtegida>
            }
          />

          <Route
            path="/rentabilidad"
            element={
              <RutaProtegida rolesPermitidos={['admin', 'dueño']}>
                <RentabilidadPage />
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

        <Route path="*" element={<Navigate to="/" replace />} />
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