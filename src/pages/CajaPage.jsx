import { useEffect, useState } from 'react';
import ModalEditarPedido from '../components/ModalEditarPedido';
import RegistroVentasCaja from '../components/RegistroVentasCaja';
import { useAuth } from '../context/useAuth';
import { usePedidos } from '../context/usePedidos';
import { lotesInsumos as lotesInsumosIniciales } from '../data/insumos';
import {
  aplicarCobro,
  calcularTotalCobradoVenta,
  calcularMontoPendienteSeleccion,
  calcularSaldoFavorCliente,
  calcularSaldoPendienteVenta,
  crearClaveCliente,
  migrarRegistroVentas,
  SALES_STORAGE_KEYS,
} from '../utils/salesLedger';
import {
  calcularCargoEnvasesPedido,
  calcularSubtotalItems,
  calcularTotalComanda,
} from '../utils/orderPricing';
import { combinarItemsDeComanda } from '../utils/orderLogic';
import { createUniqueId, currentTimestamp, obtenerFechaOperativa } from '../utils/clock';
import {
  descontarReventaComandas,
  INVENTORY_STORAGE_KEYS,
  leerInsumosInventario,
  leerRecetasInventario,
} from '../utils/inventory';
import { crearCatalogoConfigurado } from '../utils/productCatalog';
import '../styles/CajaPage.css';

const STORAGE_KEYS = {
  turno: 'parada13-caja-turno',
  movimientos: 'parada13-caja-movimientos',
  comprobantesLegados: 'parada13-caja-comprobantes',
  detallesCobro: 'parada13-caja-detalles-cobro',
  arqueos: 'parada13-caja-arqueos',
};

const METODOS_COBRADOS = ['efectivo', 'transferencia', 'tarjeta', 'qr', 'saldo-favor'];
const METODOS_PAGO = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'tarjeta', label: 'Tarjeta' },
  { value: 'qr', label: 'QR' },
  { value: 'saldo-favor', label: 'Saldo a favor' },
];

const leerStorage = (key, valorPorDefecto) => {
  const valor = localStorage.getItem(key);
  return valor ? JSON.parse(valor) : valorPorDefecto;
};

const formatearMonto = (valor) => `$${(Number(valor) || 0).toFixed(2)}`;

const formatearFecha = (valor) => {
  if (!valor) return '—';
  return new Date(valor).toLocaleString('es-EC', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
};

const nombreMetodoPago = (metodo) => (
  METODOS_PAGO.find(({ value }) => value === metodo)?.label
  || ({
    'pago-pendiente': 'Pago pendiente',
    'sin-pagar': 'Fiado / Sin pagar',
    'saldo-favor': 'Saldo a favor',
  })[metodo]
  || 'Pendiente'
);

const nombreComanda = (pedido) => {
  const numero = pedido.numeroComanda || pedido.numero || pedido.id;
  const mesa = String(pedido.mesa || '').trim();
  const servicio = pedido.tipoServicio === 'para-llevar' || pedido.paraLlevar
    ? 'Para llevar'
    : mesa && !/^(local|sal[oó]n)$/i.test(mesa)
      ? (/^mesa\b/i.test(mesa) ? mesa : `Mesa ${mesa}`)
      : 'Salón';
  return `#${numero} · ${servicio}`;
};

const detalleItem = (item) => {
  const detalles = [];
  if (item.aceptaAcompañamientos) {
    const acompanamientos = Object.entries(item.acompaniamientos || {})
      .filter(([, incluido]) => incluido)
      .map(([nombre]) => nombre);
    detalles.push(acompanamientos.length ? acompanamientos.join(', ') : 'Sin acompañamientos');
  }
  if (item.esMixto) {
    const mariscos = Object.entries(item.mariscos || {})
      .filter(([, incluido]) => incluido)
      .map(([nombre]) => nombre);
    detalles.push(`Mariscos: ${mariscos.length ? mariscos.join(', ') : 'ninguno'}`);
  }
  if (item.notaItem) detalles.push(item.notaItem);
  return detalles.join(' · ');
};

const sumarMontos = (registros, selector = (registro) => registro.total) => (
  registros.reduce((total, registro) => total + (Number(selector(registro)) || 0), 0)
);

export default function CajaPage() {
  const { pedidos, pagosRealizados, registrarPago, reabrirCuenta } = usePedidos();
  const { usuarioActual } = useAuth();
  const [ledgerInicial] = useState(() => {
    const ventasGuardadas = leerStorage(SALES_STORAGE_KEYS.ventas, null);
    const cobrosGuardados = leerStorage(SALES_STORAGE_KEYS.cobros, null);
    const migrado = migrarRegistroVentas({
      comprobantes: leerStorage(STORAGE_KEYS.comprobantesLegados, []),
      pedidos,
      pagosRealizados: leerStorage('pagosRealizados', {}),
      detallesCobro: leerStorage(STORAGE_KEYS.detallesCobro, {}),
    });
    return {
      ventas: ventasGuardadas || migrado.ventas,
      cobros: cobrosGuardados || migrado.cobros,
    };
  });

  const [turnoCaja, setTurnoCaja] = useState(() => leerStorage(STORAGE_KEYS.turno, null));
  const [movimientosCaja, setMovimientosCaja] = useState(
    () => leerStorage(STORAGE_KEYS.movimientos, []),
  );
  const [ventas, setVentas] = useState(ledgerInicial.ventas);
  const [cobros, setCobros] = useState(ledgerInicial.cobros);
  const [detallesCobro, setDetallesCobro] = useState(
    () => leerStorage(STORAGE_KEYS.detallesCobro, {}),
  );
  const [arqueosCaja, setArqueosCaja] = useState(() => leerStorage(STORAGE_KEYS.arqueos, []));
  const [pestanaActiva, setPestanaActiva] = useState('cobro');
  const [comandasSeleccionadas, setComandasSeleccionadas] = useState([]);
  const [comprobanteSeleccionadoId, setComprobanteSeleccionadoId] = useState('');
  const [pedidoAEditar, setPedidoAEditar] = useState(null);
  const [accionRapida, setAccionRapida] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [tipoMensaje, setTipoMensaje] = useState('success');

  const [clienteNombre, setClienteNombre] = useState('Consumidor Final');
  const [tipoDocumento, setTipoDocumento] = useState('CF');
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [emailCliente, setEmailCliente] = useState('');
  const [notaCliente, setNotaCliente] = useState('');
  const [tipoComprobante, setTipoComprobante] = useState('Ticket interno');
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [propina, setPropina] = useState('');
  const [montoCobro, setMontoCobro] = useState('');
  const [efectivoContado, setEfectivoContado] = useState(() => {
    const turno = leerStorage(STORAGE_KEYS.turno, null);
    return turno?.efectivoContado === undefined ? '' : String(turno.efectivoContado);
  });

  const [montoApertura, setMontoApertura] = useState('');
  const [motivoEgreso, setMotivoEgreso] = useState('');
  const [montoEgreso, setMontoEgreso] = useState('');
  const [catalogoReventa] = useState(() => crearCatalogoConfigurado().reventa);
  const [productoVentaLibreId, setProductoVentaLibreId] = useState('');
  const [cantidadVentaLibre, setCantidadVentaLibre] = useState('1');
  const [metodoVentaLibre, setMetodoVentaLibre] = useState('efectivo');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.turno, JSON.stringify(turnoCaja));
  }, [turnoCaja]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.movimientos, JSON.stringify(movimientosCaja));
  }, [movimientosCaja]);

  useEffect(() => {
    localStorage.setItem(SALES_STORAGE_KEYS.ventas, JSON.stringify(ventas));
  }, [ventas]);

  useEffect(() => {
    localStorage.setItem(SALES_STORAGE_KEYS.cobros, JSON.stringify(cobros));
  }, [cobros]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.detallesCobro, JSON.stringify(detallesCobro));
  }, [detallesCobro]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.arqueos, JSON.stringify(arqueosCaja));
  }, [arqueosCaja]);

  const turnoAbierto = turnoCaja?.estado === 'abierta';
  const productoVentaLibre = catalogoReventa.find(
    (producto) => producto.id === productoVentaLibreId,
  );
  const usuarioNombre = usuarioActual?.nombre || usuarioActual?.email || 'Cajero';
  const ventasActivas = ventas.filter((venta) => venta.estado !== 'anulado');
  const idsConVenta = new Set(ventasActivas.flatMap(
    (venta) => (venta.orderIds || []).map(String),
  ));
  const cuentasPorCobrar = [
    ...ventasActivas
      .map((venta) => ({
        id: venta.id,
        ventaIds: [venta.id],
        pedidoIds: (venta.orderIds || []).map(String),
        referencias: venta.referencias || [],
        cliente: venta.cliente,
        total: Number(venta.total) || 0,
        saldoPendiente: calcularSaldoPendienteVenta(venta, cobros),
        fechaVenta: venta.fechaVenta || venta.fecha,
        sinFactura: false,
      }))
      .filter((cuenta) => cuenta.saldoPendiente > 0),
    ...pedidos
      .filter((pedido) => (
        !idsConVenta.has(String(pedido.id))
        && !METODOS_COBRADOS.includes(pagosRealizados[pedido.id])
      ))
      .map((pedido) => ({
        id: `pedido-${pedido.id}`,
        ventaIds: [],
        pedidoIds: [String(pedido.id)],
        referencias: [nombreComanda(pedido)],
        cliente: null,
        total: calcularTotalComanda(pedido),
        saldoPendiente: calcularTotalComanda(pedido),
        fechaVenta: pedido.creadoEn || pedido.id,
        sinFactura: true,
      })),
  ];
  const comandosPendientes = cuentasPorCobrar;
  const comandosPagados = pedidos.filter(
    (pedido) => METODOS_COBRADOS.includes(pagosRealizados[pedido.id]),
  );
  const cuentasSeleccionadasDatos = cuentasPorCobrar.filter(
    (cuenta) => comandasSeleccionadas.includes(cuenta.id),
  );
  const ventasSeleccionadas = cuentasSeleccionadasDatos
    .flatMap((cuenta) => cuenta.ventaIds)
    .map((id) => ventasActivas.find((venta) => venta.id === id))
    .filter(Boolean);
  const pedidosSinVentaSeleccionados = cuentasSeleccionadasDatos
    .filter((cuenta) => cuenta.sinFactura)
    .flatMap((cuenta) => cuenta.pedidoIds)
    .map((id) => pedidos.find((pedido) => String(pedido.id) === id))
    .filter(Boolean);
  const fechaHoy = obtenerFechaOperativa();
  const ventasHoy = ventasActivas.filter((venta) => (
    (venta.fechaOperativa || obtenerFechaOperativa(new Date(venta.fechaVenta || venta.fecha))) === fechaHoy
  ));
  const cobrosHoy = cobros.filter((cobro) => (
    cobro.estado !== 'anulado'
    && (cobro.fechaOperativa || obtenerFechaOperativa(new Date(cobro.fecha))) === fechaHoy
  ));
  const clientesConSaldoFavor = [...new Set(cobros.map((cobro) => cobro.clienteKey).filter(Boolean))];
  const saldosFavor = clientesConSaldoFavor.map((clienteKey) => ({
    clienteKey,
    saldo: calcularSaldoFavorCliente(clienteKey, ventas, cobros),
    cliente: cobros.find((cobro) => cobro.clienteKey === clienteKey && cobro.cliente)?.cliente
      || ventas.find((venta) => venta.clienteKey === clienteKey)?.cliente,
  })).filter((registro) => registro.saldo > 0);
  const resumenVentas = {
    ventas: sumarMontos(ventasHoy),
    efectivo: sumarMontos(cobrosHoy.filter((cobro) => cobro.metodoPago === 'efectivo'), (cobro) => cobro.montoRecibido),
    transferencia: sumarMontos(cobrosHoy.filter((cobro) => cobro.metodoPago === 'transferencia'), (cobro) => cobro.montoRecibido),
    tarjeta: sumarMontos(cobrosHoy.filter((cobro) => cobro.metodoPago === 'tarjeta'), (cobro) => cobro.montoRecibido),
    qr: sumarMontos(cobrosHoy.filter((cobro) => cobro.metodoPago === 'qr'), (cobro) => cobro.montoRecibido),
    pendiente: cuentasPorCobrar.reduce((total, cuenta) => total + cuenta.saldoPendiente, 0),
    fiado: clientesConSaldoFavor.reduce(
      (total, clienteKey) => total + calcularSaldoFavorCliente(clienteKey, ventas, cobros),
      0,
    ),
  };
  const itemsConsolidados = [
    ...ventasSeleccionadas.map((venta) => venta.items || []),
    ...pedidosSinVentaSeleccionados.map((pedido) => pedido.items || []),
  ].reduce((items, nuevosItems) => combinarItemsDeComanda(items, nuevosItems), []);
  const subtotalProductos = ventasSeleccionadas.reduce(
    (total, venta) => total + (Number(venta.subtotalProductos) || 0),
    0,
  ) + pedidosSinVentaSeleccionados.reduce(
    (total, pedido) => total + calcularSubtotalItems(pedido.items || []),
    0,
  );
  const ivaFactura = 0;
  const cargoEnvases = ventasSeleccionadas.reduce(
    (total, venta) => total + (Number(venta.cargoEnvases) || 0),
    0,
  ) + pedidosSinVentaSeleccionados.reduce(
    (total, pedido) => total + calcularCargoEnvasesPedido(pedido),
    0,
  );
  const propinaFactura = Math.max(0, Number(propina) || 0);
  const subtotalNuevo = pedidosSinVentaSeleccionados.reduce(
    (total, pedido) => total + calcularTotalComanda(pedido),
    0,
  );
  const propinaNueva = pedidosSinVentaSeleccionados.length ? propinaFactura : 0;
  const propinaTotalSeleccionada = ventasSeleccionadas.reduce(
    (total, venta) => total + (Number(venta.propina) || 0),
    0,
  ) + propinaNueva;
  const totalFactura = ventasSeleccionadas.reduce(
    (total, venta) => total + Number(venta.total || 0),
    0,
  ) + subtotalNuevo + propinaNueva;
  const saldoPendienteSeleccion = calcularMontoPendienteSeleccion(
    ventasSeleccionadas,
    cobros,
    pedidosSinVentaSeleccionados,
  ) + propinaNueva;
  const totalCobradoSeleccion = Math.max(0, totalFactura - saldoPendienteSeleccion);
  const clienteFormulario = obtenerCliente();
  const claveClienteAnterior = pedidosSinVentaSeleccionados
    .map((pedido) => detallesCobro[String(pedido.id)]?.clienteKey)
    .find(Boolean);
  const clienteSinIdentificar = clienteFormulario.nombre === 'Consumidor Final'
    && !clienteFormulario.numeroDocumento;
  const claveClienteCuenta = ventasSeleccionadas.length
    ? ventasSeleccionadas[0].clienteKey
    : clienteFormulario.nombre === 'Consumidor Final' && claveClienteAnterior
      ? claveClienteAnterior
      : crearClaveCliente(clienteFormulario, 'seleccion-sin-factura');
  const claveClienteFormulario = clienteSinIdentificar
    ? ventasSeleccionadas[0]?.clienteKey || claveClienteAnterior || claveClienteCuenta
    : crearClaveCliente(clienteFormulario, ventasSeleccionadas[0]?.id || 'seleccion-sin-factura');
  const pagoExcedente = Number(montoCobro) > saldoPendienteSeleccion;
  const claveClienteSeleccionado = metodoPago === 'saldo-favor' || pagoExcedente
    ? claveClienteFormulario
    : claveClienteCuenta;
  const saldoFavorDisponible = calcularSaldoFavorCliente(claveClienteSeleccionado, ventas, cobros);
  const reciboSeleccionado = ventas.find(
    (venta) => venta.id === comprobanteSeleccionadoId,
  ) || ventas[0] || null;
  const subtotalProductosRecibo = reciboSeleccionado
    ? Number(reciboSeleccionado.subtotalProductos)
      || Math.max(0, (Number(reciboSeleccionado.subtotal) || 0) - (Number(reciboSeleccionado.cargoEnvases) || 0))
    : 0;

  const cobrosTurno = cobros.filter(
    (cobro) => cobro.turnoId === turnoCaja?.id && cobro.estado !== 'anulado',
  );
  const movimientosTurno = movimientosCaja.filter(
    (movimiento) => movimiento.turnoId === turnoCaja?.id,
  );
  const ingresosEfectivo = sumarMontos(
    cobrosTurno.filter((cobro) => cobro.metodoPago === 'efectivo'),
    (cobro) => cobro.montoRecibido,
  );
  const ingresosNoEfectivo = sumarMontos(
    cobrosTurno.filter((cobro) => ['transferencia', 'tarjeta', 'qr'].includes(cobro.metodoPago)),
    (cobro) => cobro.montoRecibido,
  );
  const gastosEfectivo = sumarMontos(
    movimientosTurno.filter((movimiento) => movimiento.tipo === 'egreso'),
    (movimiento) => movimiento.monto,
  );
  const ventasPorId = new Map(ventas.map((venta) => [venta.id, venta]));
  const cobrosComandasTurno = cobrosTurno.filter((cobro) => (
    (cobro.ventaIds || []).some((id) => ventasPorId.get(id)?.origen === 'comandas')
  ));
  const cobrosVentasLibresTurno = cobrosTurno.filter((cobro) => (
    (cobro.ventaIds || []).some((id) => ventasPorId.get(id)?.origen === 'venta-libre')
  ));
  const efectivoEsperado = (Number(turnoCaja?.montoInicial) || 0)
    + ingresosEfectivo
    - gastosEfectivo;
  const montoContado = Number(efectivoContado) || 0;
  const diferenciaCaja = montoContado - efectivoEsperado;

  const notificar = (texto, tipo = 'success') => {
    setMensaje(texto);
    setTipoMensaje(tipo);
  };

  const generarFolioVenta = () => {
    const fecha = obtenerFechaOperativa();
    const consecutivo = ventas.filter(
      (venta) => venta.fechaOperativa === fecha,
    ).length + 1;
    return `P13-${fecha.replace(/-/g, '')}-${String(consecutivo).padStart(4, '0')}`;
  };

  const generarFolioCobro = () => {
    const fecha = obtenerFechaOperativa();
    const consecutivo = cobros.filter(
      (cobro) => cobro.fechaOperativa === fecha,
    ).length + 1;
    return `P13-C-${fecha.replace(/-/g, '')}-${String(consecutivo).padStart(4, '0')}`;
  };

  function obtenerCliente() {
    return {
      nombre: clienteNombre.trim() || 'Consumidor Final',
      tipoDocumento,
      numeroDocumento: numeroDocumento.trim(),
      email: emailCliente.trim(),
    };
  }

  const crearVentaDesdePedidos = (pedidosVenta, fecha = currentTimestamp()) => {
    const items = pedidosVenta.reduce(
      (acumulados, pedido) => combinarItemsDeComanda(acumulados, pedido.items || []),
      [],
    );
    const subtotalProductosVenta = calcularSubtotalItems(items);
    const cargoEnvasesVenta = pedidosVenta.reduce(
      (total, pedido) => total + calcularCargoEnvasesPedido(pedido),
      0,
    );
    const cliente = obtenerCliente();
    const id = createUniqueId();
    const claveClienteAnterior = pedidosVenta
      .map((pedido) => detallesCobro[String(pedido.id)]?.clienteKey)
      .find(Boolean);
    const clienteKey = cliente.nombre === 'Consumidor Final' && claveClienteAnterior
      ? claveClienteAnterior
      : crearClaveCliente(cliente, id);
    const subtotal = subtotalProductosVenta + cargoEnvasesVenta;
    const propinaVenta = pedidosVenta.length ? propinaFactura : 0;
    const total = subtotal + ivaFactura + propinaVenta;

    return {
      id,
      folio: generarFolioVenta(),
      tipo: tipoComprobante,
      origen: 'comandas',
      orderIds: pedidosVenta.map((pedido) => String(pedido.id)),
      referencias: pedidosVenta.map(nombreComanda),
      items,
      subtotalProductos: subtotalProductosVenta,
      cargoEnvases: cargoEnvasesVenta,
      subtotal,
      iva: ivaFactura,
      propina: propinaVenta,
      total,
      cliente,
      clienteKey,
      nota: notaCliente.trim(),
      turnoId: turnoCaja.id,
      cajero: usuarioNombre,
      fecha,
      fechaVenta: fecha,
      fechaOperativa: obtenerFechaOperativa(new Date(fecha)),
      estado: 'vigente',
    };
  };

  const prepararVentasSeleccionadas = (baseVentas = ventas) => {
    const ventasBasePorId = new Map(baseVentas.map((venta) => [venta.id, venta]));
    const seleccionadas = cuentasSeleccionadasDatos
      .flatMap((cuenta) => cuenta.ventaIds)
      .map((id) => ventasBasePorId.get(id))
      .filter((venta) => venta && venta.estado !== 'anulado');
    const idsFacturados = new Set(seleccionadas.flatMap(
      (venta) => (venta.orderIds || []).map(String),
    ));
    const pedidosSinVenta = pedidosSinVentaSeleccionados.filter(
      (pedido) => !idsFacturados.has(String(pedido.id)),
    );
    const nuevasVentas = pedidosSinVenta.length
      ? [crearVentaDesdePedidos(pedidosSinVenta)]
      : [];
    return {
      nuevasVentas,
      ventasObjetivo: [...seleccionadas, ...nuevasVentas],
    };
  };

  const registrarConsumoReventa = (pedidosVenta) => {
    const resultado = descontarReventaComandas({
      pedidos: pedidosVenta,
      recetas: leerRecetasInventario(),
      insumos: leerInsumosInventario(),
      lotes: leerStorage(INVENTORY_STORAGE_KEYS.lots, lotesInsumosIniciales),
      movimientos: leerStorage(INVENTORY_STORAGE_KEYS.movements, []),
      ordenesConsumidas: leerStorage(INVENTORY_STORAGE_KEYS.consumedOrders, []),
      consumosReventa: leerStorage(INVENTORY_STORAGE_KEYS.resaleConsumption, {}),
    });
    localStorage.setItem(INVENTORY_STORAGE_KEYS.items, JSON.stringify(resultado.insumos));
    localStorage.setItem(INVENTORY_STORAGE_KEYS.lots, JSON.stringify(resultado.lotes));
    localStorage.setItem(INVENTORY_STORAGE_KEYS.movements, JSON.stringify(resultado.movimientos));
    localStorage.setItem(
      INVENTORY_STORAGE_KEYS.consumedOrders,
      JSON.stringify(resultado.ordenesConsumidas),
    );
    localStorage.setItem(
      INVENTORY_STORAGE_KEYS.resaleConsumption,
      JSON.stringify(resultado.consumosReventa),
    );
    return resultado.productosSinReceta;
  };

  const obtenerPedidosDeVentas = (ventasObjetivo) => {
    const ids = new Set(ventasObjetivo.flatMap((venta) => venta.orderIds || []).map(String));
    return pedidos.filter((pedido) => ids.has(String(pedido.id)));
  };

  const registrarEstadoComandas = (estadoPago, comprobanteId = null) => {
    const fecha = currentTimestamp();
    const { nuevasVentas, ventasObjetivo } = prepararVentasSeleccionadas();
    const productosSinEscandallo = registrarConsumoReventa(
      obtenerPedidosDeVentas(ventasObjetivo),
    );
    const ids = [...new Set(ventasObjetivo.flatMap((venta) => venta.orderIds || []))];
    const cliente = ventasObjetivo[0]?.cliente || obtenerCliente();

    ids.forEach((id) => registrarPago(id, estadoPago));
    if (nuevasVentas.length) setVentas((actuales) => [...actuales, ...nuevasVentas]);
    setDetallesCobro((actuales) => ({
      ...actuales,
      ...Object.fromEntries(ids.map((id) => [id, {
        estadoPago,
        comprobanteId,
        turnoId: turnoCaja.id,
        ventaId: ventasObjetivo.find((venta) => venta.orderIds?.includes(id))?.id || null,
        cliente,
        nota: notaCliente.trim(),
        actualizadoEn: fecha,
      }])),
    }));
    return productosSinEscandallo;
  };

  const cobrarComandas = () => {
    if (!turnoAbierto) {
      notificar('Abre la caja antes de registrar un cobro.', 'error');
      return;
    }
    if (!cuentasSeleccionadasDatos.length) {
      notificar('Selecciona al menos una comanda para cobrar.', 'error');
      return;
    }
    if (montoCobro.trim() === '' || !Number.isFinite(Number(montoCobro)) || Number(montoCobro) <= 0) {
      notificar('Ingresa el monto recibido o el saldo a favor que deseas aplicar.', 'error');
      return;
    }

    const fecha = currentTimestamp();
    let nuevasVentas;
    let ventasObjetivo;
    try {
      ({ nuevasVentas, ventasObjetivo } = prepararVentasSeleccionadas());
      const clavesCliente = new Set(ventasObjetivo.map((venta) => venta.clienteKey));
      if (clavesCliente.size > 1) {
        throw new Error('Cobra por separado las cuentas que pertenecen a clientes diferentes.');
      }
      const ventaPrincipal = ventasObjetivo[0];
      const clienteParaCobro = obtenerCliente();
      const clienteSinIdentificar = clienteParaCobro.nombre === 'Consumidor Final'
        && !clienteParaCobro.numeroDocumento;
      const clavePago = clienteSinIdentificar
        ? ventaPrincipal?.clienteKey || claveClienteSeleccionado
        : crearClaveCliente(clienteParaCobro, ventaPrincipal?.id || 'seleccion-sin-factura');
      const clienteKey = metodoPago === 'saldo-favor'
        || Number(montoCobro) > saldoPendienteSeleccion
        ? clavePago
        : ventaPrincipal?.clienteKey || claveClienteSeleccionado;
      const clienteRegistroCobro = metodoPago === 'saldo-favor'
        || Number(montoCobro) > saldoPendienteSeleccion
        ? clienteParaCobro
        : ventaPrincipal?.cliente || clienteParaCobro;
      const cobro = aplicarCobro({
        id: createUniqueId(),
        folio: generarFolioCobro(),
        ventas: [...ventas, ...nuevasVentas],
        cobros,
        ventaIds: ventasObjetivo.map((venta) => venta.id),
        monto: montoCobro,
        metodoPago,
        cliente: clienteRegistroCobro,
        clienteKey,
        turnoId: turnoCaja.id,
        cajero: usuarioNombre,
        fecha,
      });
      const productosSinEscandallo = registrarConsumoReventa(
        obtenerPedidosDeVentas(ventasObjetivo),
      );
      const ventasActualizadas = [...ventas, ...nuevasVentas];
      const cobrosActualizados = [cobro, ...cobros];
      const montoRecibido = Number(montoCobro);
      ventasObjetivo.forEach((venta) => {
        const saldo = calcularSaldoPendienteVenta(venta, cobrosActualizados);
        const estado = saldo > 0 ? 'pago-pendiente' : metodoPago;
        venta.orderIds?.forEach((id) => registrarPago(id, estado));
      });
      setVentas(ventasActualizadas);
      setCobros(cobrosActualizados);
      const cliente = ventasObjetivo[0]?.cliente || obtenerCliente();
      const ids = [...new Set(ventasObjetivo.flatMap((venta) => venta.orderIds || []))];
      setDetallesCobro((actuales) => ({
        ...actuales,
        ...Object.fromEntries(ids.map((id) => [id, {
          estadoPago: cobro.saldoPendientePosterior > 0 ? 'pago-pendiente' : metodoPago,
          ventaId: ventasObjetivo.find((venta) => venta.orderIds?.includes(id))?.id || null,
          turnoId: turnoCaja.id,
          cliente,
          clienteKey: ventasObjetivo.find((venta) => venta.orderIds?.includes(id))?.clienteKey
            || crearClaveCliente(cliente, ventasObjetivo[0]?.id),
          nota: notaCliente.trim(),
          actualizadoEn: fecha,
          ultimoCobroId: cobro.id,
          ultimoMontoRecibido: metodoPago === 'saldo-favor' ? 0 : montoRecibido,
        }])),
      }));
      setComprobanteSeleccionadoId(ventasObjetivo[0]?.id || '');
      setComandasSeleccionadas([]);
      setMontoCobro('');
      setPropina('');
      setPestanaActiva('comprobantes');
      const mensajeCobro = cobro.saldoPendientePosterior > 0
        ? `Cobro registrado. Queda pendiente ${formatearMonto(cobro.saldoPendientePosterior)}.`
        : `Cuenta pagada. Comprobante ${ventasObjetivo[0]?.folio || ''}.`;
      const mensajeFavor = cobro.saldoFavorGenerado > 0
        ? ` Saldo a favor generado: ${formatearMonto(cobro.saldoFavorGenerado)}.`
        : '';
      notificar(`${mensajeCobro}${mensajeFavor}`);
      if (productosSinEscandallo.length) {
        notificar(`Venta registrada, pero no se descontó stock para: ${productosSinEscandallo.join(', ')}. Configura esos productos en escandallos.`, 'error');
      }
    } catch (error) {
      notificar(error.message, 'error');
    }
  };

  const marcarComandasPendientes = (estadoPago) => {
    if (!turnoAbierto) {
      notificar('Abre la caja antes de actualizar el estado de una cuenta.', 'error');
      return;
    }
    if (!cuentasSeleccionadasDatos.length) {
      notificar('Selecciona al menos una comanda.', 'error');
      return;
    }
    try {
      const productosSinEscandallo = registrarEstadoComandas(estadoPago);
      setComandasSeleccionadas([]);
      notificar(
        estadoPago === 'sin-pagar'
          ? 'Cuenta registrada como fiado / sin pagar.'
          : 'Cuenta registrada como pago pendiente.',
      );
      if (productosSinEscandallo.length) {
        notificar(`No se descontó stock para: ${productosSinEscandallo.join(', ')}. Configura esos productos en escandallos.`, 'error');
      }
    } catch (error) {
      notificar(error.message, 'error');
    }
  };

  const reabrirComanda = (pedido) => {
    const id = String(pedido.id);
    const ventaRelacionada = ventas.find(
      (venta) => venta.estado !== 'anulado' && venta.orderIds?.includes(id),
    );
    const idsReabiertos = ventaRelacionada?.orderIds?.length
      ? ventaRelacionada.orderIds
      : [id];
    const montoConvertido = ventaRelacionada
      ? calcularTotalCobradoVenta(ventaRelacionada.id, cobros)
      : 0;
    const requiereConfirmacion = Boolean(ventaRelacionada)
      && (idsReabiertos.length > 1 || montoConvertido > 0);
    if (requiereConfirmacion && !window.confirm(
      `Se anulará la venta${idsReabiertos.length > 1
        ? ` asociada a ${idsReabiertos.length} comandas`
        : ''}. Lo cobrado (${formatearMonto(montoConvertido)}) quedará como saldo a favor del cliente para no perder el registro del dinero. ¿Continuar?`,
    )) {
      return false;
    }

    if (ventaRelacionada) {
      setVentas((actuales) => actuales.map((venta) => (
        venta.id === ventaRelacionada.id
          ? {
            ...venta,
            estado: 'anulado',
            motivoAnulacion: `Cuenta ${ventaRelacionada.referencias?.join(', ') || nombreComanda(pedido)} reabierta`,
            anuladoEn: currentTimestamp(),
            anuladoPor: usuarioNombre,
          }
          : venta
      )));
    }
    idsReabiertos.forEach((idReabierto) => reabrirCuenta(idReabierto));
    setDetallesCobro((actuales) => idsReabiertos.reduce((detalles, idReabierto) => ({
      ...detalles,
      [idReabierto]: {
        ...detalles[idReabierto],
        estadoPago: 'reabierta',
        reabiertaEn: currentTimestamp(),
        saldoFavorPorAnulacion: ventaRelacionada
          ? calcularTotalCobradoVenta(ventaRelacionada.id, cobros)
          : 0,
        clienteKey: ventaRelacionada?.clienteKey || detalles[idReabierto]?.clienteKey,
      },
    }), actuales));
    setComandasSeleccionadas((actuales) => (
      actuales.filter((seleccionado) => (
        seleccionado !== ventaRelacionada?.id && !idsReabiertos.includes(seleccionado)
      ))
    ));
    notificar(
      montoConvertido > 0
        ? `Cuenta reabierta. ${formatearMonto(montoConvertido)} quedan como saldo a favor del cliente.`
        : `Cuenta ${nombreComanda(pedido)} reabierta.`,
    );
    return true;
  };

  const editarComanda = (pedido) => {
    if (pagosRealizados[pedido.id] && !reabrirComanda(pedido)) return;
    setPedidoAEditar(pedido);
  };

  const abrirCaja = (evento) => {
    evento.preventDefault();
    if (turnoAbierto) {
      notificar('Ya hay un turno de caja abierto.', 'error');
      return;
    }
    if (montoApertura.trim() === '' || !Number.isFinite(Number(montoApertura)) || Number(montoApertura) < 0) {
      notificar('Ingresa un monto inicial válido para abrir la caja.', 'error');
      return;
    }

    const turno = {
      id: createUniqueId(),
      estado: 'abierta',
      fechaOperativa: obtenerFechaOperativa(),
      montoInicial: Number(montoApertura),
      abiertoEn: currentTimestamp(),
      abiertoPor: usuarioNombre,
    };
    setTurnoCaja(turno);
    setEfectivoContado('');
    setMontoApertura('');
    setAccionRapida('');
    notificar('Caja abierta correctamente.');
  };

  const registrarEgreso = (evento) => {
    evento.preventDefault();
    if (!turnoAbierto) {
      notificar('Abre la caja antes de registrar una salida de efectivo.', 'error');
      return;
    }
    const monto = Number(montoEgreso);
    if (!motivoEgreso.trim() || montoEgreso.trim() === '' || !Number.isFinite(monto) || monto <= 0) {
      notificar('Indica el motivo y un monto mayor a cero para el egreso.', 'error');
      return;
    }
    setMovimientosCaja((actuales) => [{
      id: createUniqueId(),
      tipo: 'egreso',
      concepto: motivoEgreso.trim(),
      monto,
      metodoPago: 'efectivo',
      turnoId: turnoCaja.id,
      fecha: currentTimestamp(),
      registradoPor: usuarioNombre,
    }, ...actuales]);
    setMotivoEgreso('');
    setMontoEgreso('');
    setAccionRapida('');
    notificar('Salida de efectivo registrada.');
  };

  const registrarVentaLibre = (evento) => {
    evento.preventDefault();
    if (!turnoAbierto) {
      notificar('Abre la caja antes de registrar una venta libre.', 'error');
      return;
    }
    const cantidad = Number(cantidadVentaLibre);
    if (!productoVentaLibre || !Number.isInteger(cantidad) || cantidad < 1) {
      notificar('Selecciona un producto de reventa y una cantidad entera mayor a cero.', 'error');
      return;
    }
    const monto = Number((Number(productoVentaLibre.price) * cantidad).toFixed(2));
    if (!Number.isFinite(monto) || monto <= 0) {
      notificar('El producto seleccionado no tiene un precio de venta válido.', 'error');
      return;
    }

    const fecha = currentTimestamp();
    const id = createUniqueId();
    const cliente = {
      nombre: 'Venta libre',
      tipoDocumento: '—',
      numeroDocumento: '',
      email: '',
    };
    const venta = {
      id,
      folio: generarFolioVenta(),
      tipo: 'Ticket interno',
      origen: 'venta-libre',
      orderIds: [],
      referencias: [`Venta libre · ${productoVentaLibre.name}`],
      items: [{ ...productoVentaLibre, quantity: cantidad, price: Number(productoVentaLibre.price), customPrice: Number(productoVentaLibre.price) }],
      subtotalProductos: monto,
      cargoEnvases: 0,
      subtotal: monto,
      iva: 0,
      propina: 0,
      total: monto,
      cliente,
      clienteKey: crearClaveCliente(cliente, id),
      nota: '',
      turnoId: turnoCaja.id,
      cajero: usuarioNombre,
      fecha,
      fechaVenta: fecha,
      fechaOperativa: obtenerFechaOperativa(),
      estado: 'vigente',
    };
    const cobro = aplicarCobro({
      id: createUniqueId(),
      folio: generarFolioCobro(),
      ventas: [...ventas, venta],
      cobros,
      ventaIds: [venta.id],
      monto,
      metodoPago: metodoVentaLibre,
      cliente,
      clienteKey: venta.clienteKey,
      turnoId: turnoCaja.id,
      cajero: usuarioNombre,
      fecha,
    });
    let productosSinEscandallo;
    try {
      productosSinEscandallo = registrarConsumoReventa([{
        id: venta.id,
        tipoServicio: 'local',
        items: venta.items,
      }]);
    } catch (error) {
      notificar(error.message, 'error');
      return;
    }
    const movimiento = {
      id: createUniqueId(),
      tipo: 'venta-libre',
      concepto: productoVentaLibre.name,
      monto,
      metodoPago: metodoVentaLibre,
      turnoId: turnoCaja.id,
      fecha,
      registradoPor: usuarioNombre,
      ventaId: venta.id,
    };

    setVentas((actuales) => [venta, ...actuales]);
    setCobros((actuales) => [cobro, ...actuales]);
    setMovimientosCaja((actuales) => [movimiento, ...actuales]);
    setComprobanteSeleccionadoId(venta.id);
    setProductoVentaLibreId('');
    setCantidadVentaLibre('1');
    setMetodoVentaLibre('efectivo');
    setAccionRapida('');
    setPestanaActiva('comprobantes');
    notificar(`Venta libre registrada. Comprobante ${venta.folio} emitido.`);
    if (productosSinEscandallo.length) {
      notificar(`Venta registrada, pero no se descontó stock para ${productosSinEscandallo.join(', ')}. Configura su escandallo.`, 'error');
    }
  };

  const cerrarTurno = (evento) => {
    evento.preventDefault();
    if (!turnoAbierto) {
      notificar('No hay un turno abierto para cerrar.', 'error');
      return;
    }
    if (efectivoContado.trim() === '' || !Number.isFinite(Number(efectivoContado)) || Number(efectivoContado) < 0) {
      notificar('Ingresa el efectivo contado para guardar el arqueo.', 'error');
      return;
    }

    const contado = Number(efectivoContado);
    const cierre = {
      id: createUniqueId(),
      turnoId: turnoCaja.id,
      fechaOperativa: turnoCaja.fechaOperativa,
      abiertoPor: turnoCaja.abiertoPor,
      cerradoPor: usuarioNombre,
      montoInicial: Number(turnoCaja.montoInicial) || 0,
      efectivoIngresado: ingresosEfectivo,
      egresos: gastosEfectivo,
      efectivoEsperado,
      efectivoContado: contado,
      diferencia: contado - efectivoEsperado,
      cuentasPendientes: cuentasPorCobrar.map((cuenta) => ({
        ventaIds: cuenta.ventaIds,
        pedidoIds: cuenta.pedidoIds,
        referencias: cuenta.referencias,
        saldoPendiente: cuenta.saldoPendiente,
      })),
      saldoPorCobrar: cuentasPorCobrar.reduce(
        (total, cuenta) => total + cuenta.saldoPendiente,
        0,
      ),
      fechaCierre: currentTimestamp(),
    };
    setArqueosCaja((actuales) => [cierre, ...actuales]);
    setTurnoCaja((actual) => ({
      ...actual,
      estado: 'cerrada',
      efectivoContado: contado,
      efectivoEsperado,
      diferencia: contado - efectivoEsperado,
      cerradoEn: cierre.fechaCierre,
      cerradoPor: usuarioNombre,
    }));
    const pendientesCierre = cuentasPorCobrar.length;
    const textoPendientes = pendientesCierre
      ? ` ${pendientesCierre} cuenta(s) quedan guardadas en la lista por cobrar.`
      : '';
    notificar(
      `Arqueo guardado. Diferencia: ${formatearMonto(contado - efectivoEsperado)}.${textoPendientes}`,
      contado === efectivoEsperado ? 'success' : 'warning',
    );
  };

  const alternarComanda = (id) => {
    const idString = String(id);
    const cuenta = cuentasPorCobrar.find((registro) => registro.id === idString);
    const idsCuenta = cuenta ? [cuenta.id] : [idString];
    const yaSeleccionada = comandasSeleccionadas.includes(idString);
    if (!yaSeleccionada && comandasSeleccionadas.length === 0) {
      const pedidoId = cuenta?.pedidoIds[0];
      const venta = ventasActivas.find((registro) => registro.id === cuenta?.ventaIds[0]);
      const datosGuardados = detallesCobro[pedidoId] || {};
      const cliente = cuenta?.cliente || venta?.cliente || datosGuardados.cliente;
      setClienteNombre(cliente?.nombre || 'Consumidor Final');
      setTipoDocumento(cliente?.tipoDocumento || 'CF');
      setNumeroDocumento(cliente?.numeroDocumento || '');
      setEmailCliente(cliente?.email || '');
      setNotaCliente(venta?.nota || datosGuardados.nota || '');
      setMontoCobro('');
      setPropina('');
    } else if (yaSeleccionada && comandasSeleccionadas.length === idsCuenta.length) {
      setClienteNombre('Consumidor Final');
      setTipoDocumento('CF');
      setNumeroDocumento('');
      setEmailCliente('');
      setNotaCliente('');
      setMontoCobro('');
      setPropina('');
    }
    setComandasSeleccionadas((actuales) => (
      yaSeleccionada
        ? actuales.filter((seleccionado) => !idsCuenta.includes(seleccionado))
        : [...new Set([...actuales, ...idsCuenta])]
    ));
  };

  const seleccionarCuentaDesdeRegistro = (id) => {
    setPestanaActiva('cobro');
    setComandasSeleccionadas([id]);
    const cuenta = cuentasPorCobrar.find((registro) => registro.id === id);
    const venta = ventasActivas.find((registro) => registro.id === cuenta?.ventaIds[0]);
    if (venta) {
      setClienteNombre(venta.cliente?.nombre || 'Consumidor Final');
      setTipoDocumento(venta.cliente?.tipoDocumento || 'CF');
      setNumeroDocumento(venta.cliente?.numeroDocumento || '');
      setEmailCliente(venta.cliente?.email || '');
      setNotaCliente(venta.nota || '');
    }
    setMontoCobro('');
  };

  const cerrarModalEditar = () => setPedidoAEditar(null);

  return (
    <div className="caja-container caja-pos">
      <header className="caja-page-header">
        <div>
          <p className="caja-eyebrow">PARADA 13 · PUNTO DE VENTA</p>
          <h2>Caja y facturación</h2>
          <p className="caja-user-line">Cajero autenticado: <strong>{usuarioNombre}</strong></p>
        </div>
        <div className="caja-header-controls">
          <div className={`caja-turno-badge ${turnoAbierto ? 'is-open' : 'is-closed'}`}>
            <span className="caja-turno-dot" />
            <span>
              {turnoAbierto ? 'Turno abierto' : 'Caja cerrada'}
              {turnoAbierto && (
                <small>Desde {formatearFecha(turnoCaja.abiertoEn)} · Inicio {formatearMonto(turnoCaja.montoInicial)}</small>
              )}
            </span>
          </div>
          <div className="caja-quick-actions">
            {!turnoAbierto && (
              <button type="button" className="caja-button caja-button-primary" onClick={() => setAccionRapida('abrir')}>
                Abrir caja
              </button>
            )}
            <button
              type="button"
              className="caja-button caja-button-secondary"
              disabled={!turnoAbierto}
              onClick={() => setAccionRapida('egreso')}
            >
              Registrar salida de efectivo
            </button>
            <button
              type="button"
              className="caja-button caja-button-secondary"
              disabled={!turnoAbierto}
              onClick={() => setAccionRapida('venta-libre')}
            >
              Registrar venta libre
            </button>
          </div>
        </div>
      </header>

      <nav className="caja-tabs" aria-label="Secciones de caja">
        <button
          type="button"
          className={pestanaActiva === 'cobro' ? 'active' : ''}
          aria-pressed={pestanaActiva === 'cobro'}
          onClick={() => setPestanaActiva('cobro')}
        >
          Cobro de Mesas <span>{comandosPendientes.length}</span>
        </button>
        <button
          type="button"
          className={pestanaActiva === 'registro' ? 'active' : ''}
          aria-pressed={pestanaActiva === 'registro'}
          onClick={() => setPestanaActiva('registro')}
        >
          Ventas y cuentas por cobrar
        </button>
        <button
          type="button"
          className={pestanaActiva === 'arqueo' ? 'active' : ''}
          aria-pressed={pestanaActiva === 'arqueo'}
          onClick={() => setPestanaActiva('arqueo')}
        >
          Arqueo y Cierre de Caja
        </button>
        <button
          type="button"
          className={pestanaActiva === 'comprobantes' ? 'active' : ''}
          aria-pressed={pestanaActiva === 'comprobantes'}
          onClick={() => setPestanaActiva('comprobantes')}
        >
          Comprobantes <span>{ventas.length}</span>
        </button>
      </nav>

      {mensaje && (
        <p className={`caja-message ${tipoMensaje}`} role="status">
          {mensaje}
        </p>
      )}

      {pestanaActiva === 'cobro' && (
        <>
          <section className="caja-resumen-grid caja-stat-grid" aria-label="Resumen de ventas">
            <article className="caja-stat-card total">
              <span>Ventas registradas hoy</span>
              <strong>{formatearMonto(resumenVentas.ventas)}</strong>
            </article>
            <article className="caja-stat-card">
              <span>Cobros en efectivo hoy</span>
              <strong>{formatearMonto(resumenVentas.efectivo)}</strong>
            </article>
            <article className="caja-stat-card">
              <span>Transferencias hoy</span>
              <strong>{formatearMonto(resumenVentas.transferencia)}</strong>
            </article>
            <article className="caja-stat-card">
              <span>Tarjeta / QR hoy</span>
              <strong>{formatearMonto(resumenVentas.tarjeta + resumenVentas.qr)}</strong>
            </article>
            <article className="caja-stat-card pending">
              <span>Saldo por cobrar</span>
              <strong>{formatearMonto(resumenVentas.pendiente)}</strong>
            </article>
            <article className="caja-stat-card credit">
              <span>Saldo a favor</span>
              <strong>{formatearMonto(resumenVentas.fiado)}</strong>
            </article>
          </section>

          <div className="caja-split-layout">
            <aside className="caja-orders-panel">
              <div className="caja-panel-heading">
                <div>
                  <p className="caja-eyebrow">CUENTAS ABIERTAS</p>
                  <h3>Comandas por cobrar</h3>
                </div>
                <span className="caja-count-pill">{comandosPendientes.length}</span>
              </div>
              <p className="caja-panel-hint">Selecciona una o varias para consolidarlas en una cuenta.</p>

              {comandosPendientes.length === 0 ? (
                <div className="caja-empty-state compact">
                  <strong>No hay comandas pendientes</strong>
                  <span>Las nuevas cuentas aparecerán aquí.</span>
                </div>
              ) : (
                <div className="caja-order-list">
                  {comandosPendientes.map((cuenta) => {
                    const checked = comandasSeleccionadas.includes(cuenta.id);
                    return (
                      <label
                        key={cuenta.id}
                        className={`caja-order-row ${checked ? 'selected' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => alternarComanda(cuenta.id)}
                          aria-label={`Seleccionar cuenta ${cuenta.referencias.join(', ')}`}
                        />
                        <span className="caja-order-main">
                          <strong>{cuenta.referencias.join(' · ')}</strong>
                          <small>
                            {cuenta.sinFactura ? 'Sin registrar' : 'Venta registrada'}
                            {cuenta.cliente?.nombre && cuenta.cliente.nombre !== 'Consumidor Final'
                              ? ` · ${cuenta.cliente.nombre}`
                              : ''}
                          </small>
                          <small>
                            {cuenta.sinFactura
                              ? 'Comanda por registrar'
                              : `Venta del ${formatearFecha(cuenta.fechaVenta)}`}
                          </small>
                        </span>
                        <span className="caja-order-total">
                          <strong>{formatearMonto(cuenta.saldoPendiente)}</strong>
                          <small>{cuenta.sinFactura ? 'Por cobrar' : `de ${formatearMonto(cuenta.total)}`}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              <details className="caja-paid-orders">
                <summary>Cuentas cobradas ({comandosPagados.length})</summary>
                <div className="caja-paid-list">
                  {comandosPagados.length === 0 ? (
                    <p className="caja-panel-hint">Todavía no hay cuentas cobradas.</p>
                  ) : comandosPagados.map((pedido) => (
                    <article className="caja-paid-row" key={pedido.id}>
                      <div>
                        <strong>{nombreComanda(pedido)}</strong>
                        <small>
                          {nombreMetodoPago(pagosRealizados[pedido.id])}
                          {detallesCobro[pedido.id]?.actualizadoEn
                            ? ` · ${formatearFecha(detallesCobro[pedido.id].actualizadoEn)}`
                            : ''}
                        </small>
                        {detallesCobro[pedido.id]?.cliente?.nombre && (
                          <small>Cliente: {detallesCobro[pedido.id].cliente.nombre}</small>
                        )}
                        {detallesCobro[pedido.id]?.nota && (
                          <small className="caja-order-note">Nota: {detallesCobro[pedido.id].nota}</small>
                        )}
                      </div>
                      <strong>{formatearMonto(calcularTotalComanda(pedido))}</strong>
                      <div className="caja-row-actions">
                        <button type="button" onClick={() => editarComanda(pedido)}>Editar pedido</button>
                        <button type="button" onClick={() => reabrirComanda(pedido)}>Reabrir cuenta</button>
                      </div>
                    </article>
                  ))}
                </div>
              </details>
            </aside>

            <section className="caja-invoice-panel">
              {cuentasSeleccionadasDatos.length === 0 ? (
                <div className="caja-empty-state invoice-empty">
                  <span className="caja-empty-icon" aria-hidden="true">$</span>
                  <h3>Cuenta de cobro</h3>
                  <p>Selecciona una o varias comandas del panel para revisar el detalle y cobrar.</p>
                  {!turnoAbierto && <strong>Abre la caja para registrar pagos.</strong>}
                </div>
              ) : (
                <>
                  <div className="caja-invoice-heading">
                    <div>
                      <p className="caja-eyebrow">DETALLE DE CUENTA</p>
                      <h3>
                        {cuentasSeleccionadasDatos.length === 1
                          ? cuentasSeleccionadasDatos[0].referencias.join(', ')
                          : `Cobro consolidado · ${cuentasSeleccionadasDatos.length} cuentas`}
                      </h3>
                      <p>{cuentasSeleccionadasDatos.flatMap((cuenta) => cuenta.referencias).join(' · ')}</p>
                    </div>
                    <button
                      type="button"
                      className="caja-text-button"
                      onClick={() => {
                        setComandasSeleccionadas([]);
                        setClienteNombre('Consumidor Final');
                        setTipoDocumento('CF');
                        setNumeroDocumento('');
                        setEmailCliente('');
                        setNotaCliente('');
                        setMontoCobro('');
                        setPropina('');
                      }}
                    >
                      Quitar selección
                    </button>
                  </div>

                  <div className="caja-selected-orders">
                    {cuentasSeleccionadasDatos.map((cuenta) => {
                      const pedidoEditable = pedidos.find((pedido) => (
                        cuenta.pedidoIds.includes(String(pedido.id))
                      ));
                      return (
                        <div className="caja-selected-order" key={cuenta.id}>
                          <span>{cuenta.referencias.join(', ')}</span>
                          <strong>{formatearMonto(cuenta.saldoPendiente)}</strong>
                          {pedidoEditable && (
                            <button
                              type="button"
                              className="caja-selected-edit"
                              onClick={() => editarComanda(pedidoEditable)}
                            >
                              Editar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => alternarComanda(cuenta.id)}
                            aria-label={`Quitar ${cuenta.referencias.join(', ')} de la cuenta`}
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="caja-invoice-items">
                    <div className="caja-invoice-table-head">
                      <span>Detalle</span><span>Cant.</span><span>Precio</span><span>Total</span>
                    </div>
                    {itemsConsolidados.map((item, index) => {
                      const cantidad = Number(item.quantity ?? item.cantidad) || 1;
                      const precio = Number(item.customPrice ?? item.precio ?? item.price) || 0;
                      const nombre = item.nombre || item.name || 'Producto';
                      return (
                        <div className="caja-invoice-item" key={`${item.uniqueKey || nombre}-${index}`}>
                          <span>
                            <strong>{nombre}</strong>
                            {detalleItem(item) && <small>{detalleItem(item)}</small>}
                          </span>
                          <span>{cantidad}</span>
                          <span>{formatearMonto(precio)}</span>
                          <strong>{formatearMonto(cantidad * precio)}</strong>
                        </div>
                      );
                    })}
                    {cargoEnvases > 0 && (
                      <div className="caja-invoice-item packaging">
                        <span><strong>Envases para llevar</strong></span>
                        <span>—</span>
                        <span>—</span>
                        <strong>{formatearMonto(cargoEnvases)}</strong>
                      </div>
                    )}
                  </div>

                  <div className="caja-customer-form">
                    <h4>Datos del cliente</h4>
                    <div className="caja-form-grid">
                      <label>
                        Nombre / Razón Social
                        <input
                          value={clienteNombre}
                          onChange={(evento) => setClienteNombre(evento.target.value)}
                          placeholder="Consumidor Final"
                        />
                      </label>
                      <label>
                        Tipo de documento
                        <select
                          value={tipoDocumento}
                          onChange={(evento) => setTipoDocumento(evento.target.value)}
                        >
                          <option value="CF">Consumidor Final</option>
                          <option value="Cédula">Cédula</option>
                          <option value="RUC">RUC</option>
                          <option value="Pasaporte">Pasaporte</option>
                        </select>
                      </label>
                      <label>
                        Nº de documento
                        <input
                          value={numeroDocumento}
                          onChange={(evento) => setNumeroDocumento(evento.target.value)}
                          placeholder="Opcional"
                        />
                      </label>
                      <label>
                        Email (opcional)
                        <input
                          type="email"
                          value={emailCliente}
                          onChange={(evento) => setEmailCliente(evento.target.value)}
                          placeholder="cliente@correo.com"
                        />
                      </label>
                      <label className="caja-note-field">
                        Referencia / nota de pago pendiente o fiado
                        <input
                          value={notaCliente}
                          onChange={(evento) => setNotaCliente(evento.target.value)}
                          placeholder="Contacto, acuerdo o referencia"
                        />
                      </label>
                    </div>
                    {ventasSeleccionadas.length > 0 && (
                      <p className="caja-legal-note">
                        Los datos originales de la venta no se modifican. Si hay un excedente, los datos identifican al cliente al que se acredita.
                      </p>
                    )}
                  </div>

                  <div className="caja-payment-layout">
                    <section className="caja-payment-options">
                      <h4>Método de pago</h4>
                      <div className="caja-method-grid">
                        {METODOS_PAGO.map((metodo) => (
                          <label
                            className={`caja-method-option ${metodoPago === metodo.value ? 'selected' : ''}`}
                            key={metodo.value}
                          >
                            <input
                              type="radio"
                              name="metodoPago"
                              value={metodo.value}
                              checked={metodoPago === metodo.value}
                              onChange={(evento) => setMetodoPago(evento.target.value)}
                            />
                            <span>{metodo.label}</span>
                          </label>
                        ))}
                      </div>

                      <div className="caja-cash-received">
                        <label>
                          {metodoPago === 'saldo-favor' ? 'Saldo a favor a aplicar' : 'Monto recibido'}
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={montoCobro}
                            onChange={(evento) => setMontoCobro(evento.target.value)}
                            placeholder={saldoPendienteSeleccion.toFixed(2)}
                          />
                        </label>
                        <button
                          type="button"
                          className="caja-text-button"
                          onClick={() => setMontoCobro(
                            (metodoPago === 'saldo-favor'
                              ? Math.min(saldoPendienteSeleccion, saldoFavorDisponible)
                              : saldoPendienteSeleccion
                            ).toFixed(2),
                          )}
                        >
                          Aplicar saldo exacto
                        </button>
                        {metodoPago === 'saldo-favor' ? (
                          <p>Disponible: <strong>{formatearMonto(saldoFavorDisponible)}</strong></p>
                        ) : (
                          <p>
                            {Number(montoCobro) > saldoPendienteSeleccion
                              ? `Saldo a favor que se generará: ${formatearMonto(Number(montoCobro) - saldoPendienteSeleccion)}`
                              : `Saldo que quedará pendiente: ${formatearMonto(Math.max(0, saldoPendienteSeleccion - (Number(montoCobro) || 0)))}`}
                          </p>
                        )}
                      </div>

                      <label className="caja-receipt-type">
                        Tipo de comprobante interno
                        <select
                          value={tipoComprobante}
                          onChange={(evento) => setTipoComprobante(evento.target.value)}
                        >
                          <option>Ticket interno</option>
                          <option>Boleta (registro interno)</option>
                          <option>Factura (registro interno)</option>
                        </select>
                      </label>
                      <p className="caja-legal-note">
                        El comprobante se guarda e imprime localmente; el prototipo no está conectado al SRI ni emite documentos electrónicos autorizados.
                      </p>
                    </section>

                    <section className="caja-totals-panel">
                      <h4>Resumen de cobro</h4>
                      <div><span>Subtotal de productos</span><strong>{formatearMonto(subtotalProductos)}</strong></div>
                      {cargoEnvases > 0 && (
                        <div><span>Envases</span><strong>{formatearMonto(cargoEnvases)}</strong></div>
                      )}
                      <div>
                        <span>IVA <small>(no configurado)</small></span>
                        <strong>{formatearMonto(ivaFactura)}</strong>
                      </div>
                      {pedidosSinVentaSeleccionados.length > 0 && (
                        <label className="caja-tip-row">
                          <span>Propina opcional</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={propina}
                            onChange={(evento) => setPropina(evento.target.value)}
                            placeholder="0.00"
                          />
                        </label>
                      )}
                      <div><span>Total de ventas</span><strong>{formatearMonto(totalFactura)}</strong></div>
                      {propinaTotalSeleccionada > 0 && (
                        <div><span>Propina</span><strong>{formatearMonto(propinaTotalSeleccionada)}</strong></div>
                      )}
                      <div><span>Cobrado anteriormente</span><strong>{formatearMonto(totalCobradoSeleccion)}</strong></div>
                      <div className="caja-grand-total">
                        <span>Saldo pendiente</span><strong>{formatearMonto(saldoPendienteSeleccion)}</strong>
                      </div>
                      <button
                        type="button"
                        className="caja-button caja-button-primary caja-charge-button"
                        onClick={cobrarComandas}
                        disabled={!turnoAbierto || !cuentasSeleccionadasDatos.length}
                      >
                        Registrar cobro
                      </button>
                      <div className="caja-unpaid-actions">
                        <button
                          type="button"
                          className="caja-button caja-button-outline"
                          onClick={() => marcarComandasPendientes('pago-pendiente')}
                          disabled={!turnoAbierto || !cuentasSeleccionadasDatos.length}
                        >
                          Pago pendiente
                        </button>
                        <button
                          type="button"
                          className="caja-button caja-button-outline"
                          onClick={() => marcarComandasPendientes('sin-pagar')}
                          disabled={!turnoAbierto || !cuentasSeleccionadasDatos.length}
                        >
                          Fiado / Sin pagar
                        </button>
                      </div>
                      {!turnoAbierto && <p className="caja-inline-warning">Debes abrir caja para registrar el cobro.</p>}
                    </section>
                  </div>
                </>
              )}
            </section>
          </div>
        </>
      )}

      {pestanaActiva === 'registro' && (
        <RegistroVentasCaja
          ventas={ventas}
          cobros={cobros}
          cuentasPorCobrar={cuentasPorCobrar}
          saldosFavor={saldosFavor}
          onSeleccionarCuenta={seleccionarCuentaDesdeRegistro}
        />
      )}

      {pestanaActiva === 'arqueo' && (
        <section className="caja-arqueo-page">
          <div className="caja-section-heading">
            <div>
              <p className="caja-eyebrow">CONTROL DEL TURNO</p>
              <h3>Arqueo y cierre de caja</h3>
              <p>Revisa los movimientos del turno, cuenta el efectivo y registra cualquier diferencia.</p>
            </div>
            {!turnoAbierto && (
              <button type="button" className="caja-button caja-button-primary" onClick={() => setAccionRapida('abrir')}>
                Abrir nuevo turno
              </button>
            )}
          </div>

          {!turnoCaja ? (
            <div className="caja-empty-state">
              <h3>No hay un turno de caja</h3>
              <p>Abre caja con un monto inicial para comenzar el registro de movimientos.</p>
            </div>
          ) : (
            <>
              <div className="caja-arqueo-cards">
                <article><span>Monto inicial</span><strong>{formatearMonto(turnoCaja.montoInicial)}</strong></article>
                <article><span>Cobros en efectivo</span><strong>{formatearMonto(ingresosEfectivo)}</strong></article>
                <article><span>Otros medios de pago</span><strong>{formatearMonto(ingresosNoEfectivo)}</strong></article>
                <article><span>Salidas de efectivo</span><strong>{formatearMonto(gastosEfectivo)}</strong></article>
                <article className="expected"><span>Efectivo esperado</span><strong>{formatearMonto(efectivoEsperado)}</strong></article>
              </div>

              <div className="caja-arqueo-columns">
                <section className="caja-surface-card">
                  <h4>{turnoAbierto ? 'Conteo de efectivo' : 'Resultado del cierre'}</h4>
                  <p>
                    Turno {turnoCaja.fechaOperativa} · abierto por {turnoCaja.abiertoPor}
                    {turnoCaja.cerradoEn ? ` · cerrado ${formatearFecha(turnoCaja.cerradoEn)}` : ''}
                  </p>
                  {turnoAbierto ? (
                    <form onSubmit={cerrarTurno} className="caja-close-form">
                      <label>
                        Efectivo contado en caja
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={efectivoContado}
                          onChange={(evento) => setEfectivoContado(evento.target.value)}
                          placeholder="0.00"
                        />
                      </label>
                      <div className={`caja-difference ${diferenciaCaja < 0 ? 'negative' : diferenciaCaja > 0 ? 'positive' : ''}`}>
                        <span>Diferencia</span>
                        <strong>{formatearMonto(diferenciaCaja)}</strong>
                      </div>
                      <button type="submit" className="caja-button caja-button-primary">
                        Guardar arqueo y cerrar caja
                      </button>
                    </form>
                  ) : (
                    <div className={`caja-difference ${Number(turnoCaja.diferencia) < 0 ? 'negative' : Number(turnoCaja.diferencia) > 0 ? 'positive' : ''}`}>
                      <span>Efectivo contado · Diferencia</span>
                      <strong>
                        {formatearMonto(turnoCaja.efectivoContado)} · {formatearMonto(turnoCaja.diferencia)}
                      </strong>
                    </div>
                  )}
                  <p className="caja-legal-note">
                    El cierre guarda el arqueo del turno; no elimina comandas ni comprobantes.
                  </p>
                </section>

                <section className="caja-surface-card">
                  <h4>Resumen de actividad</h4>
                  <div className="caja-activity-summary">
                    <div><span>Cobros de comandas</span><strong>{formatearMonto(sumarMontos(cobrosComandasTurno, (cobro) => cobro.montoRecibido))}</strong></div>
                    <div><span>Ventas libres cobradas</span><strong>{formatearMonto(sumarMontos(cobrosVentasLibresTurno, (cobro) => cobro.montoRecibido))}</strong></div>
                    <div><span>Ventas en efectivo</span><strong>{formatearMonto(ingresosEfectivo)}</strong></div>
                    <div><span>Ventas no efectivo</span><strong>{formatearMonto(ingresosNoEfectivo)}</strong></div>
                  </div>
                </section>
              </div>

              <section className="caja-surface-card caja-movements-card">
                <div className="caja-panel-heading">
                  <div><h4>Movimientos registrados</h4><p>Salidas de efectivo y ventas libres del turno.</p></div>
                  <span className="caja-count-pill">{movimientosTurno.length}</span>
                </div>
                {movimientosTurno.length === 0 ? (
                  <p className="caja-panel-hint">No hay movimientos adicionales en este turno.</p>
                ) : (
                  <div className="caja-movement-list">
                    {movimientosTurno.map((movimiento) => (
                      <article key={movimiento.id}>
                        <div>
                          <strong>{movimiento.concepto}</strong>
                          <small>{movimiento.tipo === 'egreso' ? 'Salida de efectivo' : `Venta libre · ${nombreMetodoPago(movimiento.metodoPago)}`} · {formatearFecha(movimiento.fecha)}</small>
                        </div>
                        <strong className={movimiento.tipo === 'egreso' ? 'expense' : 'income'}>
                          {movimiento.tipo === 'egreso' ? '−' : '+'}{formatearMonto(movimiento.monto)}
                        </strong>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              {arqueosCaja.length > 0 && (
                <section className="caja-surface-card caja-close-history">
                  <h4>Historial de arqueos</h4>
                  {arqueosCaja.slice(0, 5).map((arqueo) => (
                    <div key={arqueo.id}>
                      <span>{arqueo.fechaOperativa} · {formatearFecha(arqueo.fechaCierre)}</span>
                      <span>Esperado {formatearMonto(arqueo.efectivoEsperado)}</span>
                      <strong className={arqueo.diferencia < 0 ? 'expense' : arqueo.diferencia > 0 ? 'income' : ''}>
                        Diferencia {formatearMonto(arqueo.diferencia)}
                      </strong>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </section>
      )}

      {pestanaActiva === 'comprobantes' && (
        <section className="caja-receipts-page">
          <div className="caja-section-heading">
            <div>
              <p className="caja-eyebrow">REGISTRO DE COBROS</p>
              <h3>Comprobantes</h3>
              <p>Documentos internos del prototipo, disponibles para consultar e imprimir.</p>
            </div>
          </div>
          <div className="caja-receipts-layout">
            <aside className="caja-receipt-list">
              <h4>Ventas registradas ({ventas.length})</h4>
              {ventas.length === 0 ? (
                <div className="caja-empty-state compact">
                  <strong>Aún no hay comprobantes</strong>
                  <span>Se mostrarán aquí al cobrar o registrar una venta libre.</span>
                </div>
              ) : (
                ventas.map((comprobante) => {
                  const saldo = calcularSaldoPendienteVenta(comprobante, cobros);
                  const cobrado = calcularTotalCobradoVenta(comprobante.id, cobros);
                  const estadoCobro = comprobante.estado === 'anulado'
                    ? 'Venta anulada'
                    : saldo > 0 && cobrado > 0
                      ? 'Pago parcial'
                      : saldo > 0
                        ? 'Por cobrar'
                        : 'Pagada';
                  return (
                  <button
                    type="button"
                    key={comprobante.id}
                    className={`caja-receipt-list-item ${reciboSeleccionado?.id === comprobante.id ? 'selected' : ''}`}
                    onClick={() => setComprobanteSeleccionadoId(comprobante.id)}
                  >
                    <span>
                      <strong>{comprobante.folio}</strong>
                      <small>{comprobante.cliente?.nombre || 'Venta libre'} · {formatearFecha(comprobante.fechaVenta || comprobante.fecha)}</small>
                    </span>
                    <span className="caja-receipt-list-end">
                      <strong>{formatearMonto(comprobante.total)}</strong>
                      <small className={comprobante.estado === 'anulado' ? 'voided' : ''}>
                        {estadoCobro}
                      </small>
                    </span>
                  </button>
                  );
                })
              )}
            </aside>

            <div className="caja-receipt-detail">
              {reciboSeleccionado ? (
                <>
                  <div className="caja-receipt-toolbar">
                    <span>{reciboSeleccionado.estado === 'anulado' ? 'Comprobante anulado' : 'Comprobante interno'}</span>
                    <button type="button" className="caja-button caja-button-primary" onClick={() => window.print()}>
                      Imprimir
                    </button>
                  </div>
                  <article className="caja-print-receipt">
                    <div className="caja-receipt-brand">
                      <p>BAR RESTAURANTE</p>
                      <h3>PARADA 13</h3>
                      <span>Gracias por visitarnos</span>
                    </div>
                    <div className="caja-receipt-title">
                      <strong>{reciboSeleccionado.tipo}</strong>
                      <span>{reciboSeleccionado.folio}</span>
                      {reciboSeleccionado.estado === 'anulado' && <b>ANULADO</b>}
                    </div>
                    <div className="caja-receipt-meta">
                      <span>Fecha de venta: {formatearFecha(reciboSeleccionado.fechaVenta || reciboSeleccionado.fecha)}</span>
                      <span>Cajero: {reciboSeleccionado.cajero || '—'}</span>
                      <span>Cliente: {reciboSeleccionado.cliente?.nombre || 'Consumidor Final'}</span>
                      {reciboSeleccionado.cliente?.numeroDocumento && (
                        <span>
                          {reciboSeleccionado.cliente.tipoDocumento}: {reciboSeleccionado.cliente.numeroDocumento}
                        </span>
                      )}
                      {reciboSeleccionado.cliente?.email && <span>Email: {reciboSeleccionado.cliente.email}</span>}
                      {reciboSeleccionado.referencias?.length > 0 && (
                        <span>Comandas: {reciboSeleccionado.referencias.join(', ')}</span>
                      )}
                    </div>
                    <div className="caja-receipt-lines">
                      <div className="caja-receipt-line heading">
                        <span>Descripción</span><span>Cant.</span><span>Total</span>
                      </div>
                      {(reciboSeleccionado.items || []).map((item, index) => {
                        const cantidad = Number(item.quantity ?? item.cantidad) || 1;
                        const precio = Number(item.customPrice ?? item.precio ?? item.price) || 0;
                        return (
                          <div className="caja-receipt-line" key={`${item.uniqueKey || item.nombre || item.name}-${index}`}>
                            <span>{item.nombre || item.name || 'Producto'}</span>
                            <span>{cantidad}</span>
                            <strong>{formatearMonto(cantidad * precio)}</strong>
                          </div>
                        );
                      })}
                    </div>
                    <div className="caja-receipt-totals">
                      <div><span>Subtotal de productos</span><strong>{formatearMonto(subtotalProductosRecibo)}</strong></div>
                      {reciboSeleccionado.cargoEnvases > 0 && (
                        <div><span>Envases para llevar</span><strong>{formatearMonto(reciboSeleccionado.cargoEnvases)}</strong></div>
                      )}
                      <div><span>IVA (no configurado)</span><strong>{formatearMonto(reciboSeleccionado.iva)}</strong></div>
                      {reciboSeleccionado.propina > 0 && (
                        <div><span>Propina</span><strong>{formatearMonto(reciboSeleccionado.propina)}</strong></div>
                      )}
                      <div className="total"><span>Total</span><strong>{formatearMonto(reciboSeleccionado.total)}</strong></div>
                      <div>
                        <span>Cobrado</span>
                        <strong>{formatearMonto(calcularTotalCobradoVenta(reciboSeleccionado.id, cobros))}</strong>
                      </div>
                      <div>
                        <span>Saldo pendiente</span>
                        <strong>{formatearMonto(calcularSaldoPendienteVenta(reciboSeleccionado, cobros))}</strong>
                      </div>
                      {reciboSeleccionado.estado === 'anulado' && (
                        <div>
                          <span>Estado</span>
                          <strong>Anulado; los pagos aplicados quedan como saldo a favor.</strong>
                        </div>
                      )}
                      {cobros.some((cobro) => (
                        cobro.aplicaciones?.some((aplicacion) => aplicacion.ventaId === reciboSeleccionado.id)
                      )) && (
                        <div>
                          <span>Métodos de cobro</span>
                          <strong>{[...new Set(cobros
                            .filter((cobro) => cobro.aplicaciones?.some(
                              (aplicacion) => aplicacion.ventaId === reciboSeleccionado.id,
                            ))
                            .map((cobro) => nombreMetodoPago(cobro.metodoPago)))].join(', ')}</strong>
                        </div>
                      )}
                    </div>
                    {reciboSeleccionado.nota && <p className="caja-receipt-note">Nota: {reciboSeleccionado.nota}</p>}
                    {reciboSeleccionado.motivoAnulacion && (
                      <p className="caja-receipt-note">Anulación: {reciboSeleccionado.motivoAnulacion}</p>
                    )}
                    <p className="caja-receipt-disclaimer">
                      Comprobante interno del prototipo. No reemplaza un documento tributario autorizado.
                    </p>
                  </article>
                </>
              ) : (
                <div className="caja-empty-state invoice-empty">
                  <h3>Selecciona un comprobante</h3>
                  <p>El detalle aparecerá aquí para consulta e impresión.</p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {accionRapida && (
        <div className="caja-modal-backdrop" role="presentation">
          <form
            className="caja-action-modal"
            onSubmit={
              accionRapida === 'abrir'
                ? abrirCaja
                : accionRapida === 'egreso'
                  ? registrarEgreso
                  : registrarVentaLibre
            }
          >
            <button
              type="button"
              className="caja-modal-close"
              aria-label="Cerrar"
              onClick={() => setAccionRapida('')}
            >
              ×
            </button>
            {accionRapida === 'abrir' && (
              <>
                <p className="caja-eyebrow">INICIO DE TURNO</p>
                <h3>Abrir caja</h3>
                <p>Registra el efectivo disponible al iniciar este turno.</p>
                <label>
                  Monto inicial
                  <input
                    autoFocus
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={montoApertura}
                    onChange={(evento) => setMontoApertura(evento.target.value)}
                    placeholder="0.00"
                  />
                </label>
                <button type="submit" className="caja-button caja-button-primary">Abrir turno</button>
              </>
            )}
            {accionRapida === 'egreso' && (
              <>
                <p className="caja-eyebrow">MOVIMIENTO DE CAJA</p>
                <h3>Registrar salida de efectivo</h3>
                <p>El monto se descontará del efectivo esperado al cierre.</p>
                <label>
                  Motivo
                  <input
                    autoFocus
                    required
                    value={motivoEgreso}
                    onChange={(evento) => setMotivoEgreso(evento.target.value)}
                    placeholder="Ej. compra urgente"
                  />
                </label>
                <label>
                  Monto
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={montoEgreso}
                    onChange={(evento) => setMontoEgreso(evento.target.value)}
                    placeholder="0.00"
                  />
                </label>
                <button type="submit" className="caja-button caja-button-primary">Registrar egreso</button>
              </>
            )}
            {accionRapida === 'venta-libre' && (
              <>
                <p className="caja-eyebrow">VENTA RÁPIDA</p>
                <h3>Registrar venta libre</h3>
                <p>Selecciona un producto del catálogo para registrar su venta y descontar stock si tiene escandallo.</p>
                <label>
                  Producto
                  <select
                    autoFocus
                    required
                    value={productoVentaLibreId}
                    onChange={(evento) => setProductoVentaLibreId(evento.target.value)}
                  >
                    <option value="">Selecciona un producto</option>
                    {catalogoReventa.map((producto) => (
                      <option key={producto.id} value={producto.id}>
                        {producto.name} · {formatearMonto(producto.price)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Cantidad
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={cantidadVentaLibre}
                    onChange={(evento) => setCantidadVentaLibre(evento.target.value)}
                  />
                </label>
                <p className="caja-sale-total">
                  Total: <strong>{formatearMonto((Number(productoVentaLibre?.price) || 0) * (Number(cantidadVentaLibre) || 0))}</strong>
                  {productoVentaLibre && !productoVentaLibre.escandalloId && <small>Este producto todavía no tiene escandallo; se registrará la venta sin descuento de stock.</small>}
                </p>
                <label>
                  Método de pago
                  <select value={metodoVentaLibre} onChange={(evento) => setMetodoVentaLibre(evento.target.value)}>
                    {METODOS_PAGO.filter((metodo) => metodo.value !== 'saldo-favor').map((metodo) => (
                      <option key={metodo.value} value={metodo.value}>{metodo.label}</option>
                    ))}
                  </select>
                </label>
                <button type="submit" className="caja-button caja-button-primary">Registrar venta</button>
              </>
            )}
          </form>
        </div>
      )}

      {pedidoAEditar && (
        <ModalEditarPedido
          pedido={pedidoAEditar}
          onClose={cerrarModalEditar}
        />
      )}
    </div>
  );
}
