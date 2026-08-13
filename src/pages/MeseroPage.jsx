// src/pages/MeseroPage.jsx
import React, { useState } from 'react';
import { MENU_COMPLETO } from '../data/menuData';
import { usePedidos } from '../context/PedidosContext';
import '../styles/MeseroPage.css';

export default function MeseroPage() {
  const { onEnviarPedido, pedidosActivos } = usePedidos();
  const [categoriaActiva, setCategoriaActiva] = useState(Object.keys(MENU_COMPLETO)[0]);
  const [pedido, setPedido] = useState([]);
  const [mesaPersonalizada, setMesaPersonalizada] = useState('');
  const [nota, setNota] = useState('');

  const agregarAlCarrito = (item) => {
    setPedido((prevPedido) => {
      const existe = prevPedido.find((p) => p.id === item.id);
      if (existe) {
        return prevPedido.map((p) =>
          p.id === item.id ? { ...p, quantity: p.quantity + 1 } : p
        );
      }
      return [...prevPedido, { ...item, quantity: 1 }];
    });
  };

  const cambiarCantidad = (id, delta) => {
    setPedido((prevPedido) => {
      return prevPedido
        .map((item) => {
          if (item.id === id) {
            const nuevaCantidad = item.quantity + delta;
            return nuevaCantidad > 0 ? { ...item, quantity: nuevaCantidad } : null;
          }
          return item;
        })
        .filter(Boolean);
    });
  };

  // Cálculo automático real: extrae los números de las mesas existentes y busca la siguiente libre
  const obtenerNumeroMesaAutomatico = () => {
    if (mesaPersonalizada) return `Mesa ${mesaPersonalizada}`;

    const numerosMesas = pedidosActivos.map((p) => {
      const match = p.mesa.match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    });

    const siguienteNumero = numerosMesas.length > 0 ? Math.max(...numerosMesas) + 1 : 1;
    return `Mesa ${siguienteNumero}`;
  };

  const enviarComanda = (e) => {
    e.preventDefault();
    if (pedido.length === 0) return alert('La comanda está vacía');

    const mesaAsignada = obtenerNumeroMesaAutomatico();

    const nuevaComanda = {
      id: Date.now(),
      mesa: mesaAsignada,
      items: pedido,
      nota: nota.trim() || 'Ninguna',
      estado: 'Pendiente',
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    onEnviarPedido(nuevaComanda);
    setPedido([]);
    setNota('');
    setMesaPersonalizada('');
    alert(`¡Pedido para ${mesaAsignada} enviado a cocina con éxito!`);
  };

  return (
    <div className="mesero-container">
      <div className="menu-section">
        <h2>Carta del Local - Mar y Sabor</h2>
        
        <div className="categorias-tabs">
          {Object.keys(MENU_COMPLETO).map((cat) => (
            <button
              key={cat}
              className={`tab-btn ${categoriaActiva === cat ? 'active' : ''}`}
              onClick={() => setCategoriaActiva(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="platos-grid">
          {MENU_COMPLETO[categoriaActiva].map((item) => (
            <div key={item.id} className="plato-card" onClick={() => agregarAlCarrito(item)}>
              <h4>{item.name}</h4>
              <span className="precio">${item.price.toFixed(2)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="comanda-section">
        <h3>Tomar Pedido</h3>
        
        <label>Número de Mesa (Opcional):</label>
        <input 
          type="number" 
          placeholder="Automático si se deja vacío" 
          value={mesaPersonalizada}
          onChange={(e) => setMesaPersonalizada(e.target.value)}
          className="mesa-select"
          min="1"
        />

        <div className="lista-comanda">
          {pedido.length === 0 ? (
            <p className="vacio">No hay platos seleccionados</p>
          ) : (
            pedido.map((item) => (
              <div key={item.id} className="comanda-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', borderBottom: '1px solid #eee', paddingBottom: '5px' }}>
                <div style={{ maxWidth: '140px' }}>
                  <span style={{ fontSize: '13px', fontWeight: '500' }}>{item.name}</span>
                  <div style={{ fontSize: '11px', color: '#16a34a' }}>${(item.price * item.quantity).toFixed(2)}</div>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button onClick={() => cambiarCantidad(item.id, -1)} style={{ background: '#fee2e2', color: '#dc2626', border: 'none', width: '24px', height: '24px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>-</button>
                  <span style={{ fontSize: '14px', fontWeight: 'bold', minWidth: '18px', textAlign: 'center' }}>{item.quantity}</span>
                  <button onClick={() => cambiarCantidad(item.id, 1)} style={{ background: '#dcfce7', color: '#16a34a', border: 'none', width: '24px', height: '24px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>+</button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="comanda-footer">
          <textarea
            placeholder="Notas especiales..."
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            className="nota-input"
          />
          <div className="total-text">
            <span>Total:</span>
            <strong>${pedido.reduce((acc, curr) => acc + (curr.price * curr.quantity), 0).toFixed(2)}</strong>
          </div>
          <button onClick={enviarComanda} className="btn-enviar">
            Enviar a Cocina 🚀
          </button>
        </div>
      </div>
    </div>
  );
}