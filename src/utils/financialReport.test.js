import assert from 'node:assert/strict';
import test from 'node:test';
import { agruparGastosPorCategoria, calcularBalanceFinanciero } from './financialReport.js';

test('separates sales, collections, inventory purchases, cost of sales, and incurred expenses', () => {
  const balance = calcularBalanceFinanciero({
    periodo: '2026-12',
    ventas: [{
      id: 'sale-1',
      orderIds: ['order-1'],
      fechaVenta: '2026-12-05',
      subtotal: 100,
      iva: 12,
      propina: 5,
      total: 117,
      estado: 'vigente',
    }, {
      id: 'sale-voided',
      fechaVenta: '2026-12-05',
      subtotal: 50,
      total: 50,
      estado: 'anulado',
    }],
    cobros: [{
      id: 'collection-1',
      fecha: '2026-12-15',
      montoRecibido: 40,
      aplicaciones: [{ ventaId: 'sale-1', monto: 40 }],
      estado: 'vigente',
    }],
    movimientos: [{
      tipo: 'consumo-receta',
      pedidoId: 'order-1',
      registradoEn: '2026-12-03',
      costoTotal: 25,
    }, {
      tipo: 'compra',
      registradoEn: '2026-12-10',
      cantidad: 10,
      costoUnitario: 3,
      costoTotalCompra: 30,
    }, {
      tipo: 'compra',
      registradoEn: '2026-12-11',
      cantidad: 2,
      costoUnitario: 5,
    }],
    registrosGasto: [{
      id: 'expense-1',
      fechaGasto: '2026-12-06',
      montoReal: 20,
      categoria: 'Personal',
      estado: 'vigente',
    }],
    pagosGasto: [{
      id: 'payment-1',
      registroId: 'expense-1',
      fechaPago: '2027-01-02',
      monto: 10,
      estado: 'vigente',
    }],
  });

  assert.deepEqual(balance, {
    ventasNetas: 100,
    cobrosRecibidos: 40,
    saldoPorCobrar: 77,
    costoVentas: 25,
    comprasInventario: 40,
    comprasHistoricasEstimadas: 1,
    gastosOperativos: 20,
    gastosPagadosPeriodo: 0,
    saldoGastosPorPagar: 10,
    utilidadBruta: 75,
    margenBruto: 75,
    resultadoOperativo: 55,
    resultadoOperativoEstimado: 55,
    margenOperativo: 55,
    ventasSinCostoRegistrado: 0,
  });
});

test('assigns inventory consumption to the related sale and groups actual costs by category', () => {
  const balance = calcularBalanceFinanciero({
    periodo: '2026-12',
    ventas: [{
      id: 'sale-1',
      orderIds: ['order-1'],
      fechaVenta: '2026-12-31',
      subtotal: 50,
      estado: 'vigente',
    }],
    movimientos: [{
      tipo: 'consumo-reventa',
      pedidoId: 'order-1',
      registradoEn: '2027-01-01',
      costoTotal: 10,
    }, {
      tipo: 'devolucion-reventa',
      pedidoId: 'order-1',
      registradoEn: '2027-01-01',
      costoTotal: 2,
    }],
    registrosGasto: [{
      id: 'expense-a',
      fechaGasto: '2026-12-10',
      montoReal: 12,
      categoria: 'Personal',
      estado: 'vigente',
    }, {
      id: 'expense-b',
      fechaGasto: '2026-12-11',
      montoReal: 8,
      categoria: 'Personal',
      estado: 'vigente',
    }, {
      id: 'expense-cancelled',
      fechaGasto: '2026-12-11',
      montoReal: 100,
      categoria: 'Gas',
      estado: 'anulado',
    }],
  });

  assert.equal(balance.costoVentas, 8);
  assert.equal(balance.gastosOperativos, 20);
  assert.equal(balance.ventasSinCostoRegistrado, 0);
  const siguienteMes = calcularBalanceFinanciero({
    periodo: '2027-01',
    ventas: [{
      id: 'sale-1',
      orderIds: ['order-1'],
      fechaVenta: '2026-12-31',
      subtotal: 50,
      estado: 'vigente',
    }],
    movimientos: [{
      tipo: 'consumo-reventa',
      pedidoId: 'order-1',
      registradoEn: '2027-01-01',
      costoTotal: 10,
    }],
  });
  assert.equal(siguienteMes.costoVentas, 0);
  assert.deepEqual(agruparGastosPorCategoria([
    { fechaGasto: '2026-12-10', montoReal: 12, categoria: 'Personal', estado: 'vigente' },
    { fechaGasto: '2026-12-11', montoReal: 8, categoria: 'Personal', estado: 'vigente' },
    { fechaGasto: '2026-12-11', montoReal: 100, categoria: 'Gas', estado: 'anulado' },
  ], '2026-12'), [{ categoria: 'Personal', monto: 20 }]);
});

test('does not present profitability as complete when a sale has no cost movements', () => {
  const balance = calcularBalanceFinanciero({
    periodo: '2026-12',
    ventas: [{
      id: 'sale-1',
      fechaVenta: '2026-12-20',
      subtotal: 30,
      total: 30,
      items: [{ name: 'Plato sin consumo registrado', quantity: 1 }],
      estado: 'vigente',
    }],
  });

  assert.equal(balance.costoVentas, 0);
  assert.equal(balance.ventasSinCostoRegistrado, 1);
  assert.equal(balance.margenBruto, null);
  assert.equal(balance.resultadoOperativo, null);
  assert.equal(balance.resultadoOperativoEstimado, 30);
});
