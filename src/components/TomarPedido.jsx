// src/components/TomarPedido.jsx
import React from 'react';
import '../styles/TomarPedido.css';

export default function TomarPedido({
  pedido,
  mesaPersonalizada,
  setMesaPersonalizada,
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
  // CÁLCULO TOTAL REACTIVO
  const totalPedido = pedido.reduce((acc, curr) => {
    const precio = parseFloat(curr.customPrice) ?? parseFloat(curr.price) ?? 0;
    return acc + (precio * curr.quantity);
  }, 0);

  return (
    <div className="comanda-section-inner">
      <div className="comanda-header-top">
        <h3>Tomar Pedido</h3>
        <label>Nº de Mesa:</label>
        <input 
          type="number" 
          placeholder='Opcional'
          value={mesaPersonalizada}
          onChange={(e) => setMesaPersonalizada(e.target.value)}
          className="mesa-select-compact"
          min="1"
        />
        <span className="badge-mesa-actual">
          📍 {mesaPersonalizada ? `Mesa ${mesaPersonalizada}` : (numeroMesaSugerido || 'Mesa 1')}
        </span>
      </div>

      <div className="lista-comanda">
        {pedido.length === 0 ? (
          <p className="vacio">No hay platos seleccionados</p>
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
        <div className="total-text">
          <span>Total:</span>
          <strong>${totalPedido.toFixed(2)}</strong>
        </div>
        <button onClick={enviarComanda} className="btn-enviar">
          Enviar a Cocina 🚀
        </button>
      </div>
    </div>
  );
}