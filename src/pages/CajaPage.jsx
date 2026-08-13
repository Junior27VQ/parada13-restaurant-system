// src/pages/CajaPage.jsx
import React, { useState } from 'react';
import { usePedidos } from '../context/PedidosContext';
import '../styles/CajaPage.css';

export default function CajaPage() {
  const {pedidos, onEliminarPedido} = usePedidos();
  const [pagosRealizados, setPagosRealizados] = useState({});

  const registrarPago = (pedidoId, tipoPago) => {
    setPagosRealizados((prev) => ({
      ...prev,
      [pedidoId]: tipoPago
    }));
  };

  const reabrirCuenta = (pedidoId) => {
    setPagosRealizados((prev) => {
      const nuevo = { ...prev };
      delete nuevo[pedidoId];
      return nuevo;
    });
  };

  // Función para cancelar y eliminar un pedido por cancelación de cliente
  const handleEliminarPedido = (pedido) => {
    if (window.confirm(`¿Estás seguro de cancelar y eliminar el pedido de la ${pedido.mesa}? Se retirará de la cocina.`)) {
      onEliminarPedido(pedido.id);
      // Limpiar también su estado de pago local si existía
      setPagosRealizados((prev) => {
        const nuevo = { ...prev };
        delete nuevo[pedido.id];
        return nuevo;
      });
    }
  };

  // Cálculos para las tarjetas superiores de métricas
  let ventasTotales = 0;
  let totalEfectivo = 0;
  let totalTransferencia = 0;
  let pendientesCount = 0;
  let sinPagarCount = 0;

  pedidos.forEach((pedido) => {
    const totalMesa = pedido.items.reduce((acc, curr) => acc + (curr.price * (curr.quantity || 1)), 0);
    const estadoPago = pagosRealizados[pedido.id];

    if (estadoPago === 'efectivo') {
      ventasTotales += totalMesa;
      totalEfectivo += totalMesa;
    } else if (estadoPago === 'transferencia') {
      ventasTotales += totalMesa;
      totalTransferencia += totalMesa;
    } else if (estadoPago === 'sin-pagar') {
      sinPagarCount += 1;
    } else {
      pendientesCount += 1;
    }
  });

  return (
    <div className="caja-container">
      <h2>Control de Caja y Balance Diario</h2>

      {/* Tarjetas de Métricas / Resumen Superiores */}
      <div className="caja-resumen-grid">
        <div className="card-metrica">
          <h4>Ventas Totales</h4>
          <p className="valor success">${ventasTotales.toFixed(2)}</p>
        </div>
        <div className="card-metrica">
          <h4>Efectivo</h4>
          <p className="valor info">${totalEfectivo.toFixed(2)}</p>
        </div>
        <div className="card-metrica">
          <h4>Transferencia</h4>
          <p className="valor info">${totalTransferencia.toFixed(2)}</p>
        </div>
        <div className="card-metrica">
          <h4>Pendientes</h4>
          <p className="valor warning">{pendientesCount}</p>
        </div>
        <div className="card-metrica">
          <h4>Sin Pagar (Fiados)</h4>
          <p className="valor danger">{sinPagarCount}</p>
        </div>
      </div>

      {/* Sección de Cuentas Activas */}
      <div className="cuentas-section">
        <h3>Cuentas de Mesas Activas</h3>

        <div className="cuentas-grid">
          {pedidos.length === 0 ? (
            <div className="sin-cuentas">
              <p>💰 No hay cuentas activas en este momento.</p>
            </div>
          ) : (
            pedidos.map((pedido) => {
              const totalMesa = pedido.items.reduce((acc, curr) => acc + (curr.price * (curr.quantity || 1)), 0);
              const estadoPago = pagosRealizados[pedido.id];

              return (
                <div key={pedido.id} className="cuenta-card">
                  <div className="cuenta-header">
                    <h4>{pedido.mesa}</h4>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>Hora: {pedido.hora}</span>
                  </div>

                  <div className="cuenta-body">
                    <ul className="lista-items-cuenta">
                      {pedido.items.map((item, index) => (
                        <li key={index}>
                          <span>[{item.quantity || 1}x] {item.name}</span>
                          <strong>${(item.price * (item.quantity || 1)).toFixed(2)}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="cuenta-footer">
                    <div className="cuenta-total">
                      <span>Total a Pagar:</span>
                      <strong style={{ color: '#16a34a' }}>${totalMesa.toFixed(2)}</strong>
                    </div>

                    {/* Opciones de Pago */}
                    {!estadoPago ? (
                      <div className="acciones-pago">
                        <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 'bold' }}>Seleccionar Método de Pago:</span>
                        <div className="botones-pago-grid">
                          <button 
                            onClick={() => registrarPago(pedido.id, 'efectivo')}
                            className="btn-pago btn-efectivo"
                          >
                            💵 Efectivo
                          </button>
                          <button 
                            onClick={() => registrarPago(pedido.id, 'transferencia')}
                            className="btn-pago btn-transferencia"
                          >
                            📱 Transferencia
                          </button>
                          <button 
                            onClick={() => registrarPago(pedido.id, 'sin-pagar')}
                            className="btn-pago btn-sin-pagar"
                          >
                            ⏳ Dejar Sin Pagar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <div className={`estado-pago-badge ${estadoPago}`}>
                          {estadoPago === 'efectivo' && '✅ Pagado en Efectivo'}
                          {estadoPago === 'transferencia' && '✅ Pagado por Transferencia'}
                          {estadoPago === 'sin-pagar' && '⚠️ Marcado Como Sin Pagar'}
                        </div>
                        <button 
                          onClick={() => reabrirCuenta(pedido.id)}
                          className="btn-reabrir"
                        >
                          🔄 Cambiar / Reabrir Cuenta
                        </button>
                      </div>
                    )}

                    {/* Botón de Eliminar / Cancelar Comanda (Por si el cliente se retira) */}
                    {(pedido.estado === 'Pendiente' || pedido.estado === 'Preparando') && (
                        <button 
                        onClick={() => handleEliminarPedido(pedido)}
                        style={{
                            background: '#fee2e2',
                            color: '#dc2626',
                            border: '1px solid #fca5a5',
                            padding: '8px',
                            borderRadius: '6px',
                            fontWeight: 'bold',
                            fontSize: '13px',
                            cursor: 'pointer',
                            marginTop: '8px',
                            width: '100%'
                        }}
                        >
                        🗑️ Cancelar y Eliminar Comanda
                        </button>
                    )}
                    {/* Mensaje informativo si la comanda ya está lista */}
                    {pedido.estado === 'Listo' && (
                    <p style={{ 
                        fontSize: '11px', 
                        color: '#64748b', 
                        textAlign: 'center', 
                        marginTop: '8px', 
                        fontStyle: 'italic' 
                    }}>
                        * Esta comanda ya fue preparada y no puede ser eliminada.
                    </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}