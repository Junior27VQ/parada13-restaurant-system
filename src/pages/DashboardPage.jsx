// src/pages/DashboardPage.jsx
import React from 'react';
import { usePedidos } from '../context/PedidosContext';
import '../styles/DashboardPage.css';
import { useNavigate } from 'react-router-dom';

export default function DashboardPage() {
  const { listaPedidos } = usePedidos();
  const navigate = useNavigate();

  // Cálculos analíticos basados en la información global
  let totalVentas = 0;
  let totalComandas = listaPedidos.length;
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
      const subtotal = item.price * cantidad;
      totalVentas += subtotal;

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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2>Control de Caja y Balance Diario</h2>
        <button 
          onClick={() => navigate('/reporte-caja')} // O usando Link de react-router-dom
          style={{ background: '#0284c7', color: 'white', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
        >
          📊 Ver Cierre y Reportes de Caja
        </button>
      </div>

      {/* Tarjetas de Estadísticas Principales */}
      <div className="dashboard-grid-stats">
        <div className="stat-card">
          <h4>Ventas Globales Estimadas</h4>
          <p className="stat-value success">${totalVentas.toFixed(2)}</p>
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

      {/* Secciones de Análisis */}
      <div className="dashboard-sections-grid">
        {/* Top Platos Más Vendidos */}
        <div className="dashboard-box">
          <h3>🏆 Platos Más Solicitados del Turno</h3>
          {platosPopulares.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '14px' }}>Aún no hay datos de ventas registrados.</p>
          ) : (
            <ul className="top-platos-list">
              {platosPopulares.map(([nombre, cantidad], index) => (
                <li key={index} className="top-plato-item">
                  <span style={{ fontWeight: '500' }}>{index + 1}. {nombre}</span>
                  <span style={{ background: '#f1f5f9', padding: '2px 8px', borderRadius: '6px', fontWeight: 'bold', color: '#0284c7' }}>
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
              <span>🔴 Pendientes de iniciar:</span>
              <strong>{pendientesCount}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
              <span>🟡 En preparación activa:</span>
              <strong>{preparandoCount}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
              <span>🟢 Listos para servir:</span>
              <strong>{listosCount}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}