// src/components/ModalEditarPedido.jsx
import React, { useState } from 'react';
import { usePedidos } from '../context/PedidosContext';
import { 
  ACOMPANAMIENTOS_DISPONIBLES, 
  MARISCOS_DISPONIBLES, 
  bebidasNoAlcoholicas, 
  bebidasAlcoholicas, 
  helados 
} from '../data/barData';
import '../styles/Modal.css';

export default function ModalEditarPedido({ pedido, onClose }) {
  const { onActualizarPedido } = usePedidos();
  const [items, setItems] = useState([...pedido.items]);
  const [notaGeneral, setNotaGeneral] = useState(pedido.nota || '');

  // Estado para controlar el selector de agregar extras (bebidas/helados)
  const [mostrarSelectorExtras, setMostrarSelectorExtras] = useState(false);
  const [tipoExtraSeleccionado, setTipoExtraSeleccionado] = useState('no-alcohol');

  const cambiarCantidad = (index, delta) => {
    const nuevosItems = [...items];
    const nuevaCant = (nuevosItems[index].quantity || 1) + delta;
    if (nuevaCant >= 1) {
      nuevosItems[index].quantity = nuevaCant;
      setItems(nuevosItems);
    }
  };

  const eliminarItem = (index) => {
    const nuevosItems = items.filter((_, i) => i !== index);
    setItems(nuevosItems);
  };

  const toggleMariscoItem = (itemIndex, mariscoId) => {
    const nuevosItems = [...items];
    const item = nuevosItems[itemIndex];
    item.mariscos = {
      ...item.mariscos,
      [mariscoId]: !item.mariscos?.[mariscoId]
    };
    setItems(nuevosItems);
  };

  const toggleAcomItem = (itemIndex, acompId) => {
    const nuevosItems = [...items];
    const item = nuevosItems[itemIndex];
    item.acompaniamientos = {
      ...item.acompaniamientos,
      [acompId]: !item.acompaniamientos?.[acompId]
    };
    item.modoTodo = false;
    setItems(nuevosItems);
  };

  // Función para agregar una bebida o helado al pedido existente
  const agregarExtraAlPedido = (producto) => {
    const uniqueKey = `extra-${Date.now()}-${producto.name}`;
    const nuevoItemExtra = {
      ...producto,
      uniqueKey,
      quantity: 1,
      customPrice: producto.price,
      aceptaAcompañamientos: false,
      esMixto: false,
      notaItem: ''
    };
    setItems([...items, nuevoItemExtra]);
    setMostrarSelectorExtras(false);
  };

  const guardarCambios = () => {
    onActualizarPedido(pedido.id, { 
      ...pedido, 
      items, 
      nota: notaGeneral.trim() || 'Ninguna' 
    });
    onClose();
  };

  // Lista combinada de opciones para el selector de adición rápida
  const listaExtrasActual = 
    tipoExtraSeleccionado === 'no-alcohol' ? bebidasNoAlcoholicas :
    tipoExtraSeleccionado === 'alcohol' ? bebidasAlcoholicas : helados;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '700px' }}>
        <h3>✏️ Editando Comanda - {pedido.mesa}</h3>
        
        <div style={{ maxHeight: '50vh', overflowY: 'auto', paddingRight: '5px' }}>
          {items.map((item, idx) => (
            <div key={item.uniqueKey || idx} className="modal-item-edit-card">
              <div className="modal-item-header">
                <div>
                  <span style={{ fontWeight: 'bold', color: '#1e293b' }}>{item.name}</span>
                  {item.ml && <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '6px' }}>({item.ml} ml)</span>}
                  <span style={{ fontSize: '12px', color: '#16a34a', fontWeight: 'bold', marginLeft: '10px' }}>
                    ${(item.customPrice !== undefined ? item.customPrice : item.price).toFixed(2)}
                  </span>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button type="button" onClick={() => cambiarCantidad(idx, -1)} style={{ padding: '2px 8px' }}>-</button>
                  <span style={{ fontWeight: 'bold' }}>{item.quantity}</span>
                  <button type="button" onClick={() => cambiarCantidad(idx, 1)} style={{ padding: '2px 8px' }}>+</button>
                  <button 
                    type="button" 
                    onClick={() => eliminarItem(idx)} 
                    style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', marginLeft: '6px' }}
                    title="Eliminar plato de la comanda"
                  >
                    🗑️
                  </button>
                </div>
              </div>

              {/* Mariscos si es Mixto */}
              {item.esMixto && (
                <div>
                  <span className="modal-subseccion">🐟 Mariscos:</span>
                  <div className="modal-checkboxes-inline">
                    {MARISCOS_DISPONIBLES.map(m => (
                      <label key={m.id}>
                        <input 
                          type="checkbox" 
                          checked={!!item.mariscos?.[m.id]} 
                          onChange={() => toggleMariscoItem(idx, m.id)}
                        />
                        {m.label}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Acompañamientos */}
              {item.aceptaAcompañamientos && (
                <div>
                  <span className="modal-subseccion">🥗 Acompañamientos:</span>
                  <div className="modal-checkboxes-inline">
                    {ACOMPANAMIENTOS_DISPONIBLES.map(a => (
                      <label key={a.id}>
                        <input 
                          type="checkbox" 
                          checked={!!item.acompaniamientos?.[a.id]} 
                          onChange={() => toggleAcomItem(idx, a.id)}
                        />
                        {a.icon} {a.label}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Nota específica */}
              <div style={{ marginTop: '4px' }}>
                <input 
                  type="text" 
                  placeholder="Nota específica del plato (ej. sin sal)..."
                  value={item.notaItem || ''}
                  onChange={(e) => {
                    const nuevosItems = [...items];
                    nuevosItems[idx].notaItem = e.target.value;
                    setItems(nuevosItems);
                  }}
                  style={{ width: '100%', padding: '4px 8px', fontSize: '12px', border: '1px solid #cbd5e1', borderRadius: '4px' }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* SECCIÓN PARA AGREGAR NUEVAS BEBIDAS O POSTRES A LA CUENTA */}
        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
          {!mostrarSelectorExtras ? (
            <button 
              type="button" 
              onClick={() => setMostrarSelectorExtras(true)}
              style={{ width: '100%', background: '#0284c7', color: 'white', border: 'none', padding: '8px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
            >
              ➕ Agregar Bebida o Postre a esta Comanda
            </button>
          ) : (
            <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <select 
                  value={tipoExtraSeleccionado} 
                  onChange={(e) => setTipoExtraSeleccionado(e.target.value)}
                  style={{ padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                >
                  <option value="no-alcohol">Bebidas No Alcohólicas</option>
                  <option value="alcohol">Bebidas Alcohólicas</option>
                  <option value="helado">Helados / Postres</option>
                </select>
                <button type="button" onClick={() => setMostrarSelectorExtras(false)} style={{ background: 'transparent', border: 'none', color: '#dc2626', fontWeight: 'bold', cursor: 'pointer' }}>✖ Cerrar</button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', maxHeight: '120px', overflowY: 'auto' }}>
                {listaExtrasActual.map((extra, index) => (
                  <button 
                    key={`${tipoExtraSeleccionado}-${extra.id || index}`} 
                    type="button" 
                    onClick={() => agregarExtraAlPedido(extra)}
                    style={{ background: 'white', border: '1px solid #cbd5e1', padding: '6px', borderRadius: '4px', textAlign: 'left', cursor: 'pointer', fontSize: '12px' }}
                  >
                    <div style={{ fontWeight: '600' }}>{extra.name} {extra.ml ? `(${extra.ml}ml)` : ''}</div>
                    <div style={{ color: '#16a34a', fontWeight: 'bold' }}>${extra.price.toFixed(2)}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div>
          <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#475569' }}>Nota General de la Comanda:</label>
          <input 
            type="text" 
            value={notaGeneral}
            onChange={(e) => setNotaGeneral(e.target.value)}
            style={{ width: '100%', padding: '6px', marginTop: '4px', border: '1px solid #cbd5e1', borderRadius: '6px' }}
          />
        </div>

        <div className="modal-actions">
          <button type="button" onClick={onClose}>Cancelar</button>
          <button type="button" onClick={guardarCambios} className="btn-save">Guardar Cambios 🚀</button>
        </div>
      </div>
    </div>
  );
}