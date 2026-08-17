// src/pages/MeseroPage.jsx
import React, { useState } from 'react';
import { MENU_COMPLETO } from '../data/menuData';
import { usePedidos } from '../context/PedidosContext';
import '../styles/MeseroPage.css';
import TomarPedido from '../components/TomarPedido';

// Definición de acompañamientos disponibles con sus respectivos iconos/abreviaturas
const ACOMPANAMIENTOS_DISPONIBLES = [
  { id: 'arroz', label: 'Arroz', icon: '🍚' },
  { id: 'menestra', label: 'Menestra', icon: '🍲' },
  { id: 'patacones', label: 'Patacones', icon: '🍌' },
  { id: 'maduro', label: 'Maduro', icon: '🍠' },
  { id: 'ensalada', label: 'Ensalada', icon: '🥗' },
  { id: 'aguacate', label: 'Aguacate', icon: '🥑' },
  { id: 'limon', label: 'Limón', icon: '🍋' },
];

export default function MeseroPage() {
  const { onEnviarPedido, pedidosActivos } = usePedidos();
  const [categoriaActiva, setCategoriaActiva] = useState(Object.keys(MENU_COMPLETO)[0]);
  const [pedido, setPedido] = useState([]);
  const [mesaPersonalizada, setMesaPersonalizada] = useState('');
  const [nota, setNota] = useState('');

  const agregarAlCarrito = (item) => {
    setPedido((prevPedido) => {
      // Creamos una clave única que combine el ID del plato Y la categoría (o si acepta acompañamientos)
      // Esto evita que productos de diferentes categorías con IDs repetidos se fusionen por error.
      const uniqueItemId = `${categoriaActiva}-${item.id}-${item.name}`;

      const existe = prevPedido.find((p) => p.uniqueKey === uniqueItemId);
      if (existe) {
        return prevPedido.map((p) =>
          p.uniqueKey === uniqueItemId ? { ...p, quantity: p.quantity + 1 } : p
        );
      }

      // Normalizamos el nombre de la categoría actual para evaluar las restricciones
      const catLower = categoriaActiva.toLowerCase();
      
      // Categorías que NO llevan acompañamientos (Bebidas, Extras/Porciones y Postres/Helados)
      const sinAcompañamientos = 
        catLower.includes('bebida') || 
        catLower.includes('extra') || 
        catLower.includes('porcion') || 
        catLower.includes('postre') || 
        catLower.includes('helado');

      const acompaniamientosPorDefecto = ACOMPANAMIENTOS_DISPONIBLES.reduce((acc, curr) => {
        acc[curr.id] = true;
        return acc;
      }, {});

      return [
        ...prevPedido, 
        { 
          ...item, 
          uniqueKey: uniqueItemId,
          quantity: 1, 
          customPrice: item.price, 
          aceptaAcompañamientos: !sinAcompañamientos, // Falso si pertenece a estas categorías
          acompaniamientos: !sinAcompañamientos ? acompaniamientosPorDefecto : {},
          modoTodo: !sinAcompañamientos,
          mostrarOpciones: false,
          notaItem: '',
          mostrarInputNota: false
        }
      ];
    });
  };

  const cambiarCantidad = (id, delta) => {
    setPedido((prevPedido) => {
      return prevPedido
        .map((item) => {
          if (item.uniqueKey === id) {
            const nuevaCantidad = item.quantity + delta;
            return nuevaCantidad > 0 ? { ...item, quantity: nuevaCantidad } : null;
          }
          return item;
        })
        .filter(Boolean);
    });
  };

  const cambiarPrecioPersonalizado = (id, nuevoPrecio) => {
    const precioNumerico = parseFloat(nuevoPrecio);
    setPedido((prevPedido) =>
      prevPedido.map((item) =>
        item.uniqueKey === id ? { ...item, customPrice: isNaN(precioNumerico) ? 0 : precioNumerico } : item
      )
    );
  };

  const togglePanelAcompaniamientos = (id) => {
    setPedido((prevPedido) =>
      prevPedido.map((item) =>
        item.uniqueKey === id ? { ...item, mostrarOpciones: !item.mostrarOpciones } : item
      )
    );
  };

  const handleAcompaniamientoChange = (uniqueKey, idAcompañamiento) => {
    setPedido((prevPedido) =>
      prevPedido.map((item) => {
        if (item.uniqueKey === uniqueKey) {
          const nuevosAcoms = {
            ...item.acompaniamientos,
            [idAcompañamiento]: !item.acompaniamientos[idAcompañamiento]
          };

          return {
            ...item,
            acompaniamientos: nuevosAcoms,
            modoTodo: false
          };
        }
        return item;
      })
    );
  };

  const seleccionarTodo = (uniqueKey) => {
    setPedido((prevPedido) =>
      prevPedido.map((item) => {
        if (item.uniqueKey === uniqueKey) {
          const todosTrue = ACOMPANAMIENTOS_DISPONIBLES.reduce((acc, curr) => {
            acc[curr.id] = true;
            return acc;
          }, {});
          return {
            ...item,
            acompaniamientos: todosTrue,
            modoTodo: true
          };
        }
        return item;
      })
    );
  };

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

  // Funciones para manejar notas por ítem
  const toggleNotaItem = (uniqueKey) => {
    setPedido((prevPedido) =>
      prevPedido.map((item) =>
        item.uniqueKey === uniqueKey ? { ...item, mostrarInputNota: !item.mostrarInputNota } : item
      )
    );
  };

  const cambiarNotaItem = (uniqueKey, nuevaNota) => {
    setPedido((prevPedido) =>
      prevPedido.map((item) =>
        item.uniqueKey === uniqueKey ? { ...item, notaItem: nuevaNota } : item
      )
    );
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
            <div key={item.id} className="plato-card" onClick={() => agregarAlCarrito(item)}>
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
          cambiarCantidad={cambiarCantidad}
          cambiarPrecioPersonalizado={cambiarPrecioPersonalizado}
          togglePanelAcompaniamientos={togglePanelAcompaniamientos}
          handleAcompaniamientoChange={handleAcompaniamientoChange}
          seleccionarTodo={seleccionarTodo}
          enviarComanda={enviarComanda}
          ACOMPANAMIENTOS_DISPONIBLES={ACOMPANAMIENTOS_DISPONIBLES}
          numeroMesaSugerido={calcularMesaSugerida()}
          cambiarNotaItem={cambiarNotaItem}
          toggleNotaItem={toggleNotaItem}
        />
      </div>
    </div>
  );
}