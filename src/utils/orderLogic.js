import { calcularCargoEnvases, contarEnvases } from './orderPricing.js';

const activosOrdenados = (opciones = {}) =>
  Object.keys(opciones).filter((id) => opciones[id]).sort();

export const crearFirmaItem = (item) =>
  JSON.stringify({
    categoria: item.categoriaMenu || item.categoria || '',
    producto: item.id ?? item.name,
    nombre: item.name,
    ml: item.ml || null,
    precio: Number(item.customPrice ?? item.price),
    aceptaAcompanamientos: Boolean(item.aceptaAcompañamientos),
    acompanamientos: activosOrdenados(item.acompaniamientos),
    mariscos: activosOrdenados(item.mariscos),
    nota: (item.notaItem || '').trim()
  });

export const combinarItemsDeComanda = (itemsActuales = [], itemsNuevos = []) => {
  const items = itemsActuales.map((item) => ({ ...item }));

  itemsNuevos.forEach((itemNuevo) => {
    const firmaNueva = crearFirmaItem(itemNuevo);
    const existente = items.find((item) => crearFirmaItem(item) === firmaNueva);

    if (existente) {
      existente.quantity = (Number(existente.quantity) || 1) + (Number(itemNuevo.quantity) || 1);
    } else {
      items.push(itemNuevo);
    }
  });

  return items;
};

export const obtenerNumeroBase = (pedido) => {
  const numero = Number(pedido.numeroBase ?? String(pedido.numeroComanda || '').split('.')[0]);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
};

const obtenerSubIndice = (pedido) => {
  if (Number.isInteger(Number(pedido.subIndice))) {
    return Number(pedido.subIndice);
  }

  const partes = String(pedido.numeroComanda || '').split('.');
  return partes.length > 1 ? Number(partes[1]) || 0 : 0;
};

const combinarNotas = (notaActual, notaNueva) =>
  [notaActual, notaNueva]
    .filter((nota) => nota && nota !== 'Ninguna')
    .map((nota) => nota.trim())
    .filter(Boolean)
    .join(' | ') || 'Ninguna';

export const agregarComanda = (pedidos, nuevoPedido, comandaSeleccionadaId = '') => {
  const seleccionada = pedidos.find((pedido) =>
    String(pedido.id) === String(comandaSeleccionadaId)
  );
  const mismaComanda = seleccionada &&
    seleccionada.fechaOperativa === nuevoPedido.fechaOperativa &&
    seleccionada.tipoServicio === nuevoPedido.tipoServicio &&
    seleccionada.mesa === nuevoPedido.mesa;

  if (mismaComanda && seleccionada.estado === 'Pendiente') {
    const items = combinarItemsDeComanda(seleccionada.items, nuevoPedido.items);

    return pedidos.map((pedido) =>
      pedido.id === seleccionada.id
        ? {
            ...pedido,
            items,
            nota: combinarNotas(pedido.nota, nuevoPedido.nota),
            cantidadEnvases: contarEnvases(items),
            cargoEnvases: calcularCargoEnvases(pedido.tipoServicio, items)
          }
        : pedido
    );
  }

  if (mismaComanda && seleccionada.estado === 'Preparando') {
    const numeroBase = obtenerNumeroBase(seleccionada);
    const siguienteSubIndice = Math.max(
      0,
      ...pedidos
        .filter((pedido) =>
          pedido.fechaOperativa === nuevoPedido.fechaOperativa &&
          obtenerNumeroBase(pedido) === numeroBase
        )
        .map(obtenerSubIndice)
    ) + 1;

    return [
      ...pedidos,
      {
        ...nuevoPedido,
        numeroComanda: `${numeroBase}.${siguienteSubIndice}`,
        numeroBase,
        subIndice: siguienteSubIndice,
        pedidoRaizId: seleccionada.pedidoRaizId || seleccionada.id,
        cantidadEnvases: contarEnvases(nuevoPedido.items),
        cargoEnvases: calcularCargoEnvases(nuevoPedido.tipoServicio, nuevoPedido.items)
      }
    ];
  }

  const numerosBaseDelDia = pedidos
    .filter((pedido) => pedido.fechaOperativa === nuevoPedido.fechaOperativa)
    .map(obtenerNumeroBase)
    .filter(Number.isInteger);
  const siguienteNumero = Math.max(0, ...numerosBaseDelDia) + 1;

  return [
    ...pedidos,
    {
      ...nuevoPedido,
      numeroComanda: String(siguienteNumero),
      numeroBase: siguienteNumero,
      subIndice: 0,
      pedidoRaizId: nuevoPedido.id,
      cantidadEnvases: contarEnvases(nuevoPedido.items),
      cargoEnvases: calcularCargoEnvases(nuevoPedido.tipoServicio, nuevoPedido.items)
    }
  ];
};
