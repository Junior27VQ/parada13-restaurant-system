const STORAGE_KEY = 'menuDesayunosAlmuerzos';

export const obtenerFechaLocal = () => {
  const fecha = new Date();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
};

export const leerMenuDiario = (fecha = obtenerFechaLocal()) => {
  const menus = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  return menus[fecha] || null;
};

export const guardarMenuDiario = (fecha, menu) => {
  const menus = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...menus, [fecha]: menu }));
};

export const acompañamientos = [
  { id: 'A001', nombre: 'Arroz', precio: 1.00 },
  { id: 'A002', nombre: 'Menestra', precio: 1.00 },
  { id: 'A003', nombre: 'Ensalada', precio: 1.00 },
  { id: 'A004', nombre: 'Papas Fritas', precio: 1.50 },
  { id: 'A005', nombre: 'Yuca Frita', precio: 1.50 },
  { id: 'A006', nombre: 'Plátano Frito', precio: 1.00 }
];
export const desayuno = [
  {id: 'D001', nombre: 'Filete Frito', descripcion: 'Filete de pescado frito', acompañamientos: ['A001', 'A002'], precio: 4.00},
  {id: 'D002', nombre: 'Huevos Revueltos', descripcion: 'Huevos revueltos con pan y mantequilla', acompañamientos: ['A001'], precio: 3.00},
  {id: 'D003', nombre: 'Tortilla de camaron', descripcion: 'Huevos revueltos con camaron, sal, llervita y cebolla blanca', acompañamientos: ['A001', 'A002'], precio: 4.00},
]

export const sopa = [
  {id: 'S001', nombre: 'Sopa de Mariscos', descripcion: 'Sopa de mariscos con verduras y especias', precio: 3.50},
  {id: 'S002', nombre: 'Sopa de Pollo', descripcion: 'Sopa de pollo con fideos y verduras', precio: 2.00},
  {id: 'S003', nombre: 'Sopa de Verduras', descripcion: 'Sopa de verduras frescas con especias', precio: 2.50},
]

export const segundo = [
  {id: 'SE001', nombre: 'Bisted de carne', descripcion: 'Carne estofada con verduras', acompañamientos: ['A001', 'A002'], precio: 6.00},
  {id: 'SE002', nombre: 'Pollo Asado', descripcion: 'Pollo asado con especias y hierbas', acompañamientos: ['A001', 'A003'], precio: 5.50},
  {id: 'SE003', nombre: 'Carne Guisada', descripcion: 'Carne guisada con papas y zanahorias', acompañamientos: ['A001', 'A004'], precio: 7.00},
]