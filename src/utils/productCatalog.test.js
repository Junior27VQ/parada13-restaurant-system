import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { obtenerFechaLocal } from '../data/menuDiario.js';
import { crearCatalogoConfigurado } from './productCatalog.js';
import { leerInsumosInventario } from './inventory.js';

const valoresStorage = new Map();
globalThis.localStorage = {
  getItem: (key) => valoresStorage.get(key) ?? null,
  setItem: (key, value) => valoresStorage.set(key, String(value)),
  clear: () => valoresStorage.clear(),
};

beforeEach(() => localStorage.clear());

test('el catálogo de mesero y reventa aplica el precio del escandallo guardado', () => {
  localStorage.setItem('parada13-inventory-recipes', JSON.stringify([{
    id: 'receta-coca',
    menuProductKey: 'Reventa:bebida-sin-alcohol-4',
    menuProductId: 'bebida-sin-alcohol-4',
    tipoProducto: 'reventa',
    producto: 'Cocacola 300 ml',
    categoria: 'Bebidas sin alcohol',
    precioVenta: 1.25,
    ingredientes: [{ insumoId: 'IS0028', cantidad: 1 }],
  }]));

  const catalogo = crearCatalogoConfigurado();
  const reventa = catalogo.menu.Reventa.find((producto) => producto.id === 'bebida-sin-alcohol-4');

  assert.equal(reventa.price, 1.25);
  assert.equal(reventa.escandalloId, 'receta-coca');
  assert.equal(reventa.esReventa, true);
});

test('incluye en Mesero los productos de desayuno publicados y enlazados a su escandallo', () => {
  const fecha = obtenerFechaLocal();
  localStorage.setItem('parada13-inventory-recipes', JSON.stringify([{
    id: 'receta-desayuno',
    menuProductKey: 'Desayunos y almuerzos:PROD-1',
    menuProductId: 'PROD-1',
    tipoProducto: 'preparacion',
    producto: 'Tortilla de prueba',
    descripcion: 'Descripción del escandallo',
    categoria: 'Desayunos y almuerzos',
    precioVenta: 4.5,
    ingredientes: [{ insumoId: 'IS001', cantidad: 0.2 }],
  }]));
  localStorage.setItem('menuDesayunosAlmuerzos', JSON.stringify({
    [fecha]: {
      fecha,
      publicado: true,
      items: [{
        id: 'daily-1',
        menuProductKey: 'Desayunos y almuerzos:PROD-1',
        name: 'Tortilla de prueba',
        price: 4.5,
      }],
    },
  }));

  const producto = crearCatalogoConfigurado().menu['Desayunos y almuerzos'][0];

  assert.equal(producto.id, 'PROD-1');
  assert.equal(producto.name, 'Tortilla de prueba');
  assert.equal(producto.description, 'Descripción del escandallo');
  assert.equal(producto.requierePreparacion, true);
});

test('migra los insumos semilla que faltan sin reemplazar el stock existente del navegador', () => {
  localStorage.setItem('parada13-inventory-items', JSON.stringify([
    { id: 'IS001', nombre: 'Camaron', stockActual: 7, unidadBase: 'kg' },
  ]));

  const items = leerInsumosInventario();
  const coca = items.find((item) => item.id === 'IS0028');

  assert.equal(items.find((item) => item.id === 'IS001').stockActual, 7);
  assert.equal(coca.stockActual, 24);
  assert.equal(coca.costoUnitario, 0.32);
  assert.equal(coca.tipoInsumo, 'reventa');
});
