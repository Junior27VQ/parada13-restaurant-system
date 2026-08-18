// src/pages/CocinaPage.jsx
import React from 'react';
import { usePedidos } from '../context/PedidosContext';
import '../styles/CocinaPage.css';

// Diccionario local para mostrar los nombres legibles de los acompañamientos
const NOMBRES_ACOMPANAMIENTOS = {
  arroz: 'Arroz',
  menestra: 'Menestra',
  patacones: 'Patacones',
  maduro: 'Maduro',
  ensalada: 'Ensalada',
  aguacate: 'Aguacate',
  limon: 'Limón'
};

export default function CocinaPage() {
  const { pedidos, onActualizarEstado } = usePedidos();

  // Filtramos solo los pedidos que no estén listos
  const pedidosActivosCocina = pedidos.filter(
    (pedido) => pedido.estado !== 'Listo'
  );

  const cambiarEstadoSiguiente = (pedido) => {
    if (pedido.estado === 'Pendiente') {
      onActualizarEstado(pedido.id, 'Preparando');
    } else if (pedido.estado === 'Preparando') {
      onActualizarEstado(pedido.id, 'Listo', Date.now());
    }
  };

  return (
    <div className="cocina-container">
      <h2>Pantalla de Cocina (KDS) - Comandas Activas</h2>

      <div className="pedidos-grid">
        {pedidosActivosCocina.length === 0 ? (
          <div className="sin-pedidos">
            <p>🍳 No hay comandas pendientes de preparación en este momento.</p>
          </div>
        ) : (
          pedidosActivosCocina.map((pedido) => {
            // Filtramos los ítems para que la cocina solo vea platos que aceptan acompañamientos (omitiendo bebidas y postres)
            const itemsCocina = pedido.items.filter((item) => item.aceptaAcompañamientos);

            return (
              <div key={pedido.id} className="pedido-card">
                <div className="pedido-header">
                  <h3>{pedido.mesa}</h3>
                  <span className="pedido-hora">🕒 {pedido.hora}</span>
                </div>

                <div className="pedido-body">
                  {itemsCocina.length === 0 ? (
                    <p style={{ fontSize: '13px', color: '#64748b', fontStyle: 'italic', padding: '10px 0' }}>
                      Esta comanda solo contiene bebidas o extras (sin platos de cocina).
                    </p>
                  ) : (
                    <ul className="lista-items-cocina">
                      {itemsCocina.map((item, index) => {
                        const esConTodo = item.modoTodo;
                        const acompaniamientosActivos = item.acompaniamientos 
                          ? Object.entries(item.acompaniamientos)
                              .filter(([_, activo]) => activo)
                              .map(([key]) => NOMBRES_ACOMPANAMIENTOS[key] || key)
                          : [];

                        // Obtenemos los mariscos activos si el plato es mixto
                        const mariscosActivos = item.esMixto && item.mariscos
                          ? Object.entries(item.mariscos)
                              .filter(([_, activo]) => activo)
                              .map(([key]) => key.charAt(0).toUpperCase() + key.slice(1))
                          : [];

                        return (
                          <li key={index} className="item-cocina-fila" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px', padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
                            <div className="item-main-info" style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
                              <span className="item-cantidad-badge">{item.quantity}x</span>
                              <span className="item-nombre" style={{ fontWeight: '600' }}>{item.name}</span>
                            </div>

                            {/* Detalle de mariscos seleccionados (Si es un plato mixto) */}
                            {item.esMixto && (
                              <div style={{ fontSize: '12px', color: '#0284c7', background: '#f0f9ff', padding: '3px 8px', borderRadius: '4px', marginLeft: '28px', marginTop: '2px', width: 'calc(100% - 28px)', boxSizing: 'border-box', fontWeight: '500' }}>
                                <span>🐟 Mariscos: {mariscosActivos.length > 0 ? mariscosActivos.join(', ') : 'Ninguno'}</span>
                              </div>
                            )}

                            {/* Detalle de acompañamientos para el cocinero */}
                            <div className="item-acompaniamientos-cocina" style={{ fontSize: '12px', paddingLeft: '28px' }}>
                              {esConTodo ? (
                                <span className="badge-kds-con-todo" style={{ color: '#F24405', fontWeight: 'bold' }}>✨ Con Todo (Arroz, Patacones, etc.)</span>
                              ) : (
                                <span className="badge-kds-personalizado" style={{ color: '#64748b' }}>
                                  🥗 Acompañamientos: {acompaniamientosActivos.length > 0 ? acompaniamientosActivos.join(', ') : 'Ninguno'}
                                </span>
                              )}
                            </div>

                            {/* Mostrar la nota específica de este plato si el mesero la ingresó */}
                            {item.notaItem && (
                              <div style={{ fontSize: '12px', color: '#dc2626', background: '#fef2f2', padding: '3px 8px', borderRadius: '4px', marginLeft: '28px', marginTop: '2px', width: 'calc(100% - 28px)', boxSizing: 'border-box' }}>
                                <strong>⚠️ Nota plato:</strong> {item.notaItem}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {pedido.nota && pedido.nota !== 'Ninguna' && (
                    <p className="pedido-nota" style={{ background: '#fef2f2', color: '#991b1b', padding: '8px', borderRadius: '6px', marginTop: '10px' }}>
                      <strong>⚠️ Nota General de Comanda:</strong> {pedido.nota}
                    </p>
                  )}
                </div>

                <div className="pedido-footer">
                  <span className={`estado-badge ${pedido.estado.toLowerCase()}`}>
                    Estado: {pedido.estado}
                  </span>

                  {pedido.estado === 'Pendiente' && (
                    <button 
                      onClick={() => cambiarEstadoSiguiente(pedido)}
                      className="btn-accion-cocina preparar"
                    >
                      Empezar a Preparar 👨‍🍳
                    </button>
                  )}

                  {pedido.estado === 'Preparando' && (
                    <button 
                      onClick={() => cambiarEstadoSiguiente(pedido)}
                      className="btn-accion-cocina completar"
                    >
                      Marcar como Listo ✅
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}