import { useState } from 'react';
import {
  calcularHorasHastaCobro,
  calcularSaldoPendienteVenta,
  calcularTotalCobradoVenta,
} from '../utils/salesLedger';
import { obtenerFechaOperativa } from '../utils/clock';

const formatearMonto = (valor) => `$${(Number(valor) || 0).toFixed(2)}`;

const formatearFecha = (valor) => new Date(valor).toLocaleString('es-EC', {
  dateStyle: 'short',
  timeStyle: 'short',
});

const etiquetaMetodo = (metodo) => ({
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  qr: 'QR',
  'saldo-favor': 'Saldo a favor',
}[metodo] || metodo || '—');

const formatearDemora = (horas) => {
  if (horas === null) return '—';
  if (horas < 1) return 'Menos de 1 h';
  const dias = Math.floor(horas / 24);
  const horasRestantes = horas % 24;
  return [
    dias ? `${dias} d` : '',
    horasRestantes ? `${horasRestantes} h` : '',
  ].filter(Boolean).join(' ') || '0 h';
};

export default function RegistroVentasCaja({
  ventas,
  cobros,
  cuentasPorCobrar,
  saldosFavor,
  onSeleccionarCuenta,
  onExportar,
}) {
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  const dentroDelPeriodo = (registro, fechaCampo) => {
    const fecha = registro.fechaOperativa
      || obtenerFechaOperativa(new Date(registro[fechaCampo] || registro.fecha));
    return (!fechaDesde || fecha >= fechaDesde) && (!fechaHasta || fecha <= fechaHasta);
  };
  const ventasPeriodo = ventas.filter((venta) => dentroDelPeriodo(venta, 'fechaVenta'));
  const cobrosPeriodo = cobros.filter((cobro) => dentroDelPeriodo(cobro, 'fecha'));
  const ventasValidas = ventasPeriodo.filter((venta) => venta.estado !== 'anulado');
  const cobrosValidos = cobrosPeriodo.filter((cobro) => cobro.estado !== 'anulado');
  const totalVentas = ventasValidas.reduce((total, venta) => total + Number(venta.total || 0), 0);
  const totalCobrado = cobrosValidos.reduce(
    (total, cobro) => total + Number(cobro.montoRecibido || 0),
    0,
  );
  const totalPendiente = cuentasPorCobrar.reduce(
    (total, cuenta) => total + cuenta.saldoPendiente,
    0,
  );
  const totalSaldoFavor = saldosFavor.reduce(
    (total, saldo) => total + saldo.saldo,
    0,
  );
  const ventasPorId = new Map(ventas.map((venta) => [venta.id, venta]));

  return (
    <section className="caja-ledger-page">
      <div className="caja-section-heading">
        <div>
          <p className="caja-eyebrow">REGISTRO PERMANENTE DEL PROTOTIPO</p>
          <h3>Ventas, cobros y saldos</h3>
          <p>La fecha de venta y la fecha de cada cobro se registran por separado.</p>
        </div>
      </div>

      <div className="caja-ledger-filters">
        <label>
          Desde
          <input type="date" value={fechaDesde} onChange={(evento) => setFechaDesde(evento.target.value)} />
        </label>
        <label>
          Hasta
          <input type="date" value={fechaHasta} onChange={(evento) => setFechaHasta(evento.target.value)} />
        </label>
        <button
          type="button"
          className="caja-button caja-button-secondary"
          onClick={() => {
            setFechaDesde('');
            setFechaHasta('');
          }}
        >
          Ver todo
        </button>
        {onExportar && (
          <button
            type="button"
            className="caja-button caja-button-primary"
            onClick={() => onExportar(ventasPeriodo, cobrosPeriodo)}
          >
            Exportar período a CSV
          </button>
        )}
      </div>

      <div className="caja-ledger-summary">
        <article><span>Ventas válidas del período</span><strong>{formatearMonto(totalVentas)}</strong></article>
        <article><span>Dinero recibido en el período</span><strong>{formatearMonto(totalCobrado)}</strong></article>
        <article><span>Por cobrar actualmente</span><strong>{formatearMonto(totalPendiente)}</strong></article>
        <article><span>Saldo a favor disponible</span><strong>{formatearMonto(totalSaldoFavor)}</strong></article>
      </div>

      <section className="caja-ledger-card">
        <div className="caja-panel-heading">
          <div>
            <p className="caja-eyebrow">CUENTAS ABIERTAS</p>
            <h4>Cuentas por cobrar</h4>
          </div>
          <span className="caja-count-pill">{cuentasPorCobrar.length}</span>
        </div>
        {cuentasPorCobrar.length === 0 ? (
          <p className="caja-panel-hint">No hay saldos pendientes.</p>
        ) : (
          <div className="caja-ledger-table-wrap">
            <table className="caja-ledger-table">
              <thead>
                <tr>
                  <th>Venta</th><th>Cliente</th><th>Fecha de venta</th><th>Total</th><th>Saldo</th>
                  {onSeleccionarCuenta && <th />}
                </tr>
              </thead>
              <tbody>
                {cuentasPorCobrar.map((cuenta) => (
                  <tr key={cuenta.id}>
                    <td>{cuenta.referencias.join(', ')}</td>
                    <td>{cuenta.cliente?.nombre || 'Consumidor Final'}</td>
                    <td>{formatearFecha(cuenta.fechaVenta)}</td>
                    <td>{formatearMonto(cuenta.total)}</td>
                    <td><strong>{formatearMonto(cuenta.saldoPendiente)}</strong></td>
                    {onSeleccionarCuenta && (
                      <td>
                        <button
                          type="button"
                          className="caja-ledger-action"
                          onClick={() => onSeleccionarCuenta(cuenta.id)}
                        >
                          Registrar cobro
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="caja-ledger-card">
        <div className="caja-panel-heading">
          <div>
            <p className="caja-eyebrow">MOVIMIENTOS DE DINERO</p>
            <h4>Cobros recibidos</h4>
          </div>
          <span className="caja-count-pill">{cobrosPeriodo.length}</span>
        </div>
        {cobrosPeriodo.length === 0 ? (
          <p className="caja-panel-hint">No hay cobros en el período seleccionado.</p>
        ) : (
          <div className="caja-ledger-table-wrap">
            <table className="caja-ledger-table">
              <thead>
                <tr>
                  <th>Fecha del cobro</th><th>Comprobante</th><th>Venta(s)</th>
                  <th>Cliente</th><th>Demora</th><th>Método</th><th>Recibido</th><th>Aplicado</th>
                  <th>Saldo a favor generado / usado</th><th>Saldo pendiente</th>
                </tr>
              </thead>
              <tbody>
                {cobrosPeriodo.map((cobro) => (
                  <tr key={cobro.id} className={cobro.estado === 'anulado' ? 'is-voided' : ''}>
                    <td>{formatearFecha(cobro.fecha)}</td>
                    <td>{cobro.folio}</td>
                    <td>{(cobro.ventaIds || [])
                      .map((id) => ventasPorId.get(id)?.folio || id)
                      .join(', ') || '—'}</td>
                    <td>{cobro.cliente?.nombre || 'Consumidor Final'}</td>
                    <td>{(cobro.aplicaciones || []).map((aplicacion) => {
                      const venta = ventasPorId.get(aplicacion.ventaId);
                      const horas = calcularHorasHastaCobro(
                        venta?.fechaVenta || venta?.fecha,
                        cobro.fecha,
                      );
                      return `${venta?.folio || aplicacion.ventaId}: ${formatearDemora(horas)}`;
                    }).join('; ') || '—'}</td>
                    <td>{etiquetaMetodo(cobro.metodoPago)}</td>
                    <td>{formatearMonto(cobro.montoRecibido)}</td>
                    <td>{formatearMonto(cobro.montoAplicado)}</td>
                    <td>
                      Generado: {formatearMonto(cobro.saldoFavorGenerado)}
                      {cobro.saldoFavorUsado > 0 && ` · Usado: ${formatearMonto(cobro.saldoFavorUsado)}`}
                    </td>
                    <td>{formatearMonto(cobro.saldoPendientePosterior)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="caja-ledger-card">
        <div className="caja-panel-heading">
          <div>
            <p className="caja-eyebrow">HISTORIAL DE VENTAS</p>
            <h4>Ventas registradas</h4>
          </div>
          <span className="caja-count-pill">{ventasPeriodo.length}</span>
        </div>
        {ventasPeriodo.length === 0 ? (
          <p className="caja-panel-hint">No hay ventas en el período seleccionado.</p>
        ) : (
          <div className="caja-ledger-table-wrap">
            <table className="caja-ledger-table">
              <thead>
                <tr>
                  <th>Fecha de venta</th><th>Folio</th><th>Cliente</th><th>Detalle</th>
                  <th>Total</th><th>Cobrado</th><th>Saldo</th><th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {ventasPeriodo.map((venta) => {
                  const saldo = calcularSaldoPendienteVenta(venta, cobros);
                  const cobrado = calcularTotalCobradoVenta(venta.id, cobros);
                  const estado = venta.estado === 'anulado'
                    ? 'Anulada · crédito disponible'
                    : saldo > 0 && cobrado > 0
                      ? 'Pago parcial'
                      : saldo > 0
                        ? 'Por cobrar'
                        : 'Pagada';
                  return (
                    <tr key={venta.id} className={venta.estado === 'anulado' ? 'is-voided' : ''}>
                      <td>{formatearFecha(venta.fechaVenta || venta.fecha)}</td>
                      <td>{venta.folio}</td>
                      <td>{venta.cliente?.nombre || 'Consumidor Final'}</td>
                      <td>{venta.referencias?.join(', ') || venta.origen}</td>
                      <td>{formatearMonto(venta.total)}</td>
                      <td>{formatearMonto(cobrado)}</td>
                      <td>{formatearMonto(saldo)}</td>
                      <td>{estado}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="caja-ledger-card">
        <div className="caja-panel-heading">
          <div>
            <p className="caja-eyebrow">CRÉDITOS DEL CLIENTE</p>
            <h4>Saldos a favor</h4>
          </div>
          <span className="caja-count-pill">{saldosFavor.length}</span>
        </div>
        {saldosFavor.length === 0 ? (
          <p className="caja-panel-hint">No hay saldos a favor disponibles.</p>
        ) : (
          <div className="caja-ledger-credit-list">
            {saldosFavor.map((registro) => (
              <article key={registro.clienteKey}>
                <span>{registro.cliente?.nombre || 'Cliente identificado en el registro'}</span>
                <strong>{formatearMonto(registro.saldo)}</strong>
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="caja-ledger-disclaimer">
        Estos registros se guardan localmente en este prototipo. Al crear el backend, esta lógica deberá persistirse en la base de datos.
      </p>
    </section>
  );
}
