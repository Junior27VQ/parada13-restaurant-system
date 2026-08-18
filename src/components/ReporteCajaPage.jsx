// src/pages/ReporteCajaPage.jsx
import React from 'react';
import { usePedidos } from '../context/PedidosContext';
import '../styles/ReporteCajaPage.css';

export default function ReporteCajaPage() {
  const { pedidos, pagosRealizados, onVaciarPedidos } = usePedidos();

  // 1. Filtramos estrictamente solo las comandas que YA tienen un estado de pago asignado
  const pedidosPagados = pedidos.filter((pedido) => pagosRealizados[pedido.id]);

  // 2. Validamos si ABSOLUTAMENTE TODAS las comandas existentes tienen un estado de pago
  const todasEstanPagadas = pedidos.length > 0 && pedidos.every((pedido) => pagosRealizados[pedido.id]);

  const handleExportarYLimpiar = () => {
    if (!todasEstanPagadas) {
      alert("⚠️ No se puede exportar ni limpiar el sistema: Hay comandas activas que aún no tienen un estado de pago asignado en Caja.");
      return;
    }

    if (window.confirm("¿Estás seguro de exportar el reporte? Esto vaciará y limpiará todas las comandas de la cocina, historial y caja para un nuevo turno.")) {
      alert("📥 ¡Reporte exportado con éxito! Limpiando el sistema...");
      if (onVaciarPedidos) {
        onVaciarPedidos();
      }
    }
  };

  return (
    <div className="reporte-caja-container">
      <div className="reporte-header-flex">
        <div>
          <h2>📊 Comandas Procesadas para Cierre</h2>
          <p style={{ color: '#64748b', margin: '4px 0 0 0' }}>
            Mostrando únicamente cuentas con estado de pago registrado ({pedidosPagados.length} de {pedidos.length}).
          </p>
        </div>
        
        {/* Botón condicional / deshabilitado si falta alguna comanda por pagar */}
        <button 
          onClick={handleExportarYLimpiar}
          disabled={!todasEstanPagadas || pedidos.length === 0}
          className="btn-exportar-global"
          style={{ 
            opacity: (!todasEstanPagadas || pedidos.length === 0) ? 0.6 : 1, 
            cursor: (!todasEstanPagadas || pedidos.length === 0) ? 'not-allowed' : 'pointer',
            backgroundColor: (!todasEstanPagadas || pedidos.length === 0) ? '#94a3b8' : '#16a34a'
          }}
        >
          {todasEstanPagadas && pedidos.length > 0 
            ? '📥 Exportar Excel / PDF & Limpiar Sistema 🚀' 
            : '🔒 Faltan cuentas por cobrar para exportar'}
        </button>
      </div>

      <div className="cuentas-grid" style={{ marginTop: '20px' }}>
        {pedidosPagados.length === 0 ? (
          <div className="sin-cuentas" style={{ background: 'white', padding: '30px', borderRadius: '12px', textAlign: 'center', width: '100%' }}>
            <p style={{ color: '#64748b', fontSize: '1rem' }}>
              📭 No hay comandas con estado de pago registrado en este momento. 
              <br/><span style={{ fontSize: '0.85rem' }}>(Las cuentas aparecerán aquí una vez que el cajero les asigne Efectivo, Transferencia o Sin Pagar).</span>
            </p>
          </div>
        ) : (
          pedidosPagados.map((pedido) => {
            const totalMesa = pedido.items.reduce((acc, curr) => acc + ((curr.customPrice !== undefined ? curr.customPrice : curr.price) * (curr.quantity || 1)), 0);
            const estadoPago = pagosRealizados[pedido.id];

            return (
              <div key={pedido.id} className="cuenta-card" style={{ borderTop: '4px solid #16a34a' }}>
                <div className="cuenta-header">
                  <h4>{pedido.mesa}</h4>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>Hora: {pedido.hora}</span>
                </div>

                <div className="cuenta-body">
                  <div style={{ marginBottom: '8px' }}>
                    <span className={`estado-pago-badge ${estadoPago}`} style={{ display: 'inline-block', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}>
                      {estadoPago === 'efectivo' && '✅ Pagado en Efectivo'}
                      {estadoPago === 'transferencia' && '✅ Pagado por Transferencia'}
                      {estadoPago === 'sin-pagar' && '⚠️ Marcado Como Sin Pagar'}
                    </span>
                  </div>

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
                        <li key={index} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '3px', padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
                          <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span><strong style={{ color: '#F24405' }}>[{item.quantity || 1}x]</strong> {item.name}</span>
                            <strong>${(precioFinal * (item.quantity || 1)).toFixed(2)}</strong>
                          </div>

                          {item.esMixto && (
                            <div style={{ fontSize: '11px', color: '#0284c7', background: '#f0f9ff', padding: '2px 6px', borderRadius: '4px', marginLeft: '22px', marginTop: '2px' }}>
                              <span>🐟 Mariscos: {mariscosActivos.join(', ') || 'Ninguno'}</span>
                            </div>
                          )}

                          {tieneAcoms && (
                            <div style={{ fontSize: '11px', color: '#64748b', paddingLeft: '22px' }}>
                              {esConTodo ? <span style={{ color: '#F24405' }}>✨ Con Todo</span> : <span>🥗 Acompañamientos: {acompaniamientosActivos.join(', ') || 'Ninguno'}</span>}
                            </div>
                          )}

                          {item.notaItem && (
                            <div style={{ fontSize: '11px', color: '#dc2626', background: '#fef2f2', padding: '2px 6px', borderRadius: '4px', marginLeft: '22px', marginTop: '2px' }}>
                              <strong>Nota plato:</strong> {item.notaItem}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {pedido.nota && pedido.nota !== 'Ninguna' && (
                    <p style={{ fontSize: '12px', color: '#991b1b', background: '#fef2f2', padding: '6px', borderRadius: '4px', margin: '8px 0' }}>
                      <strong>Nota General:</strong> {pedido.nota}
                    </p>
                  )}
                </div>

                <div className="cuenta-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '10px', borderRadius: '6px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#475569' }}>Total de la Cuenta:</span>
                  <strong style={{ color: '#16a34a', fontSize: '1.1rem' }}>${totalMesa.toFixed(2)}</strong>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}