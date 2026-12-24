import { useEffect, useState } from 'react';
import { usePedidos } from '../context/usePedidos';
import RegistroVentasCaja from './RegistroVentasCaja';
import {
  calcularHorasHastaCobro,
  calcularSaldoFavorCliente,
  calcularSaldoPendienteVenta,
  migrarRegistroVentas,
  SALES_STORAGE_KEYS,
} from '../utils/salesLedger';
import { obtenerFechaOperativa } from '../utils/clock';
import { calcularTotalComanda } from '../utils/orderPricing';
import '../styles/CajaPage.css';

const leerStorage = (clave) => {
  const valor = localStorage.getItem(clave);
  return valor === null ? null : JSON.parse(valor);
};

const cargarRegistro = (pedidos, pagosRealizados) => {
  const migrado = migrarRegistroVentas({
    comprobantes: leerStorage('parada13-caja-comprobantes') || [],
    pedidos,
    pagosRealizados,
    detallesCobro: leerStorage('parada13-caja-detalles-cobro') || {},
  });
  return {
    ventas: leerStorage(SALES_STORAGE_KEYS.ventas) || migrado.ventas,
    cobros: leerStorage(SALES_STORAGE_KEYS.cobros) || migrado.cobros,
  };
};

const escaparCsv = (valor) => `"${String(valor ?? '').replace(/"/g, '""')}"`;

export default function ReporteCajaPage() {
  const { pedidos, pagosRealizados } = usePedidos();
  const [registro, setRegistro] = useState(() => cargarRegistro(pedidos, pagosRealizados));

  useEffect(() => {
    const actualizarRegistro = (evento) => {
      if (
        evento.key === SALES_STORAGE_KEYS.ventas
        || evento.key === SALES_STORAGE_KEYS.cobros
        || evento.key === 'parada13-caja-comprobantes'
      ) {
        setRegistro(cargarRegistro(pedidos, pagosRealizados));
      }
    };
    window.addEventListener('storage', actualizarRegistro);
    return () => window.removeEventListener('storage', actualizarRegistro);
  }, [pedidos, pagosRealizados]);

  const ventasActivas = registro.ventas.filter((venta) => venta.estado !== 'anulado');
  const idsFacturados = new Set(ventasActivas.flatMap(
    (venta) => (venta.orderIds || []).map(String),
  ));
  const cuentasPorCobrar = [
    ...ventasActivas.map((venta) => ({
      id: venta.id,
      ventaIds: [venta.id],
      pedidoIds: (venta.orderIds || []).map(String),
      referencias: venta.referencias || [],
      cliente: venta.cliente,
      total: Number(venta.total) || 0,
      saldoPendiente: calcularSaldoPendienteVenta(venta, registro.cobros),
      fechaVenta: venta.fechaVenta || venta.fecha,
      sinFactura: false,
    })).filter((cuenta) => cuenta.saldoPendiente > 0),
    ...pedidos.filter((pedido) => (
      !idsFacturados.has(String(pedido.id))
      && !pagosRealizados[pedido.id]
    )).map((pedido) => ({
      id: `pedido-${pedido.id}`,
      ventaIds: [],
      pedidoIds: [String(pedido.id)],
      referencias: [`#${pedido.numeroComanda} · ${pedido.mesa}`],
      cliente: null,
      total: calcularTotalComanda(pedido),
      saldoPendiente: calcularTotalComanda(pedido),
      fechaVenta: pedido.creadoEn || pedido.id,
      sinFactura: true,
    })),
  ];
  const clientes = [...new Set(registro.cobros.map((cobro) => cobro.clienteKey).filter(Boolean))];
  const saldosFavor = clientes.map((clienteKey) => ({
    clienteKey,
    saldo: calcularSaldoFavorCliente(clienteKey, registro.ventas, registro.cobros),
    cliente: registro.ventas.find((venta) => venta.clienteKey === clienteKey)?.cliente,
  })).filter((saldo) => saldo.saldo > 0);

  const exportarPeriodo = (ventas, cobros) => {
    const ventasPorId = new Map(registro.ventas.map((venta) => [venta.id, venta]));
    const filas = [
      ['Tipo de registro', 'Fecha', 'Folio', 'Venta(s) relacionada(s)', 'Cliente', 'Método', 'Total venta', 'Recibido', 'Aplicado', 'Saldo a favor generado', 'Saldo a favor usado', 'Tiempo hasta el cobro', 'Saldo pendiente', 'Estado'],
      ...ventas.map((venta) => [
        'Venta',
        new Date(venta.fechaVenta || venta.fecha).toLocaleString('es-EC'),
        venta.folio,
        (venta.referencias || []).join(', '),
        venta.cliente?.nombre || 'Consumidor Final',
        '',
        venta.total,
        '',
        '',
        '',
        '',
        '',
        calcularSaldoPendienteVenta(venta, registro.cobros),
        venta.estado === 'anulado' ? 'Anulada' : 'Vigente',
      ]),
      ...cobros.map((cobro) => [
        'Cobro',
        new Date(cobro.fecha).toLocaleString('es-EC'),
        cobro.folio,
        (cobro.ventaIds || []).map((id) => ventasPorId.get(id)?.folio || id).join(', '),
        cobro.cliente?.nombre || ventasPorId.get(cobro.ventaIds?.[0])?.cliente?.nombre || 'Cliente',
        cobro.metodoPago,
        '',
        cobro.montoRecibido,
        cobro.montoAplicado,
        cobro.saldoFavorGenerado,
        cobro.saldoFavorUsado,
        (cobro.aplicaciones || []).map((aplicacion) => {
          const venta = ventasPorId.get(aplicacion.ventaId);
          const horas = calcularHorasHastaCobro(
            venta?.fechaVenta || venta?.fecha,
            cobro.fecha,
          );
          if (horas === null) return `${venta?.folio || aplicacion.ventaId}: sin fecha`;
          const dias = Math.floor(horas / 24);
          const horasRestantes = horas % 24;
          return `${venta?.folio || aplicacion.ventaId}: ${dias}d ${horasRestantes}h`;
        }).join(', '),
        cobro.saldoPendientePosterior,
        cobro.estado === 'anulado' ? 'Anulado' : 'Vigente',
      ]),
    ];
    const contenido = `\uFEFF${filas.map((fila) => fila.map(escaparCsv).join(';')).join('\r\n')}`;
    const archivo = new Blob([contenido], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `registro-ventas-${obtenerFechaOperativa()}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <RegistroVentasCaja
      ventas={registro.ventas}
      cobros={registro.cobros}
      cuentasPorCobrar={cuentasPorCobrar}
      saldosFavor={saldosFavor}
      onExportar={exportarPeriodo}
    />
  );
}
