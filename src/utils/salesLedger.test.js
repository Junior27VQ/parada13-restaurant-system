import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aplicarCobro,
  calcularHorasHastaCobro,
  calcularSaldoFavorCliente,
  calcularSaldoPendienteVenta,
  migrarRegistroVentas,
} from './salesLedger.js';
import { obtenerFechaOperativa } from './clock.js';

const venta = (id, total, clienteKey = 'documento:0102030405') => ({
  id,
  total,
  estado: 'vigente',
  clienteKey,
});

const cobrar = (configuracion) => aplicarCobro({
  id: `cobro-${configuracion.folio}`,
  folio: configuracion.folio,
  ventas: configuracion.ventas,
  cobros: configuracion.cobros,
  ventaIds: configuracion.ventaIds,
  monto: configuracion.monto,
  metodoPago: configuracion.metodoPago || 'efectivo',
  cliente: configuracion.cliente,
  clienteKey: configuracion.clienteKey || 'documento:0102030405',
  turnoId: 'turno-1',
  cajero: 'Cajero',
  fecha: 1_766_000_000_000,
});

test('registra pagos parciales y calcula el saldo pendiente hasta completar la venta', () => {
  const ventas = [venta('venta-1', 100)];
  const primerCobro = cobrar({
    folio: '1',
    ventas,
    cobros: [],
    ventaIds: ['venta-1'],
    monto: 35,
    metodoPago: 'transferencia',
  });

  assert.equal(calcularSaldoPendienteVenta(ventas[0], [primerCobro]), 65);

  const segundoCobro = cobrar({
    folio: '2',
    ventas,
    cobros: [primerCobro],
    ventaIds: ['venta-1'],
    monto: 65,
  });

  assert.equal(calcularSaldoPendienteVenta(ventas[0], [primerCobro, segundoCobro]), 0);
  assert.equal(primerCobro.fechaOperativa, '2025-12-17');
});

test('conserva al cliente del cobro y calcula el tiempo transcurrido desde la venta', () => {
  const cliente = { nombre: 'María Pérez', tipoDocumento: 'Cédula', numeroDocumento: '123' };
  const registro = cobrar({
    folio: '1',
    ventas: [venta('venta-1', 20)],
    cobros: [],
    ventaIds: ['venta-1'],
    monto: 20,
    cliente,
  });

  assert.deepEqual(registro.cliente, cliente);
  assert.equal(
    calcularHorasHastaCobro('2025-12-17T00:00:00.000Z', '2025-12-18T23:00:00.000Z'),
    47,
  );
  assert.equal(calcularHorasHastaCobro('2025-12-19T00:00:00.000Z', '2025-12-18T00:00:00.000Z'), null);
});

test('registra excedentes como saldo a favor y permite aplicarlos a otra venta', () => {
  const ventas = [venta('venta-1', 100), venta('venta-2', 40)];
  const primerCobro = cobrar({
    folio: '1',
    ventas,
    cobros: [],
    ventaIds: ['venta-1'],
    monto: 115,
  });

  assert.equal(primerCobro.montoRecibido, 115);
  assert.equal(primerCobro.montoAplicado, 100);
  assert.equal(primerCobro.saldoFavorGenerado, 15);

  const segundoCobro = cobrar({
    folio: '2',
    ventas,
    cobros: [primerCobro],
    ventaIds: ['venta-2'],
    monto: 10,
    metodoPago: 'saldo-favor',
  });

  assert.equal(segundoCobro.montoRecibido, 0);
  assert.equal(segundoCobro.saldoFavorUsado, 10);
  assert.equal(calcularSaldoFavorCliente(ventas[0].clienteKey, ventas, [primerCobro, segundoCobro]), 5);
  assert.equal(calcularSaldoPendienteVenta(ventas[1], [primerCobro, segundoCobro]), 30);
});

test('requiere identificar al cliente para acreditar un pago excedente', () => {
  assert.throws(() => cobrar({
    folio: '1',
    ventas: [venta('venta-1', 100, 'anonimo:venta-1')],
    cobros: [],
    ventaIds: ['venta-1'],
    monto: 101,
    clienteKey: 'anonimo:venta-1',
  }), /Identifica al cliente/);
});

test('al anular una venta, el pago aplicado queda disponible como saldo a favor', () => {
  const ventaPagada = venta('venta-1', 40);
  const cobro = cobrar({
    folio: '1',
    ventas: [ventaPagada],
    cobros: [],
    ventaIds: ['venta-1'],
    monto: 40,
  });
  const ventaAnulada = { ...ventaPagada, estado: 'anulado' };

  assert.equal(calcularSaldoPendienteVenta(ventaAnulada, [cobro]), 0);
  assert.equal(calcularSaldoFavorCliente(ventaPagada.clienteKey, [ventaAnulada], [cobro]), 40);
});

test('migra comprobantes y respeta la cantidad de productos de comandas pendientes', () => {
  const { ventas, cobros } = migrarRegistroVentas({
    comprobantes: [{
      id: 'comprobante-anulado',
      total: 20,
      estado: 'anulado',
      metodoPago: 'efectivo',
      cliente: { nombre: 'Cliente', tipoDocumento: 'CF', numeroDocumento: '' },
    }],
    pedidos: [{
      id: 'pedido-legado',
      numeroComanda: '3',
      creadoEn: 1_766_000_000_000,
      fechaOperativa: '2025-12-21',
      items: [{ name: 'Plato', price: 5, quantity: 2 }],
      cargoEnvases: 0.5,
      tipoServicio: 'para-llevar',
    }],
    pagosRealizados: { 'pedido-legado': 'pago-pendiente' },
  });

  assert.equal(ventas[1].subtotalProductos, 10);
  assert.equal(ventas[1].cargoEnvases, 0.5);
  assert.equal(ventas[1].total, 10.5);
  assert.equal(cobros[0].montoAplicado, 0);
  assert.equal(cobros[0].saldoFavorGenerado, 20);
  assert.equal(cobros[0].cliente.nombre, 'Cliente');
});

test('migra cuentas pendientes y pagos parciales sin registrarlos como cobros completos', () => {
  const { ventas, cobros } = migrarRegistroVentas({
    comprobantes: [
      { id: 'pendiente', total: 50, estadoPago: 'pago-pendiente' },
      { id: 'parcial', total: 100, estadoPago: 'pago-pendiente', montoRecibido: 30 },
    ],
  });

  assert.equal(ventas.length, 2);
  assert.equal(cobros.length, 1);
  assert.equal(cobros[0].montoRecibido, 30);
  assert.equal(cobros[0].montoAplicado, 30);
  assert.equal(cobros[0].saldoPendientePosterior, 70);
});

test('migra la fecha del cobro desde el día real de pago, no desde la venta', () => {
  const fechaVenta = new Date(2025, 11, 17, 10).getTime();
  const fechaCobro = fechaVenta + 24 * 60 * 60 * 1000;
  const { ventas, cobros } = migrarRegistroVentas({
    pedidos: [{
      id: 'pedido-migrado',
      creadoEn: fechaVenta,
      items: [{ name: 'Plato', price: 10, quantity: 1 }],
    }],
    pagosRealizados: { 'pedido-migrado': 'efectivo' },
    detallesCobro: { 'pedido-migrado': { actualizadoEn: fechaCobro } },
  });

  assert.equal(ventas[0].fechaOperativa, obtenerFechaOperativa(new Date(fechaVenta)));
  assert.equal(cobros[0].fecha, fechaCobro);
  assert.equal(cobros[0].fechaOperativa, obtenerFechaOperativa(new Date(fechaCobro)));
  assert.notEqual(cobros[0].fechaOperativa, ventas[0].fechaOperativa);
});
