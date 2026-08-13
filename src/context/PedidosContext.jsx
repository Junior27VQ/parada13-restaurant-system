// src/context/PedidosContext.jsx
import React, { createContext, useState, useContext, useEffect } from 'react';

const PedidosContext = createContext();

export const PedidosProvider = ({ children }) => {
  // Inicializamos el estado intentando leer del localStorage
  const [listaPedidos, setListaPedidos] = useState(() => {
    const guardado = localStorage.getItem('listaPedidos');
    return guardado ? JSON.parse(guardado) : [];
  });

  // Cada vez que listaPedidos cambie, guardamos en localStorage
  useEffect(() => {
    localStorage.setItem('listaPedidos', JSON.stringify(listaPedidos));
  }, [listaPedidos]);

  const agregarPedido = (nuevoPedido) => {
    setListaPedidos((prev) => {
      const mesaBase = nuevoPedido.mesa.split('.')[0];
      const indexPendiente = prev.findIndex(
        (p) => p.mesa.startsWith(mesaBase) && p.estado === 'Pendiente'
      );

      if (indexPendiente !== -1) {
        const comandaActual = prev[indexPendiente];
        const nuevosItemsCombinados = [...comandaActual.items];

        nuevoPedido.items.forEach((nuevoItem) => {
          const itemExistente = nuevosItemsCombinados.find((i) => i.id === nuevoItem.id);
          if (itemExistente) {
            itemExistente.quantity += nuevoItem.quantity;
          } else {
            nuevosItemsCombinados.push(nuevoItem);
          }
        });

        const listaActualizada = [...prev];
        listaActualizada[indexPendiente] = {
          ...comandaActual,
          items: nuevosItemsCombinados,
          nota: nuevoPedido.nota !== 'Ninguna' && nuevoPedido.nota.trim() !== '' 
            ? `${comandaActual.nota} | ${nuevoPedido.nota}` 
            : comandaActual.nota
        };
        return listaActualizada;
      }

      const coincidencias = prev.filter((p) => p.mesa.startsWith(mesaBase));
      let mesaFinal = nuevoPedido.mesa;
      
      if (coincidencias.length > 0) {
        mesaFinal = `${mesaBase}.${coincidencias.length}`;
      }

      return [...prev, { ...nuevoPedido, mesa: mesaFinal, id: Date.now() }];
    });
  };

  const actualizarEstadoPedido = (idPedido, nuevoEstado, tiempoListo = null) => {
    setListaPedidos((prev) =>
      prev.map((p) => 
        p.id === idPedido 
          ? { ...p, estado: nuevoEstado, ...(tiempoListo ? { tiempoListo } : {}) } 
          : p
      )
    );
  };

  const eliminarPedido = (idPedido) => {
    setListaPedidos((prev) => prev.filter((p) => p.id !== idPedido));
  };

  return (
    <PedidosContext.Provider value={{ 
        listaPedidos: listaPedidos,
        agregarPedido: agregarPedido,
        onEnviarPedido: agregarPedido, 
        pedidosActivos: listaPedidos,  
        pedidos: listaPedidos,         
        onActualizarEstado: actualizarEstadoPedido, 
        onEliminarPedido: eliminarPedido
        }}>
      {children}
    </PedidosContext.Provider>
  );
};

export const usePedidos = () => useContext(PedidosContext);