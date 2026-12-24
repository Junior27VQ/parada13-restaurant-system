// src/components/TomarPedido.jsx
import {
  calcularCargoEnvases,
  calcularSubtotalItems,
  contarEnvases,
  PRECIO_ENVASE_PARA_LLEVAR
} from '../utils/orderPricing';
import '../styles/TomarPedido.css';

export default function TomarPedido({
  pedido,
  mesaPersonalizada,
  setMesaPersonalizada,
  tipoServicio,
  setTipoServicio,
  comandasDisponibles,
  comandaSeleccionadaId,
  setComandaSeleccionadaId,
  comandaSeleccionada,
  siguienteNumeroComanda,
  mensaje,
  setMensaje,
  nota,
  setNota,
  cambiarCantidad,
  cambiarPrecioPersonalizado,
  togglePanelAcompaniamientos,
  handleAcompaniamientoChange,
  seleccionarTodo,
  enviarComanda,
  ACOMPANAMIENTOS_DISPONIBLES,
  MARISCOS_DISPONIBLES,
  numeroMesaSugerido,
  cambiarNotaItem,
  toggleNotaItem,
  togglePanelMariscos,
  handleMariscoChange
}) {
  const subtotal = calcularSubtotalItems(pedido);
  const cantidadEnvases = tipoServicio === 'para-llevar' ? contarEnvases(pedido) : 0;
  const cargoEnvases = calcularCargoEnvases(tipoServicio, pedido);
  const totalPedido = subtotal + cargoEnvases;
  const requierePreparacionCocina = pedido.some((item) => item.requierePreparacion);

  return (
    <div className="comanda-section-inner">
      <div className="comanda-header-top">
        <h3>Tomar Pedido</h3>
        <div className="tomar-pedido-selectores">
          <label className="selector-comanda-campo">
            Tipo de servicio
            <select
              value={tipoServicio}
              onChange={(event) => {
                setTipoServicio(event.target.value);
                setMensaje('');
              }}
            >
              <option value="local">En el local</option>
              <option value="para-llevar">Para llevar</option>
            </select>
          </label>

          {tipoServicio === 'local' && (
            <label className="selector-comanda-campo">
              Mesa
              <input
                type="number"
                placeholder={numeroMesaSugerido || 'Mesa 1'}
                value={mesaPersonalizada}
                onChange={(event) => {
                  setMesaPersonalizada(event.target.value);
                  setMensaje('');
                }}
                min="1"
                step="1"
              />
            </label>
          )}

          <label className="selector-comanda-campo">
            Agregar a una comanda existente
            <select
              value={comandaSeleccionadaId}
              onChange={(event) => {
                setComandaSeleccionadaId(event.target.value);
                setMensaje('');
              }}
            >
              <option value="">Nueva comanda (#{siguienteNumeroComanda})</option>
              {comandasDisponibles.map((comanda) => (
                <option key={comanda.id} value={comanda.id}>
                  #{comanda.numeroComanda} · {comanda.mesa} · {comanda.estado}
                </option>
              ))}
            </select>
          </label>
          {comandaSeleccionada && (
            <p className="ayuda-comanda-seleccionada">
              {comandaSeleccionada.estado === 'Pendiente'
                ? `Se agregarán los platos a la comanda #${comandaSeleccionada.numeroComanda}.`
                : comandaSeleccionada.estado === 'Preparando'
                  ? `La comanda #${comandaSeleccionada.numeroComanda} está preparándose; se creará una subcomanda nueva.`
                  : `La comanda #${comandaSeleccionada.numeroComanda} ya está lista; se creará una comanda nueva.`}
            </p>
          )}
          {tipoServicio === 'para-llevar' && (
            <p className="ayuda-envases">
              Envases: ${PRECIO_ENVASE_PARA_LLEVAR.toFixed(2)} por plato de comida.
            </p>
          )}
          {mensaje && <p className="mensaje-comanda" role="status">{mensaje}</p>}
        </div>
      </div>

      <div className="lista-comanda">
        {pedido.length === 0 ? (
          <p className="vacio">          No hay productos seleccionados</p>
        ) : (
          pedido.map((item) => (
            <div key={item.uniqueKey} className="comanda-item-card">
              <div className="comanda-row-top">
                <div className="comanda-info">
                  <span className="comanda-nombre" title={item.name}>{item.name}</span>
                  <div className="precio-modificable-container">
                    <span className="currency-symbol">$</span>
                    <input 
                      type="number" 
                      step="0.01" 
                      value={item.customPrice}
                      onChange={(e) => cambiarPrecioPersonalizado(item.uniqueKey, e.target.value)}
                      className="input-precio-editable"
                      title="Modificar precio unitario"
                    />
                  </div>
                </div>
                
                <div className="comanda-controles">
                  <button onClick={() => cambiarCantidad(item.uniqueKey, -1)} className="btn-qty menos">-</button>
                  <span className="qty-texto">{item.quantity}</span>
                  <button onClick={() => cambiarCantidad(item.uniqueKey, 1)} className="btn-qty mas">+</button>
                </div>
              </div>

              {/* Notas Individuales */}
              {item.aceptaAcompañamientos && (
                <>
                  <button 
                    type="button" 
                    onClick={() => toggleNotaItem(item.uniqueKey)}
                    className={`btn-toggle-nota ${item.notaItem ? 'con-nota' : ''}`}
                  >
                    {item.notaItem ? `💬 Nota: "${item.notaItem}"` : '✏️ Agregar nota al plato'}
                  </button>

                  {item.mostrarInputNota && (
                    <input 
                      type="text"
                      placeholder="Ej: Sin cebolla, bien frito..."
                      value={item.notaItem || ''}
                      onChange={(e) => cambiarNotaItem(item.uniqueKey, e.target.value)}
                      className="input-nota-item-especifica"
                    />
                  )}
                </>
              )}

              {/* Selección de Mariscos (Solo si es Mixto) */}
              {item.esMixto && (
                <div className="acompaniamientos-resumen-badge" onClick={() => togglePanelMariscos(item.uniqueKey)}>
                  <span>🐟 Seleccionar Mariscos</span>
                  <span className="flecha-toggle">{item.mostrarOpcionesMariscos ? '▲' : '▼'}</span>
                </div>
              )}
              {item.mostrarOpcionesMariscos && (
                <div className="acompaniamientos-panel">
                  {MARISCOS_DISPONIBLES.map(marisco => (
                    <label key={marisco.id} className="checkbox-label">
                      <input 
                        type="checkbox" 
                        checked={item.mariscos ? item.mariscos[marisco.id] : false} 
                        onChange={() => handleMariscoChange(item.uniqueKey, marisco.id)} 
                      />
                      {marisco.label}
                    </label>
                  ))}
                </div>
              )}

              {/* Sección de Acompañamientos */}
              {item.aceptaAcompañamientos && (
                <div 
                  className="acompaniamientos-resumen-badge" 
                  onClick={() => togglePanelAcompaniamientos(item.uniqueKey)}
                >
                  {item.modoTodo ? (
                    <span className="badge-con-todo">✨ Con Todo (Arroz, Patacones, etc.)</span>
                  ) : (
                    <div className="iconos-mini-container">
                      <span className="badge-label-mini">Acompañamientos:</span>
                      {ACOMPANAMIENTOS_DISPONIBLES.map(acom => (
                        item.acompaniamientos && item.acompaniamientos[acom.id] && (
                          <span key={acom.id} className="icono-mini" title={acom.label}>
                            {acom.icon}
                          </span>
                        )
                      ))}
                    </div>
                  )}
                  <span className="flecha-toggle">{item.mostrarOpciones ? '▲' : '▼'}</span>
                </div>
              )}

              {item.mostrarOpciones && item.aceptaAcompañamientos && (
                <div className="acompaniamientos-panel">
                  <div className="panel-header-opciones">
                    <span>Personalizar acompañamientos:</span>
                    <button type="button" onClick={() => seleccionarTodo(item.uniqueKey)} className="btn-con-todo-text">
                      Marcar Todo
                    </button>
                  </div>
                  <div className="checkboxes-grid">
                    {ACOMPANAMIENTOS_DISPONIBLES.map((acom) => (
                      <label key={acom.id} className={`checkbox-label ${item.acompaniamientos && item.acompaniamientos[acom.id] ? 'activo' : ''}`}>
                        <input 
                          type="checkbox"
                          checked={item.acompaniamientos ? item.acompaniamientos[acom.id] : false}
                          onChange={() => handleAcompaniamientoChange(item.uniqueKey, acom.id)}
                        />
                        <span>{acom.icon} {acom.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className="comanda-footer">
        <textarea
          placeholder="Notas generales de la comanda (opcional)..."
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          className="nota-input"
        />
        {tipoServicio === 'para-llevar' && cantidadEnvases > 0 && (
          <div className="desglose-envases">
            <span>Subtotal de productos:</span>
            <strong>${subtotal.toFixed(2)}</strong>
          </div>
        )}
        {tipoServicio === 'para-llevar' && cantidadEnvases > 0 && (
          <div className="desglose-envases">
            <span>Envases ({cantidadEnvases} × ${PRECIO_ENVASE_PARA_LLEVAR.toFixed(2)}):</span>
            <strong>${cargoEnvases.toFixed(2)}</strong>
          </div>
        )}
        <div className="total-text">
          <span>Total:</span>
          <strong>${totalPedido.toFixed(2)}</strong>
        </div>
        <button type="button" onClick={enviarComanda} className="btn-enviar">
          {requierePreparacionCocina ? 'Enviar a Cocina 🚀' : 'Registrar productos de reventa'}
        </button>
      </div>
    </div>
  );
}