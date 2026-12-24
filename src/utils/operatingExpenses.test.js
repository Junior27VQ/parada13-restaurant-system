import assert from 'node:assert/strict';
import test from 'node:test';
import {
  anularPagoGasto,
  anularRegistroGasto,
  calcularPagadoRegistro,
  cambiarEstadoDefinicionGasto,
  crearDefinicionGasto,
  crearPagoGasto,
  crearRegistroGasto,
  migrarGastosFijosLegados,
} from './operatingExpenses.js';

const datosDefinicion = {
  concepto: 'Pago equipo cocina',
  categoria: 'Personal',
  tipoCosto: 'variable',
  frecuencia: 'semanal',
  estimadoMin: '60',
  estimadoMax: '70',
  notas: '',
};

test('defines variable expenses by cadence and keeps estimates separate from actual records', () => {
  const definicion = crearDefinicionGasto(datosDefinicion, { id: 'payroll', ahora: 1 });
  const registro = crearRegistroGasto(definicion, {
    fechaGasto: '2026-12-20',
    montoReal: '66.50',
  }, { id: 'expense-1', ahora: 2 });

  assert.equal(definicion.frecuencia, 'semanal');
  assert.equal(definicion.estimadoMin, 60);
  assert.equal(definicion.estimadoMax, 70);
  assert.equal(registro.montoReal, 66.5);
  assert.equal(registro.fechaGasto, '2026-12-20');
  assert.equal(registro.definicionId, definicion.id);
  assert.throws(() => crearDefinicionGasto({
    ...datosDefinicion,
    estimadoMin: '71',
    estimadoMax: '60',
  }), /mínimo no puede superar/);
});

test('allows partial payments but prevents paying more than the incurred expense', () => {
  const definicion = crearDefinicionGasto(datosDefinicion, { id: 'payroll' });
  const registro = crearRegistroGasto(definicion, {
    fechaGasto: '2026-12-20',
    montoReal: '65',
  }, { id: 'expense-1' });
  const pagoParcial = crearPagoGasto(registro, [], {
    fechaPago: '2026-12-20',
    monto: '30',
    metodoPago: 'efectivo',
  }, { id: 'payment-1' });
  assert.equal(calcularPagadoRegistro(registro.id, [pagoParcial]), 30);
  assert.throws(() => crearPagoGasto(registro, [pagoParcial], {
    fechaPago: '2026-12-20',
    monto: '36',
    metodoPago: 'efectivo',
  }), /supera el saldo pendiente/);
  assert.throws(() => crearRegistroGasto(null, {
    concepto: 'Gas',
    categoria: 'Gas',
    frecuencia: 'por-consumo',
    fechaGasto: '2026-02-31',
    montoReal: 5,
  }), /fecha válida/);
});

test('archives definitions and preserves cancellations with a reason', () => {
  const definicion = crearDefinicionGasto(datosDefinicion, { id: 'payroll' });
  const archivada = cambiarEstadoDefinicionGasto([definicion], definicion.id, false, 5);
  assert.equal(archivada[0].activo, false);

  const registro = crearRegistroGasto(definicion, {
    fechaGasto: '2026-12-20',
    montoReal: 65,
  }, { id: 'expense-1' });
  const anulados = anularRegistroGasto([registro], registro.id, 'Duplicado', 6);
  assert.equal(anulados[0].estado, 'anulado');
  assert.equal(anulados[0].motivoAnulacion, 'Duplicado');

  const pago = crearPagoGasto(registro, [], {
    fechaPago: '2026-12-20',
    monto: 10,
    metodoPago: 'transferencia',
  }, { id: 'payment-1' });
  assert.throws(() => anularPagoGasto([pago], pago.id, ''), /motivo/);
  assert.equal(anularPagoGasto([pago], pago.id, 'Pago incorrecto')[0].estado, 'anulado');
});

test('migrates existing monthly definitions and preserves old payments as unclassified history', () => {
  const migrado = migrarGastosFijosLegados({
    gastos: [{
      id: 'internet',
      concepto: 'Internet',
      categoria: 'Internet y telefonía',
      montoMensual: 35,
    }],
    pagos: [{ id: 'old-payment', monto: 35 }],
  });
  assert.equal(migrado.definiciones[0].frecuencia, 'mensual');
  assert.equal(migrado.definiciones[0].estimadoMin, 35);
  assert.deepEqual(migrado.registros, []);
  assert.equal(migrado.pagosLegados[0].id, 'old-payment');
});
