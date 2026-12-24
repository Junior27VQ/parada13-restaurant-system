// src/components/ModalEditarPedido.jsx
import { useState } from 'react';
import { usePedidos } from '../context/usePedidos';
import { createUniqueId } from '../utils/clock';
import { calcularCargoEnvases, contarEnvases } from '../utils/orderPricing';
import { 
  ACOMPANAMIENTOS_DISPONIBLES, 
  MARISCOS_DISPONIBLES, 
} from '../data/barData';
import { crearCatalogoConfigurado } from '../utils/productCatalog';
import '../styles/Modal.css';

export default function ModalEditarPedido({ pedido, onClose }) {
  const { onActualizarPedido } = usePedidos();
  const [productosReventa] = useState(() => crearCatalogoConfigurado().reventa);
  const [items, setItems] = useState(() =>
    pedido.items.map((item) => ({
      ...item,
      mariscos: item.mariscos ? { ...item.mariscos } : item.mariscos,
      acompaniamientos: item.acompaniamientos
        ? { ...item.acompaniamientos }
        : item.acompaniamientos
    }))
  );
  const [notaGeneral, setNotaGeneral] = useState(pedido.nota || '');

  // Estado para controlar el selector de agregar extras (bebidas/helados)
  const [mostrarSelectorExtras, setMostrarSelectorExtras] = useState(false);
  const [tipoExtraSeleccionado, setTipoExtraSeleccionado] = useState('no-alcohol');

  const cambiarCantidad = (index, delta) => {
    const nuevosItems = items.map((item) => ({ ...item }));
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
    const nuevosItems = items.map((item, index) =>
      index === itemIndex
        ? {
            ...item,
            mariscos: {
              ...item.mariscos,
              [mariscoId]: !item.mariscos?.[mariscoId]
            }
          }
        : item
    );
    setItems(nuevosItems);
  };

  const toggleAcomItem = (itemIndex, acompId) => {
    const nuevosItems = items.map((item, index) =>
      index === itemIndex
        ? {
            ...item,
            acompaniamientos: {
              ...item.acompaniamientos,
              [acompId]: !item.acompaniamientos?.[acompId]
            },
            modoTodo: false
          }
        : item
    );
    setItems(nuevosItems);
  };

  // Función para agregar una bebida o helado al pedido existente
  const agregarExtraAlPedido = (producto) => {
    const uniqueKey = createUniqueId();
    const nuevoItemExtra = {
      ...producto,
      uniqueKey,
      categoriaMenu: 'Reventa',
      categoriaReventa: producto.categoriaReventa || (
        tipoExtraSeleccionado === 'no-alcohol'
          ? 'Bebidas sin alcohol'
          : tipoExtraSeleccionado === 'alcohol'
            ? 'Bebidas con alcohol'
            : 'Helados y postres'
      ),
      esReventa: true,
      requierePreparacion: false,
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
      cantidadEnvases: contarEnvases(items),
      cargoEnvases: calcularCargoEnvases(pedido.tipoServicio, items),
      nota: notaGeneral.trim() || 'Ninguna' 
    });
    onClose();
  };

  // Lista combinada de opciones para el selector de adición rápida
  const listaExtrasActual = 
    tipoExtraSeleccionado === 'no-alcohol'
      ? productosReventa.filter((producto) => producto.categoriaReventa === 'Bebidas sin alcohol')
      : tipoExtraSeleccionado === 'alcohol'
        ? productosReventa.filter((producto) => producto.categoriaReventa === 'Bebidas con alcohol')
        : productosReventa.filter((producto) => (
          producto.categoriaReventa === 'Helados y postres'
        ));

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <h3>✏️ Editando Comanda - {pedido.mesa}</h3>
        
        <div className="modal-items-scroll">
          {items.map((item, idx) => (
            <div key={item.uniqueKey || idx} className="modal-item-edit-card">
              <div className="modal-item-header">
                <div>
                  <span className="modal-item-name">{item.name}</span>
                  {item.ml && <span className="modal-item-detail">({item.ml} ml)</span>}
                  <span className="modal-item-price">
                    ${(item.customPrice !== undefined ? item.customPrice : item.price).toFixed(2)}
                  </span>
                </div>
                
                <div className="modal-quantity-controls">
                  <button type="button" onClick={() => cambiarCantidad(idx, -1)} aria-label={`Quitar una unidad de ${item.name}`}>-</button>
                  <span className="modal-quantity-value">{item.quantity}</span>
                  <button type="button" onClick={() => cambiarCantidad(idx, 1)} aria-label={`Agregar una unidad de ${item.name}`}>+</button>
                  <button
                    type="button" 
                    onClick={() => eliminarItem(idx)} 
                    className="modal-delete-item"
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
              <div className="modal-item-note">
                <input 
                  type="text" 
                  placeholder="Nota específica del plato (ej. sin sal)..."
                  value={item.notaItem || ''}
                  onChange={(e) => {
                    const nuevosItems = items.map((item, index) =>
                      index === idx ? { ...item, notaItem: e.target.value } : item
                    );
                    setItems(nuevosItems);
                  }}
                  className="modal-note-input"
                />
              </div>
            </div>
          ))}
        </div>

        {/* SECCIÓN PARA AGREGAR NUEVAS BEBIDAS O POSTRES A LA CUENTA */}
        <div className="modal-extra-section">
          {!mostrarSelectorExtras ? (
            <button
              type="button"
              onClick={() => setMostrarSelectorExtras(true)}
              className="modal-add-extra"
            >
              ➕ Agregar producto de reventa a esta comanda
            </button>
          ) : (
            <div className="modal-extra-picker">
              <div className="modal-extra-picker-header">
                <select
                  value={tipoExtraSeleccionado} 
                  onChange={(e) => setTipoExtraSeleccionado(e.target.value)}
                  className="modal-extra-select"
                >
                  <option value="no-alcohol">Bebidas No Alcohólicas</option>
                  <option value="alcohol">Bebidas Alcohólicas</option>
                  <option value="helado">Helados / Postres</option>
                </select>
                <button type="button" onClick={() => setMostrarSelectorExtras(false)} className="modal-close-extra">✖ Cerrar</button>
              </div>

              <div className="modal-extra-grid">
                {listaExtrasActual.map((extra, index) => (
                  <button
                    key={`${tipoExtraSeleccionado}-${extra.id || index}`}
                    type="button"
                    onClick={() => agregarExtraAlPedido(extra)}
                    className="modal-extra-item"
                  >
                    <span className="modal-extra-name">{extra.name} {extra.ml ? `(${extra.ml}ml)` : ''}</span>
                    <span className="modal-extra-price">${extra.price.toFixed(2)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="modal-general-note">
          <label className="modal-general-note-label">Nota General de la Comanda:</label>
          <input 
            type="text" 
            value={notaGeneral}
            onChange={(e) => setNotaGeneral(e.target.value)}
            className="modal-general-note-input"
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