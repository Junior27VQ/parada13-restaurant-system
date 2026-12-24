// src/context/PedidosContext.jsx
import { useEffect, useState } from 'react';
import { PedidosContext } from './pedidos-context';
import { fechaOperativaDeTimestamp, obtenerFechaOperativa } from '../utils/clock';
import { agregarComanda, obtenerNumeroBase } from '../utils/orderLogic';
import { calcularCargoEnvases, contarEnvases } from '../utils/orderPricing';
import { lotesInsumos as lotesBase } from '../data/insumos';
import {
  descontarConsumoComanda,
  INVENTORY_STORAGE_KEYS,
  leerInsumosInventario,
  leerRecetasInventario,
} from '../utils/inventory';

const normalizarPedidosGuardados = (pedidos) => {
  const normalizados = pedidos.map((pedido) => {
    const fechaOperativa = pedido.fechaOperativa ||
      fechaOperativaDeTimestamp(pedido.creadoEn ?? pedido.id) ||
      obtenerFechaOperativa();
    const numeroComanda = pedido.numeroComanda ? String(pedido.numeroComanda) : '';
    const tipoServicio = pedido.tipoServicio ||
      (String(pedido.mesa).toLowerCase().includes('llevar') ? 'para-llevar' : 'local');

    return {
      ...pedido,
      fechaOperativa,
      numeroComanda,
      numeroBase: obtenerNumeroBase({ ...pedido, numeroComanda }) || pedido.numeroBase,
      subIndice: pedido.subIndice ?? (Number(numeroComanda.split('.')[1]) || 0),
      tipoServicio
    };
  });
  const siguientePorFecha = {};

  normalizados.forEach((pedido) => {
    siguientePorFecha[pedido.fechaOperativa] = Math.max(
      siguientePorFecha[pedido.fechaOperativa] || 0,
      obtenerNumeroBase(pedido) || 0
    );
  });

  return normalizados.map((pedido) => {
    if (!pedido.numeroComanda) {
      const siguienteNumero = (siguientePorFecha[pedido.fechaOperativa] || 0) + 1;
      siguientePorFecha[pedido.fechaOperativa] = siguienteNumero;
      return {
        ...pedido,
        numeroComanda: String(siguienteNumero),
        numeroBase: siguienteNumero,
        subIndice: 0,
        pedidoRaizId: pedido.id
      };
    }

    return {
      ...pedido,
      numeroBase: obtenerNumeroBase(pedido),
      pedidoRaizId: pedido.pedidoRaizId || pedido.id
    };
  }).map((pedido) => ({
    ...pedido,
    cantidadEnvases: pedido.cantidadEnvases ?? contarEnvases(pedido.items),
    cargoEnvases: Number.isFinite(Number(pedido.cargoEnvases))
      ? Number(pedido.cargoEnvases)
      : calcularCargoEnvases(pedido.tipoServicio, pedido.items)
  }));
};

export const PedidosProvider = ({ children }) => {
  const [listaPedidos, setListaPedidos] = useState(() => {
    const guardado = localStorage.getItem('listaPedidos');
    return guardado ? normalizarPedidosGuardados(JSON.parse(guardado)) : [];
  });

  const [pagosRealizados, setPagosRealizados] = useState(() => {
    const guardados = localStorage.getItem('pagosRealizados');
    return guardados ? JSON.parse(guardados) : {};
  });

  useEffect(() => {
    localStorage.setItem('listaPedidos', JSON.stringify(listaPedidos));
  }, [listaPedidos]);

  useEffect(() => {
    localStorage.setItem('pagosRealizados', JSON.stringify(pagosRealizados));
  }, [pagosRealizados]);

  const agregarPedido = (nuevoPedido, comandaSeleccionadaId = '') => {
    setListaPedidos((prev) => agregarComanda(prev, nuevoPedido, comandaSeleccionadaId));
  };

  const onActualizarEstado = (idPedido, nuevoEstado, tiempoListo = null) => {
    const pedido = listaPedidos.find((actual) => actual.id === idPedido);
    let resultadoConsumo = null;
    if (pedido && nuevoEstado === 'Preparando' && pedido.estado !== 'Preparando') {
      const ordenesConsumidas = JSON.parse(
        localStorage.getItem(INVENTORY_STORAGE_KEYS.consumedOrders) || '[]',
      );
      const claveConsumoPreparacion = `${idPedido}:preparacion`;
      if (
        !ordenesConsumidas.includes(claveConsumoPreparacion)
        && !ordenesConsumidas.includes(String(idPedido))
      ) {
        const recetas = leerRecetasInventario();
        const insumos = leerInsumosInventario();
        const lotes = JSON.parse(
          localStorage.getItem(INVENTORY_STORAGE_KEYS.lots) || JSON.stringify(lotesBase),
        );
        const movimientos = JSON.parse(
          localStorage.getItem(INVENTORY_STORAGE_KEYS.movements) || '[]',
        );
        resultadoConsumo = descontarConsumoComanda({
          pedido,
          recetas,
          insumos,
          lotes,
        });
        const movimientosActualizados = [
          ...resultadoConsumo.movimientos,
          ...movimientos,
        ];
        localStorage.setItem(
          INVENTORY_STORAGE_KEYS.items,
          JSON.stringify(resultadoConsumo.insumos),
        );
        localStorage.setItem(
          INVENTORY_STORAGE_KEYS.lots,
          JSON.stringify(resultadoConsumo.lotes),
        );
        localStorage.setItem(
          INVENTORY_STORAGE_KEYS.movements,
          JSON.stringify(movimientosActualizados),
        );
        localStorage.setItem(
          INVENTORY_STORAGE_KEYS.consumedOrders,
          JSON.stringify([claveConsumoPreparacion, ...ordenesConsumidas]),
        );
      }
    }

    setListaPedidos((prev) =>
      prev.map((p) => 
        p.id === idPedido 
          ? { ...p, estado: nuevoEstado, ...(tiempoListo ? { tiempoListo } : {}) } 
          : p
      )
    );
    return resultadoConsumo;
  };

  const onActualizarPedido = (id, pedidoActualizado) => {
    const items = pedidoActualizado.items || [];
    setListaPedidos((prev) => prev.map((pedido) => pedido.id === id
      ? {
          ...pedidoActualizado,
          cantidadEnvases: contarEnvases(items),
          cargoEnvases: calcularCargoEnvases(pedidoActualizado.tipoServicio, items)
        }
      : pedido
    ));
  };

  const registrarPago = (pedidoId, tipoPago) => {
    setPagosRealizados(prev => ({ ...prev, [pedidoId]: tipoPago }));
  };

  const reabrirCuenta = (pedidoId) => {
    setPagosRealizados(prev => {
      const nuevo = { ...prev };
      delete nuevo[pedidoId];
      return nuevo;
    });
  };

  return (
    <PedidosContext.Provider value={{ 
        listaPedidos: listaPedidos,
        agregarPedido: agregarPedido,
        onEnviarPedido: agregarPedido, 
        pedidosActivos: listaPedidos,  
        pedidos: listaPedidos,         
        onActualizarEstado, 
        onActualizarPedido,
        pagosRealizados, registrarPago, reabrirCuenta
        }}>
      {children}
    </PedidosContext.Provider>
  );
};
