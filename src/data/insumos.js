/**
 * @typedef {'kg' | 'L' | 'unidad'} UnidadBaseInsumo
 *
 * @typedef {object} Insumo
 * @property {string} id
 * @property {string} nombre
 * @property {string} categoria
 * @property {UnidadBaseInsumo} unidadBase
 * @property {number} stockActual
 * @property {number} stockMinimo
 * @property {number} costoUnitario
 * @property {'materia-prima' | 'reventa'} tipoInsumo
 * @property {number} unidadesPorEmpaque
 * @property {number} costoEmpaque
 * @property {string} proveedorId
 * @property {string} codigoBarras
 * @property {boolean} activo
 * @property {number} creadoEn
 * @property {number} actualizadoEn
 *
 * @typedef {object} LoteInsumo
 * @property {string} id
 * @property {string} insumoId
 * @property {string} compraId
 * @property {string} proveedorId
 * @property {number} cantidadInicial
 * @property {number} cantidadDisponible
 * @property {number} costoPorUnidad
 * @property {number} fechaIngreso
 * @property {?number} fechaVencimiento
 */

export const UNIDADES_BASE_INSUMO = Object.freeze([
  { id: 'kg', label: 'Kilogramo (kg)' },
  { id: 'L', label: 'Litro (L)' },
  { id: 'unidad', label: 'Unidad' },
]);

export const insumos = [
  { id: 'IS001', nombre: 'Camaron', categoria: 'Mariscos', stockActual: 50, stockMinimo: 1, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS002', nombre: 'Pescado', categoria: 'Mariscos', stockActual: 50, stockMinimo: 1, unidadBase: 'kg', costoUnitario: 3.00, valorTotal: 150.00, proveedorId: 'PRO002', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS003', nombre: 'Calamar', categoria: 'Mariscos', stockActual: 50, stockMinimo: 1, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS004', nombre: 'Pateburro', categoria: 'Mariscos', stockActual: 50, stockMinimo: 1, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS005', nombre: 'Arroz', categoria: 'Granos y Cereales', stockActual: 50, stockMinimo: 10, unidadBase: 'kg', costoUnitario: 2.00, valorTotal: 100.00, proveedorId: 'PRO003', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS006', nombre: 'Aceite', categoria: 'Granos y Cereales', stockActual: 50, stockMinimo:10, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS007', nombre: 'Arina', categoria: 'Granos y Cereales', stockActual: 50, stockMinimo: 10, unidadBase: 'kg', costoUnitario: 1.50, valorTotal: 75.00, proveedorId: 'PRO004', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS008', nombre: 'Achote', categoria: 'Granos y Cereales', stockActual: 50, stockMinimo: 10, unidadBase: 'kg', costoUnitario: 3.00, valorTotal: 150.00, proveedorId: 'PRO005', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS009', nombre: 'Azucar', categoria: 'Granos y Cereales', stockActual: 50, stockMinimo: 10, unidadBase: 'kg', costoUnitario: 2.50, valorTotal: 125.00, proveedorId: 'PRO006', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0010', nombre: 'Sal', categoria: 'Granos y Cereales',  stockActual: 50, stockMinimo: 1, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0011', nombre: 'Mantequilla', categoria: 'Granos y Cereales',  stockActual: 50, stockMinimo: 1, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0012', nombre: 'Mayonesa', categoria: 'Granos y Cereales',  stockActual: 50, stockMinimo: 1, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0013', nombre: 'Mostaza', categoria: 'Granos y Cereales',  stockActual: 50, stockMinimo: 1, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0014', nombre: 'Ketchup', categoria: 'Granos y Cereales', stockActual: 50, stockMinimo: 10, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0015', nombre: 'Salsa Inglesa', categoria: 'Granos y Cereales', stockActual: 50, stockMinimo: 10, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0016', nombre: 'Salsa China', categoria: 'Granos y Cereales', stockActual: 50, stockMinimo: 10, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },

  { id: 'IS0017', nombre: 'Frejol panamito', categoria: 'Granos y Cereales', stockActual: 50, stockMinimo: 10, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0018', nombre: 'Verde', categoria: 'Frutas y Verduras', stockActual: 50, stockMinimo: 5, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0019', nombre: 'Maduro', categoria: 'Frutas y Verduras', stockActual: 50, stockMinimo: 5, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0020', nombre: 'Cebolla Morada', categoria: 'Frutas y Verduras', stockActual: 50, stockMinimo: 5, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0021', nombre: 'Aguacate', categoria: 'Frutas y Verduras', stockActual: 50, stockMinimo: 5, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0022', nombre: 'Limón', categoria: 'Frutas y Verduras', stockActual: 50, stockMinimo: 5, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0023', nombre: 'Naranja', categoria: 'Frutas y Verduras', stockActual: 50, stockMinimo: 5, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0024', nombre: 'Toronja', categoria: 'Frutas y Verduras', stockActual: 50, stockMinimo: 5, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0025', nombre: 'Maraculla', categoria: 'Frutas y Verduras', stockActual: 50, stockMinimo: 5, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0026', nombre: 'Limón', categoria: 'Frutas y Verduras', stockActual: 50, stockMinimo: 5, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
  { id: 'IS0027', nombre: 'Limón', categoria: 'Frutas y Verduras', stockActual: 50, stockMinimo: 5, unidadBase: 'kg', costoUnitario: 5.00, valorTotal: 250.00, proveedorId: 'PRO001', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },

  { id: 'IS0028', nombre: 'Cocacola 300 ml', categoria: 'Bebidas', stockActual: 24, stockMinimo: 5, unidadBase: 'unidad', tipoInsumo: 'reventa', unidadesPorEmpaque: 24, costoEmpaque: 7.68, costoUnitario: 0.32, valorTotal: 7.68, proveedorId: 'PRO005', activo: true, creadoEn: Date.now(), actualizadoEn: Date.now() },
];
export const lotesInsumos = [
  { id: 'LI001', insumoId: 'IS001', compraId: 'C001', proveedorId: 'P001', cantidadInicial: 50, cantidadDisponible: 50, costoPorUnidad: 1.5, fechaIngreso: Date.now(), fechaVencimiento: Date.now() + 30 * 24 * 60 * 60 * 1000, },
  { id: 'LI002', insumoId: 'IS002', compraId: 'C002', proveedorId: 'P002', cantidadInicial: 30, cantidadDisponible: 30, costoPorUnidad: 2.0, fechaIngreso: Date.now(), fechaVencimiento: Date.now() + 30 * 24 * 60 * 60 * 1000 },
  { id: 'LI003', insumoId: 'IS003', compraId: 'C003', proveedorId: 'P003', cantidadInicial: 22, cantidadDisponible: 20, costoPorUnidad: 1.0, fechaIngreso: Date.now(), fechaVencimiento: Date.now() + 15 * 24 * 60 * 60 * 1000 },

  { id: 'LI005', insumoId: 'IS005', compraId: 'C005', proveedorId: 'P005', cantidadInicial: 15, cantidadDisponible: 15, costoPorUnidad: 1.8, fechaIngreso: Date.now(), fechaVencimiento: Date.now() + 10 * 24 * 60 * 60 * 1000 },
  { id: 'LI006', insumoId: 'IS006', compraId: 'C006', proveedorId: 'P006', cantidadInicial: 10, cantidadDisponible: 10, costoPorUnidad: 2.5, fechaIngreso: Date.now(), fechaVencimiento: Date.now() + 10 * 24 * 60 * 60 * 1000 },
  { id: 'LI028', insumoId: 'IS0028', compraId: 'C028', proveedorId: 'PRO005', cantidadInicial: 24, cantidadDisponible: 24, costoPorUnidad: 0.32, fechaIngreso: Date.now(), fechaVencimiento: null },
];
