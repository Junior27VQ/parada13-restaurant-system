// src/pages/HistorialComandasPage.jsx
import React, { useState } from 'react';
import { usePedidos } from '../context/PedidosContext';
import { useAuth } from '../context/AuthContext';
import ModalEditarPedido from '../components/ModalEditarPedido';
import '../styles/HistorialComandasPage.css';


export default function HistorialComandasPage() {
  const { pedidos } = usePedidos();
  const { usuarioActual } = useAuth();
  const [pedidoAEditar, setPedidoAEditar] = useState(null);
  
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
                
                <div>
                  {usuarioActual.role === 'admin' && (
                  <button className='btn-editar-comanda'
                    onClick={() => setPedidoAEditar(pedido) }> Editar / Actualizar</button>
                  )}
                </div>
                <span style={{ fontSize: '12px', color: '#cbd5e1' }}>Pedido a las: {pedido.hora}</span>
              </div>
              

              <div className="historial-body">
                <ul className="lista-items-historial">
                  {pedido.items.map((item, index) => {
                    // Verificamos si tiene acompañamientos personalizados o "Con todo"
                    const tieneAcoms = item.aceptaAcompañamientos && item.acompaniamientos;
                    const esConTodo = item.modoTodo;
                    
                    // Extraemos los nombres de los acompañamientos activos si no está en modo "con todo"
                    const acompaniamientosActivos = tieneAcoms && !esConTodo 
                      ? Object.entries(item.acompaniamientos)
                          .filter(([_, activo]) => activo)
                          .map(([key]) => key.charAt(0).toUpperCase() + key.slice(1))
                      : [];
                    const mariscosActivos = item.esMixto && item.mariscos
                      ? Object.entries(item.mariscos)
                          .filter(([_, activo]) => activo)
                          .map(([key]) => key.charAt(0).toUpperCase() + key.slice(1))
                      : [];

                    return (
                      <li key={index} className="item-historial-fila" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px', padding: '8px 0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="item-historial-badge">{item.quantity}x</span>
                            <span style={{ fontWeight: '600' }}>{item.name}</span>
                          </div>
                          <span style={{ fontSize: '13px', color: '#16a34a', fontWeight: 'bold' }}>
                            ${(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>

                        {/* Detalle de mariscos seleccionados (Si es un plato mixto) */}
                        {item.esMixto && (
                          <div style={{ fontSize: '12px', color: '#0284c7', background: '#f0f9ff', padding: '3px 8px', borderRadius: '4px', marginLeft: '28px', marginTop: '2px', width: 'calc(100% - 28px)', boxSizing: 'border-box', fontWeight: '500' }}>
                            <span>🐟 Mariscos: {mariscosActivos.length > 0 ? mariscosActivos.join(', ') : 'Ninguno'}</span>
                          </div>
                        )}

                        {/* Mostrar acompañamientos detallados en el historial */}
                        {tieneAcoms && (
                          <div style={{ fontSize: '11px', color: '#64748b', paddingLeft: '28px' }}>
                            {esConTodo ? (
                              <span style={{ color: '#F24405' }}>✨ Con Todo (Arroz, Menestra, etc.)</span>
                            ) : (
                              <span>🥗 Acompañamientos: {acompaniamientosActivos.join(', ') || 'Ninguno'}</span>
                            )}
                          </div>
                        )}

                        {/* Mostrar la nota específica del plato si existe */}
                        {item.notaItem && (
                          <div style={{ fontSize: '11px', color: '#dc2626', background: '#fef2f2', padding: '2px 6px', borderRadius: '4px', marginLeft: '28px', marginTop: '2px' }}>
                            <strong>Nota plato:</strong> {item.notaItem}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {/* Nota general de la comanda */}
                {pedido.nota && pedido.nota !== 'Ninguna' && (
                  <p style={{ fontSize: '13px', color: '#991b1b', background: '#fef2f2', padding: '6px', borderRadius: '4px', margin: '8px 0' }}>
                    <strong>Nota General:</strong> {pedido.nota}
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
      {pedidoAEditar && (
        <ModalEditarPedido
          pedido={pedidoAEditar}
          onClose={() => setPedidoAEditar(null)}
        />
      )}
    </div>
  );
}