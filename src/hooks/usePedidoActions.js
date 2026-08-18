// src/hooks/usePedidoActions.js
export const usePedidoActions = (setPedido, ACOMPANAMIENTOS_DISPONIBLES) => {
  
  const agregarAlCarrito = (item, categoriaActiva) => {
    setPedido((prevPedido) => {
      const catLower = categoriaActiva.toLowerCase();
      const sinAcompañamientos = ['bebida', 'extra', 'porcion', 'postre', 'helado'].some(c => catLower.includes(c));
      const uniqueItemId = `${categoriaActiva}-${item.id}-${item.name}`;

      const existe = prevPedido.find((p) => p.uniqueKey === uniqueItemId);
      if (existe) {
        return prevPedido.map((p) => p.uniqueKey === uniqueItemId ? { ...p, quantity: p.quantity + 1 } : p);
      }

      const acompaniamientosPorDefecto = ACOMPANAMIENTOS_DISPONIBLES.reduce((acc, curr) => ({ ...acc, [curr.id]: true }), {});
      const esMixto = item.name.toLowerCase().includes('mixto');

      return [...prevPedido, { 
        ...item, uniqueKey: uniqueItemId, quantity: 1, customPrice: item.price,
        aceptaAcompañamientos: !sinAcompañamientos,
        acompaniamientos: !sinAcompañamientos ? acompaniamientosPorDefecto : {},
        modoTodo: !sinAcompañamientos,
        mostrarOpciones: false, notaItem: '', mostrarInputNota: false,
        esMixto, mariscos: esMixto ? { camaron: true, pescado: true } : {}, mostrarOpcionesMariscos: false
      }];
    });
  };

  const cambiarCantidad = (uniqueKey, delta) => {
    setPedido((prevPedido) => {
      return prevPedido
        .map((item) => {
          if (item.uniqueKey === uniqueKey) {
            const nuevaCantidad = item.quantity + delta;
            return nuevaCantidad > 0 ? { ...item, quantity: nuevaCantidad } : null;
          }
          return item;
        })
        .filter(Boolean); // Elimina los valores nulos (cuando la cantidad llega a 0)
    });
  };
  const cambiarPrecioPersonalizado = (uniqueKey, nuevoPrecio) => setPedido(prev => prev.map(i => i.uniqueKey === uniqueKey ? { ...i, customPrice: parseFloat(nuevoPrecio) || 0 } : i));
  const togglePanelAcompaniamientos = (uniqueKey) => setPedido(prev => prev.map(i => i.uniqueKey === uniqueKey ? { ...i, mostrarOpciones: !i.mostrarOpciones } : i));
  const togglePanelMariscos = (uniqueKey) => setPedido(prev => prev.map(i => i.uniqueKey === uniqueKey ? { ...i, mostrarOpcionesMariscos: !i.mostrarOpcionesMariscos } : i));
  
  const handleAcompaniamientoChange = (uniqueKey, id) => setPedido(prev => prev.map(i => i.uniqueKey === uniqueKey ? { ...i, acompaniamientos: { ...i.acompaniamientos, [id]: !i.acompaniamientos[id] }, modoTodo: false } : i));
  const handleMariscoChange = (uniqueKey, id) => setPedido(prev => prev.map(i => i.uniqueKey === uniqueKey ? { ...i, mariscos: { ...i.mariscos, [id]: !i.mariscos[id] } } : i));
  
  const seleccionarTodo = (uniqueKey) => setPedido(prev => prev.map(i => i.uniqueKey === uniqueKey ? { ...i, acompaniamientos: ACOMPANAMIENTOS_DISPONIBLES.reduce((acc, c) => ({...acc, [c.id]: true}), {}), modoTodo: true } : i));
  const toggleNotaItem = (uniqueKey) => setPedido(prev => prev.map(i => i.uniqueKey === uniqueKey ? { ...i, mostrarInputNota: !i.mostrarInputNota } : i));
  const cambiarNotaItem = (uniqueKey, nota) => setPedido(prev => prev.map(i => i.uniqueKey === uniqueKey ? { ...i, notaItem: nota } : i));

  return { agregarAlCarrito, cambiarCantidad, cambiarPrecioPersonalizado, togglePanelAcompaniamientos, handleAcompaniamientoChange, seleccionarTodo, toggleNotaItem, cambiarNotaItem, togglePanelMariscos, handleMariscoChange };
};