// src/pages/CocinaPage.jsx
import React from 'react';
import { usePedidos } from '../context/PedidosContext';
import '../styles/CocinaPage.css';

export default function CocinaPage() {
  const {pedidos, onActualizarEstado} = usePedidos();
  // FILTRO CLAVE: Solo mostramos en cocina los pedidos que NO estén listos
  // (es decir, los 'Pendiente' y 'Preparando'). Los 'Listo' se ocultan de aquí.
  const pedidosActivosCocina = pedidos.filter(
    (pedido) => pedido.estado !== 'Listo'
  );

  const cambiarEstadoSiguiente = (pedido) => {
    if (pedido.estado === 'Pendiente') {
      onActualizarEstado(pedido.id, 'Preparando');
    } else if (pedido.estado === 'Preparando') {
      // Al marcar como listo, guardamos el timestamp para el historial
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
          pedidosActivosCocina.map((pedido) => (
            <div key={pedido.id} className="pedido-card">
              <div className="pedido-header">
                <h3>{pedido.mesa}</h3>
                <span className="pedido-hora">🕒 {pedido.hora}</span>
              </div>

              <div className="pedido-body">
                <ul className="lista-items-cocina">
                  {pedido.items.map((item, index) => (
                    <li key={index} className="item-cocina-fila">
                      <span className="item-cantidad-badge">{item.quantity}x</span>
                      <span className="item-nombre">{item.name}</span>
                    </li>
                  ))}
                </ul>

                {pedido.nota && pedido.nota !== 'Ninguna' && (
                  <p className="pedido-nota">
                    <strong>⚠️ Nota:</strong> {pedido.nota}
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
          ))
        )}
      </div>
    </div>
  );
}