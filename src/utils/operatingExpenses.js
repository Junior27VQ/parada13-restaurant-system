import { createUniqueId, currentTimestamp } from './clock.js';

export const OPERATING_EXPENSES_STORAGE_KEYS = {
  current: 'parada13-gastos-operativos-v2',
  legacy: 'parada13-gastos-fijos-v1',
};

export const CATEGORIAS_GASTO = [
  'Personal',
  'Servicios básicos',
  'Internet y telefonía',
  'Gas',
  'Mantenimiento',
  'Alquiler',
  'Otros',
];

export const FRECUENCIAS_GASTO = [
  { id: 'diario', label: 'Diario' },
  { id: 'semanal', label: 'Semanal' },
  { id: 'quincenal', label: 'Quincenal' },
  { id: 'mensual', label: 'Mensual' },
  { id: 'por-consumo', label: 'Por consumo' },
  { id: 'ocasional', label: 'Ocasional' },
];

export const METODOS_PAGO_GASTO = [
  { id: 'efectivo', label: 'Efectivo' },
  { id: 'transferencia', label: 'Transferencia' },
  { id: 'tarjeta', label: 'Tarjeta' },
];

const frecuenciasPermitidas = new Set(FRECUENCIAS_GASTO.map(({ id }) => id));
const metodosPagoPermitidos = new Set(METODOS_PAGO_GASTO.map(({ id }) => id));
const redondear = (monto) => Number(Number(monto).toFixed(2));

const validarFecha = (valor, mensaje) => {
  const fecha = String(valor || '');
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const interpretada = new Date(anio, mes - 1, dia);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
    || Number.isNaN(interpretada.getTime())
    || interpretada.getFullYear() !== anio
    || interpretada.getMonth() !== mes - 1
    || interpretada.getDate() !== dia
  ) {
    throw new Error(mensaje);
  }
  return fecha;
};

const validarDefinicion = (datos) => {
  const concepto = String(datos.concepto || '').trim();
  const estimadoMinEntrada = datos.estimadoMin === '' || datos.estimadoMin == null
    ? null
    : Number(datos.estimadoMin);
  const estimadoMaxEntrada = datos.estimadoMax === '' || datos.estimadoMax == null
    ? null
    : Number(datos.estimadoMax);

  if (!concepto) throw new Error('Escribe el nombre del gasto.');
  if (!CATEGORIAS_GASTO.includes(datos.categoria)) {
    throw new Error('Selecciona una categoría válida.');
  }
  if (!['fijo', 'variable'].includes(datos.tipoCosto)) {
    throw new Error('Selecciona si el costo es fijo o variable.');
  }
  if (!frecuenciasPermitidas.has(datos.frecuencia)) {
    throw new Error('Selecciona una frecuencia válida.');
  }
  if (estimadoMinEntrada !== null && (!Number.isFinite(estimadoMinEntrada) || estimadoMinEntrada < 0)) {
    throw new Error('El estimado mínimo debe ser cero o mayor.');
  }
  if (estimadoMaxEntrada !== null && (!Number.isFinite(estimadoMaxEntrada) || estimadoMaxEntrada < 0)) {
    throw new Error('El estimado máximo debe ser cero o mayor.');
  }
  if (datos.tipoCosto === 'fijo' && estimadoMinEntrada === null && estimadoMaxEntrada === null) {
    throw new Error('Agrega el monto estimado para un costo fijo.');
  }
  if (
    estimadoMinEntrada !== null
    && estimadoMaxEntrada !== null
    && estimadoMinEntrada > estimadoMaxEntrada
  ) {
    throw new Error('El estimado mínimo no puede superar al máximo.');
  }

  const estimadoMin = estimadoMinEntrada ?? estimadoMaxEntrada;
  const estimadoMax = estimadoMaxEntrada ?? estimadoMinEntrada;
  return {
    concepto,
    categoria: datos.categoria,
    tipoCosto: datos.tipoCosto,
    frecuencia: datos.frecuencia,
    estimadoMin: estimadoMin === null ? null : redondear(estimadoMin),
    estimadoMax: estimadoMax === null ? null : redondear(estimadoMax),
    notas: String(datos.notas || '').trim(),
  };
};

export const crearDefinicionGasto = (
  datos,
  { id = createUniqueId(), ahora = currentTimestamp() } = {},
) => ({
  ...validarDefinicion(datos),
  id,
  activo: true,
  creadoEn: ahora,
  actualizadoEn: ahora,
});

export const actualizarDefinicionGasto = (
  definiciones,
  id,
  datos,
  ahora = currentTimestamp(),
) => {
  if (!definiciones.some((definicion) => definicion.id === id)) {
    throw new Error('No se encontró la definición de gasto que quieres editar.');
  }
  const cambios = validarDefinicion(datos);
  return definiciones.map((definicion) => (
    definicion.id === id ? { ...definicion, ...cambios, actualizadoEn: ahora } : definicion
  ));
};

export const cambiarEstadoDefinicionGasto = (
  definiciones,
  id,
  activo,
  ahora = currentTimestamp(),
) => {
  if (!definiciones.some((definicion) => definicion.id === id)) {
    throw new Error('No se encontró la definición de gasto seleccionada.');
  }
  return definiciones.map((definicion) => (
    definicion.id === id ? { ...definicion, activo, actualizadoEn: ahora } : definicion
  ));
};

export const crearRegistroGasto = (
  definicion,
  datos,
  { id = createUniqueId(), ahora = currentTimestamp() } = {},
) => {
  const concepto = String(definicion?.concepto || datos.concepto || '').trim();
  const categoria = definicion?.categoria || datos.categoria;
  const frecuencia = definicion?.frecuencia || datos.frecuencia;
  const montoReal = Number(datos.montoReal);

  if (definicion && !definicion.activo) {
    throw new Error('La definición seleccionada está archivada.');
  }
  if (!concepto) throw new Error('Escribe el concepto del gasto real.');
  if (!CATEGORIAS_GASTO.includes(categoria)) {
    throw new Error('Selecciona una categoría válida para este gasto.');
  }
  if (!frecuenciasPermitidas.has(frecuencia)) {
    throw new Error('Selecciona la frecuencia del gasto.');
  }
  if (!Number.isFinite(montoReal) || montoReal <= 0) {
    throw new Error('El monto real incurrido debe ser mayor a cero.');
  }

  return {
    id,
    definicionId: definicion?.id || null,
    concepto,
    categoria,
    frecuencia,
    fechaGasto: validarFecha(datos.fechaGasto, 'Ingresa una fecha válida para el gasto.'),
    montoReal: redondear(montoReal),
    notas: String(datos.notas || '').trim(),
    estado: 'vigente',
    creadoEn: ahora,
  };
};

export const calcularPagadoRegistro = (registroId, pagos = []) => redondear(
  pagos.reduce((total, pago) => (
    pago.registroId === registroId && pago.estado !== 'anulado'
      ? total + Number(pago.monto || 0)
      : total
  ), 0),
);

export const crearPagoGasto = (
  registro,
  pagosExistentes,
  datos,
  { id = createUniqueId(), ahora = currentTimestamp() } = {},
) => {
  const monto = Number(datos.monto);
  const pagado = calcularPagadoRegistro(registro?.id, pagosExistentes);
  const saldo = redondear(Number(registro?.montoReal || 0) - pagado);

  if (!registro || registro.estado === 'anulado') {
    throw new Error('El gasto real no está vigente.');
  }
  if (!Number.isFinite(monto) || monto <= 0) {
    throw new Error('El pago debe ser mayor a cero.');
  }
  if (monto > saldo) {
    throw new Error(`El pago supera el saldo pendiente de $${saldo.toFixed(2)}.`);
  }
  if (!metodosPagoPermitidos.has(datos.metodoPago)) {
    throw new Error('Selecciona un método de pago válido.');
  }

  return {
    id,
    registroId: registro.id,
    fechaPago: validarFecha(datos.fechaPago, 'Ingresa una fecha válida para el pago.'),
    monto: redondear(monto),
    metodoPago: datos.metodoPago,
    notas: String(datos.notas || '').trim(),
    estado: 'vigente',
    creadoEn: ahora,
  };
};

export const anularRegistroGasto = (
  registros,
  id,
  motivo,
  ahora = currentTimestamp(),
) => {
  const notaAnulacion = String(motivo || '').trim();
  if (!notaAnulacion) throw new Error('Escribe el motivo para anular el gasto.');
  if (!registros.some((registro) => registro.id === id && registro.estado !== 'anulado')) {
    throw new Error('No se encontró un gasto vigente para anular.');
  }
  return registros.map((registro) => (
    registro.id === id
      ? { ...registro, estado: 'anulado', motivoAnulacion: notaAnulacion, anuladoEn: ahora }
      : registro
  ));
};

export const anularPagoGasto = (
  pagos,
  id,
  motivo,
  ahora = currentTimestamp(),
) => {
  const notaAnulacion = String(motivo || '').trim();
  if (!notaAnulacion) throw new Error('Escribe el motivo para anular el pago.');
  if (!pagos.some((pago) => pago.id === id && pago.estado !== 'anulado')) {
    throw new Error('No se encontró un pago vigente para anular.');
  }
  return pagos.map((pago) => (
    pago.id === id
      ? { ...pago, estado: 'anulado', motivoAnulacion: notaAnulacion, anuladoEn: ahora }
      : pago
  ));
};

export const estadoGastosVacio = () => ({
  version: 2,
  definiciones: [],
  registros: [],
  pagos: [],
  pagosLegados: [],
});

export const migrarGastosFijosLegados = (legado) => ({
  version: 2,
  definiciones: (legado.gastos || []).map((gasto) => ({
    id: gasto.id,
    concepto: gasto.concepto,
    categoria: gasto.categoria,
    tipoCosto: 'fijo',
    frecuencia: 'mensual',
    estimadoMin: Number(gasto.montoMensual) || null,
    estimadoMax: Number(gasto.montoMensual) || null,
    notas: gasto.notas || '',
    activo: gasto.activo !== false,
    creadoEn: gasto.creadoEn || currentTimestamp(),
    actualizadoEn: gasto.actualizadoEn || currentTimestamp(),
  })),
  registros: [],
  pagos: [],
  pagosLegados: legado.pagos || [],
});
