import assert from 'node:assert/strict';
import test from 'node:test';
import { agregarComanda, combinarItemsDeComanda } from './orderLogic.js';
import { calcularCargoEnvases } from './orderPricing.js';

const fecha = '2026-12-21';

const plato = (cambios = {}) => ({
  id: 8,
  name: 'Ceviche mixto',
  categoriaMenu: 'Ceviches',
  price: 9.99,
  customPrice: 9.99,
  quantity: 1,
  aceptaAcompañamientos: true,
  acompaniamientos: { arroz: true, patacones: true },
  mariscos: { camaron: true, pescado: true },
  notaItem: '',
  ...cambios
});

const comanda = (cambios = {}) => ({
  id: 'pedido-nuevo',
  fechaOperativa: fecha,
  tipoServicio: 'local',
  mesa: 'Mesa 4',
  creadoEn: 100,
  items: [plato()],
  nota: 'Ninguna',
  estado: 'Pendiente',
  ...cambios
});

test('combina solo platos con iguales acompañamientos, mariscos, precio y nota', () => {
  const combinados = combinarItemsDeComanda(
    [plato()],
    [
      plato({ acompaniamientos: { arroz: true, patacones: false } }),
      plato({ mariscos: { camaron: false, pescado: true } }),
      plato({ notaItem: 'Sin cebolla' }),
      plato({ customPrice: 10.5 })
    ]
  );

  assert.equal(combinados.length, 5);
  assert.equal(combinados[0].quantity, 1);
});

test('suma cantidades cuando la comanda pendiente recibe el mismo plato', () => {
  const pendiente = { ...comanda(), numeroComanda: '2', numeroBase: 2, subIndice: 0 };
  const resultado = agregarComanda([pendiente], comanda(), pendiente.id);

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].items[0].quantity, 2);
  assert.equal(resultado[0].numeroComanda, '2');
});

test('crea subcomandas consecutivas cuando la comanda raíz está preparando', () => {
  const preparando = { ...comanda(), numeroComanda: '2', numeroBase: 2, subIndice: 0, estado: 'Preparando' };
  const primera = agregarComanda([preparando], comanda({ id: 'pedido-sub-1' }), preparando.id);
  const segunda = agregarComanda(primera, comanda({ id: 'pedido-sub-2' }), preparando.id);

  assert.deepEqual(segunda.map((pedido) => pedido.numeroComanda), ['2', '2.1', '2.2']);
  assert.equal(new Set(segunda.map((pedido) => pedido.id)).size, 3);
});

test('asigna numeración diaria y calcula envases por cada plato de comida', () => {
  const pedidosAyer = [{ ...comanda(), fechaOperativa: '2026-12-20', numeroComanda: '7', numeroBase: 7 }];
  const nuevoParaLlevar = comanda({
    tipoServicio: 'para-llevar',
    mesa: 'Para llevar',
    items: [plato({ quantity: 2 }), plato({ aceptaAcompañamientos: false })]
  });
  const resultado = agregarComanda(pedidosAyer, nuevoParaLlevar);

  assert.equal(resultado.at(-1).numeroComanda, '1');
  assert.equal(resultado.at(-1).cantidadEnvases, 2);
  assert.equal(calcularCargoEnvases('para-llevar', nuevoParaLlevar.items), 0.5);
  assert.equal(calcularCargoEnvases('local', nuevoParaLlevar.items), 0);
});

test('usa el precio de envase configurado en el escandallo y conserva el valor predeterminado', () => {
  assert.equal(calcularCargoEnvases('para-llevar', [
    plato({ quantity: 2, precioEnvase: 0.4 }),
    plato({ aceptaAcompañamientos: false }),
  ]), 0.8);
  assert.equal(calcularCargoEnvases('para-llevar', [plato()]), 0.25);
});
