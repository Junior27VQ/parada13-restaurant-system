import {
  calcularCargoEnvasesPedido,
  calcularSubtotalItems,
  calcularTotalComanda,
} from './orderPricing.js';
import { obtenerFechaOperativa } from './clock.js';

export const SALES_STORAGE_KEYS = {
  ventas: 'parada13-caja-ventas',
  cobros: 'parada13-caja-cobros',
};

const METODOS_COBRO = new Set(['efectivo', 'transferencia', 'tarjeta', 'qr']);
const ESTADOS_PENDIENTES = new Set(['pago-pendiente', 'sin-pagar', 'pendiente', 'fiado']);

const sumar = (valores) => valores.reduce((total, valor) => total + (Number(valor) || 0), 0);

const redondear = (monto) => Number(Number(monto).toFixed(2));

export const crearClaveCliente = (cliente, ventaId = '') => {
  const documento = String(cliente?.numeroDocumento || '').replace(/\D/g, '');
  if (documento) {
    return `${cliente.tipoDocumento || 'documento'}:${documento}`;
  }

  const nombre = String(cliente?.nombre || '').trim().toLocaleLowerCase('es');
  if (!nombre || nombre === 'consumidor final') {
    return `anonimo:${ventaId}`;
  }
  return `nombre:${nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`;
};

export const calcularTotalCobradoVenta = (ventaId, cobros = []) => sumar(
  cobros.flatMap((cobro) => (
    cobro.estado === 'anulado'
      ? []
      : (cobro.aplicaciones || [])
        .filter((aplicacion) => aplicacion.ventaId === ventaId)
        .map((aplicacion) => aplicacion.monto)
  )),
);

export const calcularHorasHastaCobro = (fechaVenta, fechaCobro) => {
  const diferencia = new Date(fechaCobro).getTime() - new Date(fechaVenta).getTime();
  return Number.isFinite(diferencia) && diferencia >= 0
    ? Math.floor(diferencia / 3600000)
    : null;
};

export const calcularSaldoPendienteVenta = (venta, cobros = []) => {
  if (venta.estado === 'anulado') return 0;
  return redondear(Math.max(
    0,
    Number(venta.total) - calcularTotalCobradoVenta(venta.id, cobros),
  ));
};

export const calcularSaldoFavorCliente = (clienteKey, ventas = [], cobros = []) => {
  const ventasAnuladas = new Set(
    ventas.filter((venta) => venta.estado === 'anulado').map((venta) => venta.id),
  );
  const generado = sumar(cobros
    .filter((cobro) => cobro.estado !== 'anulado' && cobro.clienteKey === clienteKey)
    .map((cobro) => cobro.saldoFavorGenerado));
  const pagosDeVentasAnuladas = sumar(cobros
    .filter((cobro) => cobro.estado !== 'anulado' && cobro.clienteKey === clienteKey)
    .flatMap((cobro) => (cobro.aplicaciones || [])
      .filter((aplicacion) => ventasAnuladas.has(aplicacion.ventaId))
      .map((aplicacion) => aplicacion.monto)));
  const utilizado = sumar(cobros
    .filter((cobro) => cobro.estado !== 'anulado' && cobro.clienteKey === clienteKey)
    .map((cobro) => cobro.saldoFavorUsado));

  return redondear(Math.max(0, generado + pagosDeVentasAnuladas - utilizado));
};

export const calcularMontoPendienteSeleccion = (ventas, cobros, pedidosSinVenta) => (
  redondear(
    ventas.reduce((total, venta) => total + calcularSaldoPendienteVenta(venta, cobros), 0)
    + pedidosSinVenta.reduce((total, pedido) => total + calcularTotalComanda(pedido), 0),
  )
);

export const aplicarCobro = ({
  id,
  folio,
  ventas,
  cobros,
  ventaIds,
  monto,
  metodoPago,
  cliente = null,
  clienteKey,
  turnoId,
  cajero,
  fecha,
}) => {
  if (!METODOS_COBRO.has(metodoPago) && metodoPago !== 'saldo-favor') {
    throw new Error('Selecciona un método de pago válido.');
  }

  const ventasSeleccionadas = ventas.filter(
    (venta) => ventaIds.includes(venta.id) && venta.estado !== 'anulado',
  );
  const saldoPendiente = redondear(
    ventasSeleccionadas.reduce(
      (total, venta) => total + calcularSaldoPendienteVenta(venta, cobros),
      0,
    ),
  );
  const montoRecibido = redondear(Number(monto));
  if (!Number.isFinite(montoRecibido) || montoRecibido <= 0) {
    throw new Error('Ingresa un monto de cobro mayor a cero.');
  }
  if (saldoPendiente <= 0) {
    throw new Error('La cuenta seleccionada no tiene saldo pendiente.');
  }

  if (metodoPago === 'saldo-favor') {
    const disponible = calcularSaldoFavorCliente(clienteKey, ventas, cobros);
    if (montoRecibido > disponible) {
      throw new Error(`El saldo a favor disponible es ${disponible.toFixed(2)}.`);
    }
    if (montoRecibido > saldoPendiente) {
      throw new Error('No se puede aplicar más saldo a favor que el saldo pendiente.');
    }
  }

  const montoAplicable = metodoPago === 'saldo-favor'
    ? montoRecibido
    : Math.min(montoRecibido, saldoPendiente);
  const aplicaciones = [];
  let montoPorDistribuir = montoAplicable;

  ventasSeleccionadas.forEach((venta) => {
    if (montoPorDistribuir <= 0) return;
    const saldoVenta = calcularSaldoPendienteVenta(venta, cobros);
    const montoVenta = redondear(Math.min(montoPorDistribuir, saldoVenta));
    if (montoVenta > 0) {
      aplicaciones.push({ ventaId: venta.id, monto: montoVenta });
      montoPorDistribuir = redondear(montoPorDistribuir - montoVenta);
    }
  });

  const saldoFavorGenerado = metodoPago === 'saldo-favor'
    ? 0
    : redondear(Math.max(0, montoRecibido - saldoPendiente));
  if (saldoFavorGenerado > 0 && clienteKey.startsWith('anonimo:')) {
    throw new Error('Identifica al cliente para guardar el excedente como saldo a favor.');
  }
  const saldoPendientePosterior = redondear(Math.max(
    0,
    saldoPendiente - sumar(aplicaciones.map((aplicacion) => aplicacion.monto)),
  ));

  return {
    id,
    folio,
    ventaIds: ventasSeleccionadas.map((venta) => venta.id),
    aplicaciones,
    clienteKey,
    cliente,
    metodoPago,
    montoRecibido: metodoPago === 'saldo-favor' ? 0 : montoRecibido,
    montoAplicado: sumar(aplicaciones.map((aplicacion) => aplicacion.monto)),
    saldoFavorGenerado,
    saldoFavorUsado: metodoPago === 'saldo-favor' ? montoRecibido : 0,
    saldoPendientePosterior,
    turnoId,
    cajero,
    fecha,
    fechaOperativa: obtenerFechaOperativa(new Date(fecha)),
    estado: 'vigente',
  };
};

export const migrarRegistroVentas = ({
  comprobantes = [],
  pedidos = [],
  pagosRealizados = {},
  detallesCobro = {},
}) => {
  const ventas = comprobantes.map((comprobante) => {
    const cliente = comprobante.cliente || {
      nombre: 'Consumidor Final',
      tipoDocumento: 'CF',
      numeroDocumento: '',
    };
    return {
      ...comprobante,
      cliente,
      clienteKey: comprobante.clienteKey || crearClaveCliente(cliente, comprobante.id),
      fechaVenta: comprobante.fechaVenta || comprobante.fecha,
      estado: comprobante.estado === 'anulado' ? 'anulado' : 'vigente',
    };
  });
  const ventaPorComanda = new Map();
  ventas.forEach((venta) => {
    (venta.orderIds || []).forEach((orderId) => ventaPorComanda.set(String(orderId), venta));
  });

  const cobros = comprobantes.flatMap((comprobante) => {
    const total = Number(comprobante.total) || 0;
    const estadoPago = comprobante.estadoPago || comprobante.estadoCuenta || comprobante.estado;
    const pendiente = ESTADOS_PENDIENTES.has(estadoPago);
    const recibidoGuardado = comprobante.montoRecibido ?? comprobante.efectivoRecibido;
    const montoRecibido = recibidoGuardado === undefined
      ? pendiente ? 0 : total
      : Math.max(0, Number(recibidoGuardado) || 0);
    if (total <= 0 || montoRecibido <= 0) return [];
    const venta = ventas.find((registro) => registro.id === comprobante.id);
    const anulada = comprobante.estado === 'anulado';
    const montoAplicado = anulada ? 0 : Math.min(total, montoRecibido);
    const fechaCobro = comprobante.fecha || Date.now();
    return [{
      id: `cobro-${comprobante.id}`,
      folio: `LEG-${comprobante.folio || comprobante.id}`,
      ventaIds: [comprobante.id],
      aplicaciones: montoAplicado > 0
        ? [{ ventaId: comprobante.id, monto: montoAplicado }]
        : [],
      clienteKey: venta.clienteKey,
      cliente: venta.cliente,
      metodoPago: comprobante.metodoPago || 'efectivo',
      montoRecibido,
      montoAplicado,
      saldoFavorGenerado: anulada ? montoRecibido : Math.max(0, montoRecibido - total),
      saldoFavorUsado: 0,
      saldoPendientePosterior: anulada ? 0 : Math.max(0, total - montoAplicado),
      turnoId: comprobante.turnoId,
      cajero: comprobante.cajero || 'Migración',
      fecha: fechaCobro,
      fechaOperativa: comprobante.fechaOperativa
        || obtenerFechaOperativa(new Date(fechaCobro)),
      estado: 'vigente',
      convertidoASaldoFavorPorAnulacion: anulada,
    }];
  });

  pedidos.forEach((pedido) => {
    const id = String(pedido.id);
    if (ventaPorComanda.has(id)) return;
    const estadoPago = pagosRealizados[id];
    if (!estadoPago) return;

    const cliente = detallesCobro[id]?.cliente || {
      nombre: 'Consumidor Final',
      tipoDocumento: 'CF',
      numeroDocumento: '',
      email: '',
    };
    const fechaVenta = pedido.creadoEn || Date.now();
    const cargoEnvases = calcularCargoEnvasesPedido(pedido);
    const subtotalProductos = calcularSubtotalItems(pedido.items || []);
    const venta = {
      id: `venta-legada-${id}`,
      folio: `LEG-CMD-${pedido.numeroComanda || id}`,
      tipo: 'Cuenta de venta',
      origen: 'comandas',
      orderIds: [id],
      referencias: [`#${pedido.numeroComanda || id}`],
      items: pedido.items || [],
      subtotalProductos,
      cargoEnvases,
      subtotal: calcularTotalComanda(pedido),
      iva: 0,
      propina: 0,
      total: calcularTotalComanda(pedido),
      cliente,
      clienteKey: crearClaveCliente(cliente, `venta-legada-${id}`),
      nota: detallesCobro[id]?.nota || '',
      turnoId: detallesCobro[id]?.turnoId || null,
      cajero: 'Migración',
      fecha: fechaVenta,
      fechaVenta,
      fechaOperativa: pedido.fechaOperativa || obtenerFechaOperativa(new Date(fechaVenta)),
      estado: 'vigente',
      estadoPagoLegado: estadoPago,
    };
    ventas.push(venta);
    ventaPorComanda.set(id, venta);

    if (METODOS_COBRO.has(estadoPago)) {
      const fechaCobro = detallesCobro[id]?.actualizadoEn || fechaVenta;
      cobros.push({
        id: `cobro-legado-${id}`,
        folio: `LEG-CMD-${pedido.numeroComanda || id}`,
        ventaIds: [venta.id],
        aplicaciones: [{ ventaId: venta.id, monto: venta.total }],
        clienteKey: venta.clienteKey,
        cliente,
        metodoPago: estadoPago,
        montoRecibido: venta.total,
        montoAplicado: venta.total,
        saldoFavorGenerado: 0,
        saldoFavorUsado: 0,
        saldoPendientePosterior: 0,
        turnoId: venta.turnoId,
        cajero: 'Migración',
        fecha: fechaCobro,
        fechaOperativa: detallesCobro[id]?.fechaOperativa
          || obtenerFechaOperativa(new Date(fechaCobro)),
        estado: 'vigente',
      });
    }
  });

  return { ventas, cobros };
};
