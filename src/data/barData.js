// src/data/barData.js
export const ACOMPANAMIENTOS_DISPONIBLES = [
  { id: 'arroz', label: 'Arroz', icon: '🍚' },
  { id: 'menestra', label: 'Menestra', icon: '🍲' },
  { id: 'patacones', label: 'Patacones', icon: '🍌' },
  { id: 'maduro', label: 'Maduro', icon: '🍠' },
  { id: 'ensalada', label: 'Ensalada', icon: '🥗' },
  { id: 'aguacate', label: 'Aguacate', icon: '🥑' },
  { id: 'limon', label: 'Limón', icon: '🍋' },
];
export const MARISCOS_DISPONIBLES = [
  { id: 'pescado', label: 'Pescado' },
  { id: 'camaron', label: 'Camarón' },
  { id: 'calamar', label: 'Calamar' },
  { id: 'concha', label: 'Concha' },
  { id: 'langostino', label: 'Langostino' }
];

export const bebidasNoAlcoholicas = [
  { id: 1, name: "Agua Dasani Sin Gas", ml: 600, price: 0.50, description: "Botella descatable, ideal para acompañar tu comida.", image: "" },
  { id: 2, name: "Agua Dasani Sin Gas", ml: 1000, price: 1.00, description: "Botella descatable, ideal para acompañar tu comida.", image: "" },
  { id: 3, name: "Agua Dasani Con Gas", ml: 550, price: 0.50, description: "Agua Con Gas de 550 ml, ideal para acompañar tu comida.", image: "" },
  { id: 4, name: "Cocacola", ml: 300, price: 1.00, description: "CocaCola de 300 ml, ideal para acompañar tu comida.", image: "" },
  { id: 5, name: "Del valle", ml: 950, price: 1.00, description: "Del valle de 950 ml, ideal para acompañar tu comida.", image: "" },
  { id: 6, name: "Powerade Rojo", ml: 600, price: 1.00, description: "Bebida energisante, ideal para la sed.", image: "" },
  { id: 7, name: "Powerade Blanco", ml: 600, price: 1.00, description: "Powerade Blanco de 600 ml, ideal para la sed.", image: "" },
  { id: 8, name: "Powerade Azul", ml: 600, price: 1.00, description: "Powerade Azul de 600 ml, ideal para la sed.", image: "" },
  { id: 9, name: "CocaCola", ml: 2000, price: 2.00, description: "CocaCola de 2000 ml, ideal para acompañar tu comida.", image: "" },
];

export const bebidasAlcoholicas = [
  { id: 1, name: "Pilsener", ml: 600, price: 1.99, description: "Botella retornable Pilsener de 600 ml.", image: "" },
  { id: 2, name: "Lich", ml: 500, price: 2.99, description: "Botella retornable Lich de 500 ml.", image: "" },
  { id: 3, name: "Club", ml: 500, price: 3.99, description: "botella retornable Club de 500 ml.", image: "" }
];

export const helados = [
  { id: 1, name: "Polito", price: 0.50, description: "Helado de vainilla cubierto de chocolate, una opción dulce para disfrutar como postre.", image: "" },
  { id: 2, name: "Gigante", price: 0.99, description: "Helado crema cubierto de limon, una opción dulce para disfrutar como postre.", image: "" },
  { id: 3, name: "Gemelo", price: 0.75, description: "Helado con doble sabor, una opción dulce para disfrutar como postre.", image: "" },
  { id: 4, name: "Corneto", price: 1.99, description: "Helado de vainilla con chocolate, una opción dulce para disfrutar como postre.", image: "" },
  { id: 5, name: "Sanduche", price: 1.99, description: "Helado de vainilla con lados de chocolate, una opción dulce para disfrutar como postre.", image: "" },
  { id: 6, name: "Casero", price: 3.99, description: "Helado de sabores variados, una opción dulce para disfrutar como postre.", image: "" }
];

export const postres = [];

export const PRODUCTOS_REVENTA = [
  ...bebidasNoAlcoholicas.map((producto) => ({
    ...producto,
    id: `bebida-sin-alcohol-${producto.id}`,
    categoriaReventa: 'Bebidas sin alcohol',
    categoriaMenu: 'Reventa',
    esReventa: true,
    requierePreparacion: false,
    aceptaAcompañamientos: false,
  })),
  ...bebidasAlcoholicas.map((producto) => ({
    ...producto,
    id: `bebida-con-alcohol-${producto.id}`,
    categoriaReventa: 'Bebidas con alcohol',
    categoriaMenu: 'Reventa',
    esReventa: true,
    requierePreparacion: false,
    aceptaAcompañamientos: false,
  })),
  ...helados.map((producto) => ({
    ...producto,
    id: `helado-${producto.id}`,
    categoriaReventa: 'Helados y postres',
    categoriaMenu: 'Reventa',
    esReventa: true,
    requierePreparacion: false,
    aceptaAcompañamientos: false,
  })),
  ...postres.map((producto) => ({
    ...producto,
    id: `postre-${producto.id}`,
    categoriaReventa: 'Helados y postres',
    categoriaMenu: 'Reventa',
    esReventa: true,
    requierePreparacion: false,
    aceptaAcompañamientos: false,
  })),
];