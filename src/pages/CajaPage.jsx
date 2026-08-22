// src/pages/CajaPage.jsx
import React, { useState } from 'react';
import { usePedidos } from '../context/PedidosContext';
import ModalEditarPedido from '../components/ModalEditarPedido';
import '../styles/CajaPage.css';

export default function CajaPage() {
  const { pedidos, pagosRealizados, registrarPago, reabrirCuenta, onEliminarPedido } = usePedidos();
  const [pedidoAEditar, setPedidoAEditar] = useState(null);

  let ventasTotales = 0;
  let totalEfectivo = 0;
  let totalTransferencia = 0;
  let totalPendientes = 0;
  let totalSinPagar = 0;

  let pendientesCount = 0;
  let sinPagarCount = 0;
  let efectivoCount = 0;
  let transferenciaCount = 0;

  pedidos.forEach((pedido) => {
    const totalMesa = pedido.items.reduce((acc, curr) => {
      const precioItem = curr.customPrice !== undefined ? curr.customPrice : curr.price;
      return acc + (precioItem * (curr.quantity || 1));
    }, 0);

    const estadoPago = pagosRealizados[pedido.id];

    if (estadoPago === 'efectivo') {
      ventasTotales += totalMesa;
      totalEfectivo += totalMesa;
      efectivoCount += 1;
    } else if (estadoPago === 'transferencia') {
      ventasTotales += totalMesa;
      totalTransferencia += totalMesa;
      transferenciaCount += 1;
    } else if (estadoPago === 'sin-pagar') {
      totalSinPagar += totalMesa;
      sinPagarCount += 1;
    } else {
      totalPendientes += totalMesa;
      pendientesCount += 1;
    }
  });

  return (
    <div className="caja-container">
      <h2>Control de Caja y Balance Diario</h2>

      <div className="caja-resumen-grid">
        <div className="card-metrica">
          <span className="badge-contador">{pedidos.length}</span>
          <h4>Ventas Totales</h4>
          <p className="valor success">${ventasTotales.toFixed(2)}</p>
        </div>

        <div className="card-metrica">
          <span className="badge-contador">{efectivoCount}</span>
          <h4>Efectivo</h4>
          <p className="valor info">${totalEfectivo.toFixed(2)}</p>
        </div>

        <div className="card-metrica">
          <span className="badge-contador">{transferenciaCount}</span>
          <h4>Transferencia</h4>
          <p className="valor info">${totalTransferencia.toFixed(2)}</p>
        </div>

        <div className="card-metrica">
          <span className="badge-contador">{pendientesCount}</span>
          <h4>Pendientes</h4>
          <p className="valor warning">${totalPendientes.toFixed(2)}</p>
        </div>

        <div className="card-metrica">
          <span className="badge-contador">{sinPagarCount}</span>
          <h4>Sin Pagar (Fiados)</h4>
          <p className="valor danger">${totalSinPagar.toFixed(2)}</p>
        </div>
      </div>

      <div className="cuentas-section">
        <h3>Cuentas de Mesas Activas</h3>
        <div className="cuentas-grid">
          {pedidos.length === 0 ? (
            <div className="sin-cuentas"><p>💰 No hay cuentas activas en este momento.</p></div>
          ) : (
            pedidos.map((pedido) => {
              const totalMesa = pedido.items.reduce((acc, curr) => {
                const precioItem = curr.customPrice !== undefined ? curr.customPrice : curr.price;
                return acc + (precioItem * (curr.quantity || 1));
              }, 0);
              
              const estadoPago = pagosRealizados[pedido.id];

              return (
                <div key={pedido.id} className="cuenta-card">
                  <div className="cuenta-header">
                    <h4>{pedido.mesa}</h4>
                    <span className="cuenta-hora">Hora: {pedido.hora}</span>
                  </div>

                  <div className="cuenta-body">
                    <ul className="lista-items-cuenta">
                      {pedido.items.map((item, index) => {
                        const precioFinal = item.customPrice !== undefined ? item.customPrice : item.price;
                        const tieneAcoms = item.aceptaAcompañamientos && item.acompaniamientos;
                        const esConTodo = item.modoTodo;
                        const acompaniamientosActivos = tieneAcoms && !esConTodo
                          ? Object.entries(item.acompaniamientos).filter(([_, activo]) => activo).map(([key]) => key.charAt(0).toUpperCase() + key.slice(1))
                          : [];
                
                        const mariscosActivos = item.esMixto && item.mariscos
                          ? Object.entries(item.mariscos).filter(([_, activo]) => activo).map(([key]) => key.charAt(0).toUpperCase() + key.slice(1))
                          : [];

                        return (
                          <li key={index} className="item-cuenta-li">
                            <div className="item-fila-principal">
                              <span><strong className="item-cantidad">[{item.quantity || 1}x]</strong> {item.name}</span>
                              <strong>${(precioFinal * (item.quantity || 1)).toFixed(2)}</strong>
                            </div>

                            {item.esMixto && (
                              <div className="detalle-mariscos">
                                <span>🐟 Mariscos: {mariscosActivos.join(', ') || 'Ninguno'}</span>
                              </div>
                            )}

                            {tieneAcoms && (
                              <div className="detalle-acompaniamientos">
                                {esConTodo ? <span className="etiqueta-con-todo">✨ Con Todo</span> : <span>🥗 Acompañamientos: {acompaniamientosActivos.join(', ') || 'Ninguno'}</span>}
                              </div>
                            )}

                            {item.notaItem && (
                              <div className="detalle-nota-plato">
                                <strong>Nota plato:</strong> {item.notaItem}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>

                    {pedido.nota && pedido.nota !== 'Ninguna' && (
                      <p className="nota-general-pedido">
                        <strong>Nota General:</strong> {pedido.nota}
                      </p>
                    )}
                  </div>

                  <div className="cuenta-footer">
                    <div className="cuenta-total">
                      <span>Total a Pagar:</span>
                      <strong className="monto-total-pagar">${totalMesa.toFixed(2)}</strong>
                    </div>

                    {!estadoPago ? (
                      <div className="acciones-pago">
                        <span className="etiqueta-seleccionar-pago">Seleccionar Método de Pago:</span>
                        <div className="botones-pago-grid">
                          <button onClick={() => registrarPago(pedido.id, 'efectivo')} className="btn-pago btn-efectivo">💵 Efectivo</button>
                          <button onClick={() => registrarPago(pedido.id, 'transferencia')} className="btn-pago btn-transferencia">📱 Transferencia</button>
                          <button onClick={() => registrarPago(pedido.id, 'sin-pagar')} className="btn-pago btn-sin-pagar">⏳ Dejar Sin Pagar</button>
                          <button onClick={() => setPedidoAEditar(pedido)} className="btn-pago btn-editar-comanda">✏️ Editar Pedido</button>
                        </div>
                      </div>
                    ) : (
                      <div className="estado-pago-contenedor">
                        <div className={`estado-pago-badge ${estadoPago}`}>
                          {estadoPago === 'efectivo' && '✅ Pagado en Efectivo'}
                          {estadoPago === 'transferencia' && '✅ Pagado por Transferencia'}
                          {estadoPago === 'sin-pagar' && '⚠️ Marcado Como Sin Pagar'}
                        </div>
                        <button onClick={() => reabrirCuenta(pedido.id)} className="btn-reabrir">🔄 Cambiar / Reabrir Cuenta</button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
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