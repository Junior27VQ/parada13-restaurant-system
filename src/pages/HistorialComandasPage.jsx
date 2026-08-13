// src/pages/HistorialComandasPage.jsx
import React from 'react';
import { usePedidos } from '../context/PedidosContext';
import '../styles/HistorialComandasPage.css';

export default function HistorialComandasPage() {
  const { pedidos } = usePedidos();
  
  // Función auxiliar para calcular el tiempo transcurrido o duración total
  const calcularTiempoTranscurrido = (timestampInicio, timestampFin) => {
    const inicio = new Date(timestampInicio);
    const fin = timestampFin ? new Date(timestampFin) : new Date();
    const diferenciaMs = fin - inicio;
    
    const minutos = Math.floor(diferenciaMs / 60000);
    const segundos = Math.floor((diferenciaMs % 60000) / 1000);

    if (minutos === 0) {
      return `${segundos} segundos`;
    }
    return `${minutos} min ${segundos} seg`;
  };

  return (
    <div className="historial-container">
      <h2>📜 Seguimiento e Historial de Comandas</h2>
      <p style={{ color: '#64748b', marginTop: '-10px', marginBottom: '20px' }}>
        Vista de solo lectura para verificar estados, auditoría de errores y tiempos de preparación.
      </p>

      <div className="historial-grid">
        {pedidos.length === 0 ? (
          <div className="sin-historial">
            <p>📭 No hay comandas registradas en este turno.</p>
          </div>
        ) : (
          pedidos.map((pedido) => (
            <div key={pedido.id} className="historial-card">
              <div className="historial-header">
                <h4>{pedido.mesa}</h4>
                <span style={{ fontSize: '12px', color: '#cbd5e1' }}>Pedido a las: {pedido.hora}</span>
              </div>

              <div className="historial-body">
                <ul className="lista-items-historial">
                  {pedido.items.map((item, index) => (
                    <li key={index} className="item-historial-fila">
                      <span className="item-historial-badge">{item.quantity}x</span>
                      <span>{item.name}</span>
                    </li>
                  ))}
                </ul>

                {pedido.nota && pedido.nota !== 'Ninguna' && (
                  <p style={{ fontSize: '13px', color: '#991b1b', background: '#fef2f2', padding: '6px', borderRadius: '4px', margin: '8px 0' }}>
                    <strong>Nota:</strong> {pedido.nota}
                  </p>
                )}

                <div className="historial-tiempos">
                  <span>🕒 <strong>Tiempo transcurrido / total:</strong></span>
                  <span style={{ color: '#0284c7', fontWeight: 'bold' }}>
                    {calcularTiempoTranscurrido(pedido.id, pedido.tiempoListo)}
                  </span>
                </div>
              </div>

              <div className="historial-footer">
                <span style={{ fontSize: '13px', color: '#475569' }}>Estado actual:</span>
                <span className={`badge-estado-historial ${pedido.estado.toLowerCase()}`}>
                  {pedido.estado}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}