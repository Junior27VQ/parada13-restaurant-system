import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aplicarAjusteInventario,
  calcularCostoUnidadPaquete,
  descontarConsumoComanda,
  descontarReventaComandas,
  calcularCostoReceta,
  calcularConsumoComanda,
  calcularMargenReceta,
  calcularPrecioRecomendado,
  calcularValorInventario,
  obtenerInsumosCriticos,
} from './inventory.js';

const items = [
  { id: 'a', stockActual: 3, stockMinimo: 2, costoUnitario: 4, activo: true },
  { id: 'b', stockActual: 2, stockMinimo: 2, costoUnitario: 1.5, activo: true },
  { id: 'c', stockActual: 0, stockMinimo: 0, costoUnitario: 9, activo: false },
];

test('calcula valoración y lista solo insumos activos bajo su mínimo', () => {
  assert.equal(calcularValorInventario(items), 15);
  assert.deepEqual(obtenerInsumosCriticos(items).map((item) => item.id), ['b']);
});

test('calcula costo de receta y margen con los costos unitarios actuales', () => {
  const receta = {
    precioVenta: 20,
    ingredientes: [
      { insumoId: 'a', cantidad: 2 },
      { insumoId: 'b', cantidad: 1 },
    ],
  };
  assert.equal(calcularCostoReceta(receta, items), 9.5);
  assert.equal(calcularMargenReceta(receta, items), 52.5);
});

test('solo incorpora el costo e ingreso del envase al calcular para llevar', () => {
  const receta = {
    precioVenta: 10,
    precioEnvase: 0.5,
    ingredientes: [{ insumoId: 'a', cantidad: 1 }],
    envases: [{ insumoId: 'b', cantidad: 1 }],
  };
  assert.equal(calcularCostoReceta(receta, items), 4);
  assert.equal(calcularCostoReceta(receta, items, 'para-llevar'), 5.5);
  assert.equal(calcularMargenReceta(receta, items, 'para-llevar'), 47.62);
});

test('convierte el costo por empaque a costo unitario y calcula precio por margen', () => {
  assert.equal(calcularCostoUnidadPaquete(7.68, 24), 0.32);
  assert.equal(calcularPrecioRecomendado(0.32, 60), 0.8);
  assert.equal(calcularCostoUnidadPaquete(7.68, 0), null);
});

test('aplica ajustes con razón y rechaza valores que dejarían el stock negativo', () => {
  assert.equal(aplicarAjusteInventario(items[0], -2, 'merma').stockActual, 1);
  assert.throws(() => aplicarAjusteInventario(items[0], -4, 'merma'), /stock en negativo/);
  assert.throws(() => aplicarAjusteInventario(items[0], 1, ''), /motivo del ajuste/);
});

test('descuenta ingredientes por cantidad de platos y asigna primero los lotes próximos a vencer', () => {
  const receta = {
    menuProductKey: 'Ceviches:1',
    ingredientes: [{ insumoId: 'a', cantidad: 0.5 }],
  };
  const pedido = {
    id: 'pedido-1',
    numeroComanda: '7',
    items: [
      { id: 1, name: 'Ceviche de pescado', categoriaMenu: 'Ceviches', quantity: 2 },
      { id: 'drink', name: 'Agua', categoriaMenu: 'Reventa', quantity: 3, esReventa: true },
    ],
  };
  const lotes = [
    { id: 'lote-tarde', insumoId: 'a', cantidadDisponible: 2, fechaVencimiento: 300 },
    { id: 'lote-primero', insumoId: 'a', cantidadDisponible: 1, fechaVencimiento: 100 },
  ];
  const resultado = descontarConsumoComanda({
    pedido,
    recetas: [receta],
    insumos: items,
    lotes,
    registradoEn: 500,
  });

  test('descuenta ingredientes opcionales solo cuando la comanda incluye esa opción', () => {
    const receta = {
      menuProductKey: 'Ceviches:2',
      ingredientes: [
        { insumoId: 'a', cantidad: 0.5 },
        { insumoId: 'b', cantidad: 0.25, opcionTipo: 'acompanamiento', opcionId: 'arroz' },
      ],
    };
    const pedido = {
      items: [{
        id: 2,
        name: 'Ceviche',
        categoriaMenu: 'Ceviches',
        quantity: 2,
        acompaniamientos: { arroz: false },
      }],
    };

    assert.deepEqual(calcularConsumoComanda(pedido, [receta]).ingredientes, [
      { insumoId: 'a', cantidad: 1 },
    ]);
    pedido.items[0].acompaniamientos.arroz = true;
    assert.deepEqual(calcularConsumoComanda(pedido, [receta]).ingredientes, [
      { insumoId: 'a', cantidad: 1 },
      { insumoId: 'b', cantidad: 0.5 },
    ]);
  });

  assert.equal(resultado.insumos[0].stockActual, 2);
  assert.equal(resultado.movimientos[0].cantidad, -1);
  assert.deepEqual(resultado.movimientos[0].lotesConsumidos, [{ loteId: 'lote-primero', cantidad: 1 }]);
  assert.equal(resultado.lotes[0].cantidadDisponible, 2);
  assert.equal(resultado.lotes[1].cantidadDisponible, 0);
  assert.deepEqual(resultado.productosSinReceta, []);
});

test('bloquea el inicio de preparación cuando el inventario no alcanza', () => {
  assert.throws(() => descontarConsumoComanda({
    pedido: {
      id: 'pedido-2',
      items: [{ id: 1, name: 'Ceviche', categoriaMenu: 'Ceviches', quantity: 2 }],
    },
    recetas: [{
      menuProductKey: 'Ceviches:1',
      ingredientes: [{ insumoId: 'a', cantidad: 2 }],
    }],
    insumos: [items[0]],
  }), /Stock insuficiente/);
});

test('descuenta reventa al registrar la venta y evita volver a descontar la misma comanda', () => {
  const receta = {
    menuProductKey: 'Reventa:cola',
    tipoProducto: 'reventa',
    ingredientes: [{ insumoId: 'unidad', cantidad: 1 }],
  };
  const pedido = {
    id: 'pedido-reventa',
    items: [{
      id: 'cola',
      name: 'Cola',
      categoriaMenu: 'Reventa',
      esReventa: true,
      quantity: 2,
    }],
  };
  const stock = [{ id: 'unidad', stockActual: 24, costoUnitario: 0.32 }];
  const primeraVenta = descontarReventaComandas({
    pedidos: [pedido],
    recetas: [receta],
    insumos: stock,
  });
  const segundoIntento = descontarReventaComandas({
    pedidos: [pedido],
    recetas: [receta],
    insumos: primeraVenta.insumos,
    movimientos: primeraVenta.movimientos,
    ordenesConsumidas: primeraVenta.ordenesConsumidas,
  });

  assert.equal(primeraVenta.insumos[0].stockActual, 22);
  assert.equal(primeraVenta.movimientos.length, 1);
  assert.equal(primeraVenta.movimientos[0].tipo, 'consumo-reventa');
  assert.equal(segundoIntento.insumos[0].stockActual, 22);
  assert.equal(segundoIntento.movimientos.length, 1);
});

test('sincroniza cambios posteriores de cantidad de reventa en una cuenta reabierta', () => {
  const receta = {
    menuProductKey: 'Reventa:cola',
    tipoProducto: 'reventa',
    ingredientes: [{ insumoId: 'unidad', cantidad: 1 }],
  };
  const pedido = {
    id: 'pedido-reventa-editado',
    items: [{
      id: 'cola',
      name: 'Cola',
      categoriaMenu: 'Reventa',
      esReventa: true,
      quantity: 2,
    }],
  };
  const lotes = [{
    id: 'lote-unidades',
    insumoId: 'unidad',
    cantidadDisponible: 24,
    fechaVencimiento: 500,
  }];
  const primeraVenta = descontarReventaComandas({
    pedidos: [pedido],
    recetas: [receta],
    insumos: [{ id: 'unidad', stockActual: 24, costoUnitario: 0.32 }],
    lotes,
  });
  pedido.items[0].quantity = 3;
  const productoAgregado = descontarReventaComandas({
    pedidos: [pedido],
    recetas: [receta],
    insumos: primeraVenta.insumos,
    lotes: primeraVenta.lotes,
    movimientos: primeraVenta.movimientos,
    ordenesConsumidas: primeraVenta.ordenesConsumidas,
    consumosReventa: primeraVenta.consumosReventa,
  });
  pedido.items[0].quantity = 1;
  const productoQuitado = descontarReventaComandas({
    pedidos: [pedido],
    recetas: [receta],
    insumos: productoAgregado.insumos,
    lotes: productoAgregado.lotes,
    movimientos: productoAgregado.movimientos,
    ordenesConsumidas: productoAgregado.ordenesConsumidas,
    consumosReventa: productoAgregado.consumosReventa,
  });

  assert.equal(productoAgregado.insumos[0].stockActual, 21);
  assert.equal(productoQuitado.insumos[0].stockActual, 23);
  assert.equal(productoQuitado.lotes[0].cantidadDisponible, 23);
  assert.deepEqual(productoQuitado.movimientos.map((item) => item.tipo), [
    'devolucion-reventa',
    'consumo-reventa',
    'consumo-reventa',
  ]);
});
