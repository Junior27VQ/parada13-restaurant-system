// src/pages/CocinaPage.jsx
import { useState } from 'react';
import { usePedidos } from '../context/usePedidos';
import { currentTimestamp } from '../utils/clock';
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

const esPreparacionCocina = (item) => {
  const categoria = item.categoriaMenu?.toLowerCase();
  if (item.esReventa || categoria === 'reventa') return false;
  if (typeof item.requierePreparacion === 'boolean') return item.requierePreparacion;
  return Boolean(item.aceptaAcompañamientos || categoria === 'porciones');
};

const obtenerItemsCocina = (pedido) => (pedido.items || []).filter(esPreparacionCocina);

export default function CocinaPage() {
  const { pedidos, onActualizarEstado } = usePedidos();
  const [mensajeStock, setMensajeStock] = useState('');
  const [tipoMensajeStock, setTipoMensajeStock] = useState('success');

  const pedidosActivosCocina = pedidos.filter(
    (pedido) => pedido.estado !== 'Listo' && obtenerItemsCocina(pedido).length > 0
  );

  const cambiarEstadoSiguiente = (pedido) => {
    if (pedido.estado === 'Pendiente') {
      try {
        const resultado = onActualizarEstado(pedido.id, 'Preparando');
        const avisoSinReceta = resultado?.productosSinReceta?.length
          ? ` Sin escandallo (no se descontó stock): ${resultado.productosSinReceta.join(', ')}.`
          : '';
        setMensajeStock(
          resultado?.ingredientesDescontados
            ? `Comanda #${pedido.numeroComanda}: se descontó stock de ${resultado.ingredientesDescontados} insumo(s).${avisoSinReceta}`
            : `Comanda #${pedido.numeroComanda} en preparación.${avisoSinReceta}`,
        );
        setTipoMensajeStock(avisoSinReceta ? 'warning' : 'success');
      } catch (error) {
        setMensajeStock(error.message);
        setTipoMensajeStock('error');
      }
    } else if (pedido.estado === 'Preparando') {
      onActualizarEstado(pedido.id, 'Listo', currentTimestamp());
    }
  };

  return (
    <div className="cocina-container">
      <h2>Pantalla de Cocina (KDS) - Comandas Activas</h2>
      {mensajeStock && (
        <p className={`cocina-inventory-message ${tipoMensajeStock}`} role="status">
          {mensajeStock}
        </p>
      )}

      <div className="pedidos-grid">
        {pedidosActivosCocina.length === 0 ? (
          <div className="sin-pedidos">
            <p>🍳 No hay comandas pendientes de preparación en este momento.</p>
          </div>
        ) : (
          pedidosActivosCocina.map((pedido) => {
            const itemsCocina = obtenerItemsCocina(pedido);

            return (
              <div key={pedido.id} className="pedido-card">
                <div className="pedido-header">
                  <h3>#{pedido.numeroComanda} · {pedido.mesa}</h3>
                  <span className="pedido-hora">🕒 {pedido.hora}</span>
                </div>
                <p className="pedido-servicio">
                  Servicio: {pedido.tipoServicio === 'para-llevar' ? 'Para llevar' : 'En el local'}
                </p>

                <div className="pedido-body">
                  <ul className="lista-items-cocina">
                    {itemsCocina.map((item, index) => {
                      const esConTodo = item.modoTodo;
                      const acompaniamientosActivos = item.acompaniamientos
                        ? Object.entries(item.acompaniamientos)
                            .filter(([, activo]) => activo)
                            .map(([key]) => NOMBRES_ACOMPANAMIENTOS[key] || key)
                        : [];
                      const mariscosActivos = item.esMixto && item.mariscos
                        ? Object.entries(item.mariscos)
                            .filter(([, activo]) => activo)
                            .map(([key]) => key.charAt(0).toUpperCase() + key.slice(1))
                        : [];

                      return (
                        <li key={item.uniqueKey || index} className="item-cocina-fila">
                          <div className="item-main-info">
                            <span className="item-cantidad-badge">{item.quantity}x</span>
                            <span className="item-nombre">{item.name}</span>
                          </div>

                          {item.esMixto && (
                            <div className="cocina-detail-mariscos">
                              <span>🐟 Mariscos: {mariscosActivos.length > 0 ? mariscosActivos.join(', ') : 'Ninguno'}</span>
                            </div>
                          )}

                          {item.aceptaAcompañamientos && (
                            <div className="item-acompaniamientos-cocina">
                              {esConTodo ? (
                                <span className="badge-kds-con-todo">✨ Con Todo (Arroz, Patacones, etc.)</span>
                              ) : (
                                <span className="badge-kds-personalizado">
                                  🥗 Acompañamientos: {acompaniamientosActivos.length > 0 ? acompaniamientosActivos.join(', ') : 'Ninguno'}
                                </span>
                              )}
                            </div>
                          )}

                          {item.notaItem && (
                            <div className="cocina-item-note">
                              <strong>⚠️ Nota plato:</strong> {item.notaItem}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {pedido.nota && pedido.nota !== 'Ninguna' && (
                    <p className="pedido-nota">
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