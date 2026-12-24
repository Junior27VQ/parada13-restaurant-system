import { calcularSaldoPendienteVenta } from './salesLedger.js';
import { obtenerFechaOperativa } from './clock.js';

const redondear = (monto) => Number(Number(monto).toFixed(2));

const obtenerFecha = (registro, camposFecha) => {
  for (const campo of camposFecha) {
    const valor = registro?.[campo];
    if (!valor) continue;
    const texto = String(valor);
    if (/^\d{4}-\d{2}-\d{2}/.test(texto)) return texto.slice(0, 10);
    const fecha = new Date(valor);
    if (!Number.isNaN(fecha.getTime())) return obtenerFechaOperativa(fecha);
  }
  return null;
};

const perteneceAlMes = (registro, periodo, camposFecha) => (
  obtenerFecha(registro, camposFecha)?.slice(0, 7) === periodo
);

const calcularSubtotalVenta = (venta) => {
  const subtotal = Number(venta.subtotal);
  if (Number.isFinite(subtotal)) return subtotal;
  return Math.max(
    0,
    (Number(venta.total) || 0) - (Number(venta.iva) || 0) - (Number(venta.propina) || 0),
  );
};

const costoMovimiento = (movimiento) => {
  if (
    movimiento.costoTotal !== null
    && movimiento.costoTotal !== undefined
    && Number.isFinite(Number(movimiento.costoTotal))
  ) {
    return Math.abs(Number(movimiento.costoTotal));
  }
  return Math.abs(Number(movimiento.cantidad) || 0) * (Number(movimiento.costoUnitario) || 0);
};

const costoCompraMovimiento = (movimiento) => {
  if (
    movimiento.costoTotalCompra !== null
    && movimiento.costoTotalCompra !== undefined
    && Number.isFinite(Number(movimiento.costoTotalCompra))
  ) {
    return { monto: Number(movimiento.costoTotalCompra), estimado: false };
  }
  if (
    Number(movimiento.cantidadEmpaques) > 0
    && movimiento.costoEmpaque !== null
    && movimiento.costoEmpaque !== undefined
    && Number(movimiento.costoEmpaque) >= 0
  ) {
    return {
      monto: Number(movimiento.cantidadEmpaques) * Number(movimiento.costoEmpaque),
      estimado: true,
    };
  }
  return {
    monto: Math.abs(Number(movimiento.cantidad) || 0) * (Number(movimiento.costoUnitario) || 0),
    estimado: true,
  };
};

export const calcularBalanceFinanciero = ({
  periodo,
  ventas = [],
  cobros = [],
  movimientos = [],
  registrosGasto = [],
  pagosGasto = [],
}) => {
  const ventasValidas = ventas.filter((venta) => (
    venta.estado !== 'anulado'
    && perteneceAlMes(venta, periodo, ['fechaOperativa', 'fechaVenta', 'fecha'])
  ));
  const ventasPorComanda = new Map();
  ventas.filter((venta) => venta.estado !== 'anulado').forEach((venta) => {
    ventasPorComanda.set(String(venta.id), venta);
    (venta.orderIds || []).forEach((pedidoId) => ventasPorComanda.set(String(pedidoId), venta));
  });

  const ventasNetas = ventasValidas.reduce((total, venta) => total + calcularSubtotalVenta(venta), 0);
  const cobrosRecibidos = cobros
    .filter((cobro) => cobro.estado !== 'anulado'
      && perteneceAlMes(cobro, periodo, ['fechaOperativa', 'fecha']))
    .reduce((total, cobro) => total + (Number(cobro.montoRecibido) || 0), 0);
  const saldoPorCobrar = ventasValidas.reduce(
    (total, venta) => total + calcularSaldoPendienteVenta(venta, cobros),
    0,
  );

  let costoVentas = 0;
  const ventasConCostoRegistrado = new Set();
  let comprasInventario = 0;
  let comprasHistoricasEstimadas = 0;
  movimientos.forEach((movimiento) => {
    if (movimiento.tipo === 'compra') {
      if (!perteneceAlMes(movimiento, periodo, ['registradoEn', 'fecha'])) return;
      const resultado = costoCompraMovimiento(movimiento);
      comprasInventario += resultado.monto;
      if (resultado.estimado) comprasHistoricasEstimadas += 1;
      return;
    }

    if (!['consumo-receta', 'consumo-reventa', 'devolucion-reventa'].includes(movimiento.tipo)) return;
    const ventaRelacionada = ventasPorComanda.get(String(movimiento.pedidoId));
    const correspondeAlPeriodo = ventaRelacionada
      ? perteneceAlMes(ventaRelacionada, periodo, ['fechaOperativa', 'fechaVenta', 'fecha'])
      : perteneceAlMes(movimiento, periodo, ['registradoEn', 'fecha']);
    if (!correspondeAlPeriodo) return;
    if (ventaRelacionada) ventasConCostoRegistrado.add(ventaRelacionada.id);
    const costo = costoMovimiento(movimiento);
    costoVentas += movimiento.tipo === 'devolucion-reventa' ? -costo : costo;
  });

  const registrosDelPeriodo = registrosGasto.filter((registro) => (
    registro.estado !== 'anulado'
    && perteneceAlMes(registro, periodo, ['fechaGasto'])
  ));
  const gastosOperativos = registrosDelPeriodo.reduce(
    (total, registro) => total + (Number(registro.montoReal) || 0),
    0,
  );
  const registrosVigentes = new Map(
    registrosGasto
      .filter((registro) => registro.estado !== 'anulado')
      .map((registro) => [registro.id, registro]),
  );
  const pagosVigentes = pagosGasto.filter((pago) => (
    pago.estado !== 'anulado'
    && registrosVigentes.has(pago.registroId)
  ));
  const gastosPagadosPeriodo = pagosVigentes
    .filter((pago) => perteneceAlMes(pago, periodo, ['fechaPago']))
    .reduce((total, pago) => total + (Number(pago.monto) || 0), 0);
  const saldoGastosPorPagar = registrosDelPeriodo.reduce((total, registro) => {
    const pagado = pagosVigentes
      .filter((pago) => pago.registroId === registro.id)
      .reduce((suma, pago) => suma + (Number(pago.monto) || 0), 0);
    return total + Math.max(0, (Number(registro.montoReal) || 0) - pagado);
  }, 0);

  const utilidadBruta = ventasNetas - costoVentas;
  const resultadoOperativoEstimado = utilidadBruta - gastosOperativos;
  const ventasSinCostoRegistrado = ventasValidas.filter((venta) => (
    (venta.items || []).length > 0 && !ventasConCostoRegistrado.has(venta.id)
  )).length;
  const resultadoOperativo = ventasSinCostoRegistrado > 0 ? null : redondear(resultadoOperativoEstimado);

  return {
    ventasNetas: redondear(ventasNetas),
    cobrosRecibidos: redondear(cobrosRecibidos),
    saldoPorCobrar: redondear(saldoPorCobrar),
    costoVentas: redondear(costoVentas),
    comprasInventario: redondear(comprasInventario),
    comprasHistoricasEstimadas,
    gastosOperativos: redondear(gastosOperativos),
    gastosPagadosPeriodo: redondear(gastosPagadosPeriodo),
    saldoGastosPorPagar: redondear(saldoGastosPorPagar),
    utilidadBruta: redondear(utilidadBruta),
    margenBruto: ventasSinCostoRegistrado === 0 && ventasNetas > 0
      ? redondear((utilidadBruta / ventasNetas) * 100)
      : null,
    resultadoOperativo,
    resultadoOperativoEstimado: redondear(resultadoOperativoEstimado),
    margenOperativo: resultadoOperativo !== null && ventasNetas > 0
      ? redondear((resultadoOperativo / ventasNetas) * 100)
      : null,
    ventasSinCostoRegistrado,
  };
};

export const agruparGastosPorCategoria = (registros = [], periodo) => {
  const totales = new Map();
  registros
    .filter((registro) => registro.estado !== 'anulado'
      && perteneceAlMes(registro, periodo, ['fechaGasto']))
    .forEach((registro) => {
      totales.set(
        registro.categoria,
        (totales.get(registro.categoria) || 0) + (Number(registro.montoReal) || 0),
      );
    });
  return [...totales].map(([categoria, monto]) => ({ categoria, monto: redondear(monto) }))
    .sort((a, b) => b.monto - a.monto);
};
