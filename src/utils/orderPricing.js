export const PRECIO_ENVASE_PARA_LLEVAR = 0.25;

export const contarEnvases = (items = []) =>
  items.reduce((total, item) => {
    if (!item.aceptaAcompañamientos) {
      return total;
    }

    return total + Math.max(1, Number(item.quantity) || 1);
  }, 0);

export const calcularCargoEnvases = (tipoServicio, items = []) => {
  if (tipoServicio !== 'para-llevar') {
    return 0;
  }

  const cargo = items.reduce((total, item) => {
    if (!item.aceptaAcompañamientos) return total;
    const cantidad = Math.max(1, Number(item.quantity) || 1);
    const precioEnvase = item.precioEnvase === undefined
      ? PRECIO_ENVASE_PARA_LLEVAR
      : Math.max(0, Number(item.precioEnvase) || 0);
    return total + cantidad * precioEnvase;
  }, 0);
  return Number(cargo.toFixed(2));
};

export const calcularSubtotalItems = (items = []) =>
  items.reduce((total, item) => {
    const precio = Number(item.customPrice ?? item.price);
    const cantidad = Math.max(1, Number(item.quantity) || 1);
    return total + (Number.isFinite(precio) ? precio * cantidad : 0);
  }, 0);

export const calcularCargoEnvasesPedido = (pedido) => {
  if (
    pedido.cargoEnvases !== undefined &&
    pedido.cargoEnvases !== null &&
    Number.isFinite(Number(pedido.cargoEnvases))
  ) {
    return Number(pedido.cargoEnvases);
  }

  return calcularCargoEnvases(pedido.tipoServicio, pedido.items);
};

export const calcularTotalComanda = (pedido) =>
  calcularSubtotalItems(pedido.items) + calcularCargoEnvasesPedido(pedido);
