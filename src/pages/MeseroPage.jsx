// src/pages/MeseroPage.jsx
import React, { useState } from 'react';
import { MENU_COMPLETO } from '../data/menuData';
import { usePedidos } from '../context/PedidosContext';
import { usePedidoActions } from '../hooks/usePedidoActions';
import { ACOMPANAMIENTOS_DISPONIBLES, MARISCOS_DISPONIBLES } from '../data/barData';
import TomarPedido from '../components/TomarPedido';
import '../styles/MeseroPage.css';

export default function MeseroPage() {
  const { onEnviarPedido, pedidosActivos } = usePedidos();
  const [categoriaActiva, setCategoriaActiva] = useState(Object.keys(MENU_COMPLETO)[0]);
  const [pedido, setPedido] = useState([]);
  const [mesaPersonalizada, setMesaPersonalizada] = useState('');
  const [nota, setNota] = useState('');

  const actions = usePedidoActions(setPedido, ACOMPANAMIENTOS_DISPONIBLES);

  const enviarComanda = (e) => {
    e.preventDefault();
    if (pedido.length === 0) return alert('La comanda está vacía');

    const mesaAsignada = mesaPersonalizada ? `Mesa ${mesaPersonalizada}` : calcularMesaSugerida();

    const itemsFinales = pedido.map(item => ({
      ...item,
      price: item.customPrice !== undefined ? item.customPrice : item.price
    }));

    const nuevaComanda = {
      id: Date.now(),
      mesa: mesaAsignada,
      items: itemsFinales,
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

  // Función auxiliar para calcular el número de mesa que se asignaría automáticamente
  const calcularMesaSugerida = () => {
    const numerosMesas = pedidosActivos.map((p) => {
      const match = p.mesa.match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    });
    const siguienteNumero = numerosMesas.length > 0 ? Math.max(...numerosMesas) + 1 : 1;
    return `Mesa ${siguienteNumero}`;
  };

  return (
    <div className="mesero-container">
      <div className="menu-section">
        <h2>Carta del Local - Parada 13</h2>
        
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
            <div key={item.id} className="plato-card" onClick={() => actions.agregarAlCarrito(item, categoriaActiva)}>
              <h4>{item.name}</h4>
              <span className="precio">${item.price.toFixed(2)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="comanda-section">
        <TomarPedido
          pedido={pedido}
          mesaPersonalizada={mesaPersonalizada}
          setMesaPersonalizada={setMesaPersonalizada}
          nota={nota}
          setNota={setNota}
          enviarComanda={enviarComanda}
          ACOMPANAMIENTOS_DISPONIBLES={ACOMPANAMIENTOS_DISPONIBLES}
          MARISCOS_DISPONIBLES={MARISCOS_DISPONIBLES}
          numeroMesaSugerido={calcularMesaSugerida()}
          {...actions}
        />
      </div>
    </div>
  );
}