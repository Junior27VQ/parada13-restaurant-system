// src/pages/MeseroPage.jsx
import { useState } from 'react';
import { usePedidos } from '../context/usePedidos';
import { usePedidoActions } from '../hooks/usePedidoActions';
import { createUniqueId, currentTimestamp, obtenerFechaOperativa } from '../utils/clock';
import { obtenerNumeroBase } from '../utils/orderLogic';
import {
  ACOMPANAMIENTOS_DISPONIBLES,
  MARISCOS_DISPONIBLES,
} from '../data/barData';
import { crearCatalogoConfigurado } from '../utils/productCatalog';
import TomarPedido from '../components/TomarPedido';
import '../styles/MeseroPage.css';

export default function MeseroPage() {
  const { onEnviarPedido, pedidosActivos } = usePedidos();
  const [MENU_MESERO] = useState(() => crearCatalogoConfigurado().menu);
  const [categoriaActiva, setCategoriaActiva] = useState(Object.keys(MENU_MESERO)[0]);
  const [pedido, setPedido] = useState([]);
  const [mesaPersonalizada, setMesaPersonalizada] = useState('');
  const [tipoServicio, setTipoServicio] = useState('local');
  const [comandaSeleccionadaId, setComandaSeleccionadaId] = useState('');
  const [nota, setNota] = useState('');
  const [mensaje, setMensaje] = useState('');
  const fechaOperativa = obtenerFechaOperativa();

  const actions = usePedidoActions(setPedido, ACOMPANAMIENTOS_DISPONIBLES);
  const pedidosDelDia = pedidosActivos.filter(
    (comanda) => comanda.fechaOperativa === fechaOperativa
  );
  const comandaSeleccionada = pedidosDelDia.find(
    (comanda) => String(comanda.id) === String(comandaSeleccionadaId)
  );
  const comandasDisponibles = pedidosDelDia.filter((comanda) => {
    if (
      !['Pendiente', 'Preparando'].includes(comanda.estado) ||
      comanda.tipoServicio !== tipoServicio
    ) {
      return false;
    }

    return tipoServicio !== 'local' ||
      !mesaPersonalizada ||
      comanda.mesa === `Mesa ${mesaPersonalizada}`;
  });
  const siguienteNumeroComanda = Math.max(
    0,
    ...pedidosDelDia.map(obtenerNumeroBase).filter(Number.isInteger)
  ) + 1;

  const enviarComanda = (e) => {
    e.preventDefault();
    if (pedido.length === 0) {
      setMensaje('Agrega al menos un producto antes de enviar la comanda.');
      return;
    }

    if (
      tipoServicio === 'local' &&
      mesaPersonalizada &&
      (!Number.isInteger(Number(mesaPersonalizada)) || Number(mesaPersonalizada) < 1)
    ) {
      setMensaje('Ingresa un número de mesa válido.');
      return;
    }

    const mesaAsignada = tipoServicio === 'para-llevar'
      ? 'Para llevar'
      : comandaSeleccionada?.mesa ||
        (mesaPersonalizada ? `Mesa ${mesaPersonalizada}` : calcularMesaSugerida());

    const itemsFinales = pedido.map(item => ({
      ...item,
      price: Number(item.customPrice ?? item.price)
    }));
    const requierePreparacionCocina = itemsFinales.some(
      (item) => item.requierePreparacion,
    );

    const creadoEn = currentTimestamp();
    const nuevaComanda = {
      id: createUniqueId(),
      creadoEn,
      fechaOperativa,
      tipoServicio,
      mesa: mesaAsignada,
      items: itemsFinales,
      nota: nota.trim() || 'Ninguna',
      estado: 'Pendiente',
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const numeroEnviado = comandaSeleccionada?.estado === 'Pendiente'
      ? comandaSeleccionada.numeroComanda
      : comandaSeleccionada?.estado === 'Preparando'
        ? `${obtenerNumeroBase(comandaSeleccionada)}.${
            Math.max(
              0,
              ...pedidosDelDia
                .filter((comanda) =>
                  obtenerNumeroBase(comanda) === obtenerNumeroBase(comandaSeleccionada)
                )
                .map((comanda) => Number(comanda.subIndice) || 0)
            ) + 1
          }`
        : String(siguienteNumeroComanda);

    onEnviarPedido(nuevaComanda, comandaSeleccionadaId);
    setPedido([]);
    setNota('');
    setMesaPersonalizada('');
    setComandaSeleccionadaId('');
    setMensaje(requierePreparacionCocina
      ? `Comanda #${numeroEnviado} enviada a cocina (${mesaAsignada}).`
      : `Comanda #${numeroEnviado} registrada; no requiere preparación en cocina (${mesaAsignada}).`);
  };

  const calcularMesaSugerida = () => {
    const numerosMesas = pedidosDelDia
      .filter((comanda) => comanda.tipoServicio === 'local')
      .map((comanda) => {
        const match = String(comanda.mesa).match(/\d+/);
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
          {Object.keys(MENU_MESERO).map((cat) => (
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
          {MENU_MESERO[categoriaActiva].map((item) => (
            <button
              type="button"
              key={item.id}
              className="plato-card"
              onClick={() => actions.agregarAlCarrito(item, categoriaActiva)}
            >
              <h4>{item.name}</h4>
              <span className="precio">${item.price.toFixed(2)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="comanda-section">
        <TomarPedido
          pedido={pedido}
          mesaPersonalizada={mesaPersonalizada}
          setMesaPersonalizada={(mesa) => {
            setMesaPersonalizada(mesa);
            setComandaSeleccionadaId('');
          }}
          tipoServicio={tipoServicio}
          setTipoServicio={(tipo) => {
            setTipoServicio(tipo);
            setComandaSeleccionadaId('');
            if (tipo === 'para-llevar') {
              setMesaPersonalizada('');
            }
          }}
          comandasDisponibles={comandasDisponibles}
          comandaSeleccionadaId={comandaSeleccionadaId}
          setComandaSeleccionadaId={(id) => {
            setComandaSeleccionadaId(id);
            const seleccionada = comandasDisponibles.find(
              (comanda) => String(comanda.id) === String(id)
            );
            if (seleccionada?.tipoServicio === 'local') {
              setMesaPersonalizada(seleccionada.mesa.replace(/^Mesa\s+/i, ''));
            }
          }}
          comandaSeleccionada={comandaSeleccionada}
          siguienteNumeroComanda={siguienteNumeroComanda}
          mensaje={mensaje}
          setMensaje={setMensaje}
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