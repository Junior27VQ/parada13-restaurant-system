// src/pages/DashboardPage.jsx
import { useEffect, useState } from 'react';
import { usePedidos } from '../context/usePedidos';
import AdminMenuDiario from '../components/AdminMenuDiario';
import '../styles/DashboardPage.css';
import { useNavigate } from 'react-router-dom';
import { migrarRegistroVentas, SALES_STORAGE_KEYS } from '../utils/salesLedger';
import { obtenerFechaOperativa } from '../utils/clock';

const leerRegistroVentas = (pedidos, pagosRealizados) => {
  const ventasGuardadas = localStorage.getItem(SALES_STORAGE_KEYS.ventas);
  const cobrosGuardados = localStorage.getItem(SALES_STORAGE_KEYS.cobros);
  const migrado = migrarRegistroVentas({
    comprobantes: JSON.parse(localStorage.getItem('parada13-caja-comprobantes') || '[]'),
    pedidos,
    pagosRealizados,
    detallesCobro: JSON.parse(localStorage.getItem('parada13-caja-detalles-cobro') || '{}'),
  });
  const fusionar = (guardados, registrosMigrados) => {
    if (guardados === null) return registrosMigrados;
    const registros = JSON.parse(guardados);
    const ids = new Set(registros.map((registro) => registro.id));
    return [...registros, ...registrosMigrados.filter((registro) => !ids.has(registro.id))];
  };

  return {
    ventas: fusionar(ventasGuardadas, migrado.ventas),
    cobros: fusionar(cobrosGuardados, migrado.cobros),
  };
};

export default function DashboardPage() {
  const { listaPedidos, pagosRealizados } = usePedidos();
  const navigate = useNavigate();
  const [registroVentas, setRegistroVentas] = useState(
    () => leerRegistroVentas(listaPedidos, pagosRealizados),
  );

  useEffect(() => {
    const actualizarRegistro = (evento) => {
      if (
        evento.key === SALES_STORAGE_KEYS.ventas
        || evento.key === SALES_STORAGE_KEYS.cobros
        || evento.key === 'parada13-caja-comprobantes'
      ) {
        setRegistroVentas(leerRegistroVentas(listaPedidos, pagosRealizados));
      }
    };
    window.addEventListener('storage', actualizarRegistro);
    return () => window.removeEventListener('storage', actualizarRegistro);
  }, [listaPedidos, pagosRealizados]);

  const fechaHoy = obtenerFechaOperativa();
  const ventasHoy = registroVentas.ventas.filter((venta) => (
    venta.estado !== 'anulado'
    && (venta.fechaOperativa || obtenerFechaOperativa(new Date(venta.fechaVenta || venta.fecha))) === fechaHoy
  ));
  const cobrosHoy = registroVentas.cobros.filter((cobro) => (
    cobro.estado !== 'anulado'
    && (cobro.fechaOperativa || obtenerFechaOperativa(new Date(cobro.fecha))) === fechaHoy
  ));
  const totalVentas = ventasHoy.reduce((total, venta) => total + (Number(venta.total) || 0), 0);
  const totalCobrado = cobrosHoy.reduce((total, cobro) => total + (Number(cobro.montoRecibido) || 0), 0);
  const totalComandas = listaPedidos.length;
  let pendientesCount = 0;
  let preparandoCount = 0;
  let listosCount = 0;

  // Analizador de platos más pedidos
  const conteoPlatos = {};

  listaPedidos.forEach((pedido) => {
    if (pedido.estado === 'Pendiente') pendientesCount++;
    if (pedido.estado === 'Preparando') preparandoCount++;
    if (pedido.estado === 'Listo') listosCount++;
    pedido.items.forEach((item) => {
      const cantidad = item.quantity || 1;

      if (conteoPlatos[item.name]) {
        conteoPlatos[item.name] += cantidad;
      } else {
        conteoPlatos[item.name] = cantidad;
      }
    });
  });

  // Ordenar platos más vendidos de mayor a menor
  const platosPopulares = Object.entries(conteoPlatos)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5); // Top 5

  return (
    <div className="dashboard-container">
      <h2>📊 Dashboard General del Local</h2>
      <p className="dashboard-subtitle">Resumen ejecutivo y analítica de operaciones en tiempo real.</p>
      <div className="dashboard-report-shortcut">
        <h2>Control de Caja y Balance Diario</h2>
        <button
          type="button"
          onClick={() => navigate('/reporte-caja')} // O usando Link de react-router-dom
          className="dashboard-report-button"
        >
          📊 Ver Cierre y Reportes de Caja
        </button>
      </div>

      {/* Tarjetas de Estadísticas Principales */}
      <div className="dashboard-grid-stats">
        <div className="stat-card">
          <h4>Ventas registradas hoy</h4>
          <p className="stat-value success">${totalVentas.toFixed(2)}</p>
        </div>
        <div className="stat-card">
          <h4>Cobros recibidos hoy</h4>
          <p className="stat-value success">${totalCobrado.toFixed(2)}</p>
        </div>
        <div className="stat-card">
          <h4>Total Comandas Turno</h4>
          <p className="stat-value primary">{totalComandas}</p>
        </div>
        <div className="stat-card">
          <h4>Comandas Pendientes</h4>
          <p className="stat-value warning">{pendientesCount}</p>
        </div>
        <div className="stat-card">
          <h4>En Preparación / Listas</h4>
          <p className="stat-value info">{preparandoCount + listosCount}</p>
        </div>
      </div>

      <AdminMenuDiario />

      {/* Secciones de Análisis */}
      <div className="dashboard-sections-grid">
        {/* Top Platos Más Vendidos */}
        <div className="dashboard-box">
          <h3>🏆 Platos Más Solicitados del Turno</h3>
          {platosPopulares.length === 0 ? (
            <p className="dashboard-empty">Aún no hay datos de ventas registrados.</p>
          ) : (
            <ul className="top-platos-list">
              {platosPopulares.map(([nombre, cantidad], index) => (
                <li key={index} className="top-plato-item">
                  <span>{index + 1}. {nombre}</span>
                  <span className="top-plato-count">
                    {cantidad} unidades
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Estado Operativo Rápido */}
        <div className="dashboard-box">
          <h3>⚡ Estado Operativo de Cocina</h3>
          <div className="dashboard-status-list">
            <div className="dashboard-status-row">
              <span>🔴 Pendientes de iniciar:</span>
              <strong>{pendientesCount}</strong>
            </div>
            <div className="dashboard-status-row">
              <span>🟡 En preparación activa:</span>
              <strong>{preparandoCount}</strong>
            </div>
            <div className="dashboard-status-row">
              <span>🟢 Listos para servir:</span>
              <strong>{listosCount}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}