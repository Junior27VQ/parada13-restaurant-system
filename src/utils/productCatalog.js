import { PRODUCTOS_REVENTA } from '../data/barData.js';
import { MENU_COMPLETO } from '../data/menuData.js';
import { leerMenuDiario } from '../data/menuDiario.js';
import { leerRecetasInventario } from './inventory.js';

const claveProducto = (categoria, id) => `${categoria}:${id}`;

export const crearCatalogoConfigurado = () => {
  const recetas = leerRecetasInventario();
  const menu = Object.fromEntries(Object.entries(MENU_COMPLETO).map(([categoria, productos]) => [
    categoria,
    productos.map((producto) => ({
      ...producto,
      categoriaMenu: categoria,
      requierePreparacion: true,
    })),
  ]));
  const reventa = PRODUCTOS_REVENTA.map((producto) => ({ ...producto }));
  const menuPorClave = new Map(
    Object.entries(menu).flatMap(([categoria, productos]) => (
      productos.map((producto) => [claveProducto(categoria, producto.id), producto])
    )),
  );
  const reventaPorClave = new Map(reventa.map((producto) => [
    claveProducto(producto.categoriaMenu, producto.id),
    producto,
  ]));

  recetas.forEach((receta) => {
    const producto = receta.tipoProducto === 'reventa'
      ? reventaPorClave.get(receta.menuProductKey)
      : menuPorClave.get(receta.menuProductKey);
    if (!producto) return;
    producto.price = Number(receta.precioVenta) || 0;
    producto.precioEnvase = Number(receta.precioEnvase) || 0;
    if (receta.descripcion) producto.description = receta.descripcion;
    producto.escandalloId = receta.id;
  });

  menu.Reventa = reventa;
  const menuDiario = leerMenuDiario();
  if (menuDiario?.publicado) {
    const recetasPorClave = new Map(recetas.map((receta) => [receta.menuProductKey, receta]));
    const productosDiarios = (menuDiario.items || []).map((producto) => {
      const receta = recetasPorClave.get(producto.menuProductKey);
      return {
        ...producto,
        id: receta?.menuProductId || producto.id,
        name: receta?.producto || producto.name,
        description: receta?.descripcion || producto.description || '',
        price: Number(producto.price ?? receta?.precioVenta) || 0,
        precioEnvase: Number(receta?.precioEnvase) || 0,
        categoriaMenu: 'Desayunos y almuerzos',
        requierePreparacion: true,
        aceptaAcompañamientos: false,
        esReventa: false,
        ...(receta ? { escandalloId: receta.id } : {}),
      };
    });
    menu['Desayunos y almuerzos'] = productosDiarios;
  }

  return { menu, reventa, recetas };
};
