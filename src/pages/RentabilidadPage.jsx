import { useEffect, useMemo, useState } from 'react';
import { obtenerFechaOperativa } from '../utils/clock';
import {
  anularPagoGasto,
  anularRegistroGasto,
  calcularPagadoRegistro,
  cambiarEstadoDefinicionGasto,
  crearDefinicionGasto,
  crearPagoGasto,
  crearRegistroGasto,
  actualizarDefinicionGasto,
  CATEGORIAS_GASTO,
  estadoGastosVacio,
  FRECUENCIAS_GASTO,
  migrarGastosFijosLegados,
  METODOS_PAGO_GASTO,
  OPERATING_EXPENSES_STORAGE_KEYS,
} from '../utils/operatingExpenses';
import { calcularBalanceFinanciero, agruparGastosPorCategoria } from '../utils/financialReport';
import { INVENTORY_STORAGE_KEYS } from '../utils/inventory';
import { migrarRegistroVentas, SALES_STORAGE_KEYS } from '../utils/salesLedger';
import { usePedidos } from '../context/usePedidos';
import '../styles/RentabilidadPage.css';

const obtenerPeriodoActual = () => obtenerFechaOperativa().slice(0, 7);
const formatearMonto = (monto) => `$${(Number(monto) || 0).toFixed(2)}`;
const formatearPorcentaje = (monto) => (
  Number.isFinite(monto) ? `${monto.toFixed(1)}%` : 'Incompleto'
);
const nombreFrecuencia = (id) => FRECUENCIAS_GASTO.find((frecuencia) => frecuencia.id === id)?.label || id;
const nombreMetodo = (id) => METODOS_PAGO_GASTO.find((metodo) => metodo.id === id)?.label || id;

const nuevaDefinicion = () => ({
  concepto: '',
  categoria: CATEGORIAS_GASTO[0],
  tipoCosto: 'fijo',
  frecuencia: 'mensual',
  estimadoMin: '',
  estimadoMax: '',
  notas: '',
});

const nuevoRegistro = () => ({
  definicionId: '',
  concepto: '',
  categoria: CATEGORIAS_GASTO[0],
  frecuencia: 'ocasional',
  fechaGasto: obtenerFechaOperativa(),
  montoReal: '',
  notas: '',
});

const nuevoPago = (registroId = '', monto = '') => ({
  registroId,
  monto: String(monto),
  fechaPago: obtenerFechaOperativa(),
  metodoPago: 'efectivo',
  notas: '',
});

const leerEstadoGastos = () => {
  const actual = localStorage.getItem(OPERATING_EXPENSES_STORAGE_KEYS.current);
  if (actual !== null) {
    const estado = JSON.parse(actual);
    if (
      !Array.isArray(estado.definiciones)
      || !Array.isArray(estado.registros)
      || !Array.isArray(estado.pagos)
    ) {
      throw new Error('El registro de gastos guardado no tiene el formato esperado.');
    }
    return { ...estado, pagosLegados: estado.pagosLegados || [] };
  }

  const anterior = localStorage.getItem(OPERATING_EXPENSES_STORAGE_KEYS.legacy);
  return anterior === null
    ? estadoGastosVacio()
    : migrarGastosFijosLegados(JSON.parse(anterior));
};

const leerMovimientosInventario = () => JSON.parse(
  localStorage.getItem(INVENTORY_STORAGE_KEYS.movements) || '[]',
);

const leerRegistroVentas = (pedidos, pagosRealizados) => {
  const migrado = migrarRegistroVentas({
    comprobantes: JSON.parse(localStorage.getItem('parada13-caja-comprobantes') || '[]'),
    pedidos,
    pagosRealizados,
    detallesCobro: JSON.parse(localStorage.getItem('parada13-caja-detalles-cobro') || '{}'),
  });
  const fusionar = (clave, registrosMigrados) => {
    const guardados = localStorage.getItem(clave);
    if (guardados === null) return registrosMigrados;
    const registros = JSON.parse(guardados);
    const ids = new Set(registros.map((registro) => registro.id));
    return [...registros, ...registrosMigrados.filter((registro) => !ids.has(registro.id))];
  };
  return {
    ventas: fusionar(SALES_STORAGE_KEYS.ventas, migrado.ventas),
    cobros: fusionar(SALES_STORAGE_KEYS.cobros, migrado.cobros),
  };
};

const formatEstimate = (definition) => {
  if (definition.estimadoMin === null || definition.estimadoMin === undefined) {
    return 'Sin estimado';
  }
  const estimate = definition.estimadoMin === definition.estimadoMax
    ? formatearMonto(definition.estimadoMin)
    : `${formatearMonto(definition.estimadoMin)}–${formatearMonto(definition.estimadoMax)}`;
  return `${estimate} · ${nombreFrecuencia(definition.frecuencia).toLowerCase()}`;
};

export default function RentabilidadPage() {
  const { pedidos, pagosRealizados } = usePedidos();
  const [periodo, setPeriodo] = useState(obtenerPeriodoActual);
  const [pestana, setPestana] = useState('resumen');
  const [gastos, setGastos] = useState(leerEstadoGastos);
  const [movimientos, setMovimientos] = useState(leerMovimientosInventario);
  const [registroVentas, setRegistroVentas] = useState(
    () => leerRegistroVentas(pedidos, pagosRealizados),
  );
  const [formDefinicionVisible, setFormDefinicionVisible] = useState(false);
  const [definicionEditando, setDefinicionEditando] = useState(null);
  const [formDefinicion, setFormDefinicion] = useState(nuevaDefinicion);
  const [formRegistroVisible, setFormRegistroVisible] = useState(false);
  const [formRegistro, setFormRegistro] = useState(nuevoRegistro);
  const [formPago, setFormPago] = useState(nuevoPago);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    const actualizarDatos = (evento) => {
      if (
        evento.key === OPERATING_EXPENSES_STORAGE_KEYS.current
        || evento.key === OPERATING_EXPENSES_STORAGE_KEYS.legacy
      ) {
        setGastos(leerEstadoGastos());
      }
      if (evento.key === INVENTORY_STORAGE_KEYS.movements) {
        setMovimientos(evento.newValue ? JSON.parse(evento.newValue) : []);
      }
      if (
        evento.key === SALES_STORAGE_KEYS.ventas
        || evento.key === SALES_STORAGE_KEYS.cobros
        || evento.key === 'parada13-caja-comprobantes'
      ) {
        setRegistroVentas(leerRegistroVentas(pedidos, pagosRealizados));
      }
    };
    window.addEventListener('storage', actualizarDatos);
    return () => window.removeEventListener('storage', actualizarDatos);
  }, [pedidos, pagosRealizados]);

  const balance = useMemo(() => calcularBalanceFinanciero({
    periodo,
    ventas: registroVentas.ventas,
    cobros: registroVentas.cobros,
    movimientos,
    registrosGasto: gastos.registros,
    pagosGasto: gastos.pagos,
  }), [periodo, registroVentas, movimientos, gastos.registros, gastos.pagos]);
  const gastosPorCategoria = useMemo(
    () => agruparGastosPorCategoria(gastos.registros, periodo),
    [gastos.registros, periodo],
  );
  const registrosDelPeriodo = gastos.registros
    .filter((registro) => registro.fechaGasto?.slice(0, 7) === periodo)
    .sort((a, b) => b.fechaGasto.localeCompare(a.fechaGasto));
  const definicionesActivas = gastos.definiciones.filter((definicion) => definicion.activo);
  const definicionesArchivadas = gastos.definiciones.filter((definicion) => !definicion.activo);
  const maxBarra = Math.max(
    balance.ventasNetas,
    balance.costoVentas,
    balance.gastosOperativos,
    Math.abs(balance.resultadoOperativo),
    1,
  );

  const persistir = (siguiente) => {
    try {
      localStorage.setItem(OPERATING_EXPENSES_STORAGE_KEYS.current, JSON.stringify(siguiente));
      setGastos(siguiente);
      setError('');
      setAviso('');
      return true;
    } catch (errorAlGuardar) {
      setError(`No se pudo guardar el cambio: ${errorAlGuardar.message}`);
      return false;
    }
  };

  const guardarDefinicion = (evento) => {
    evento.preventDefault();
    try {
      const definiciones = definicionEditando
        ? actualizarDefinicionGasto(gastos.definiciones, definicionEditando, formDefinicion)
        : [...gastos.definiciones, crearDefinicionGasto(formDefinicion)];
      if (persistir({ ...gastos, definiciones })) {
        setFormDefinicionVisible(false);
        setDefinicionEditando(null);
        setFormDefinicion(nuevaDefinicion());
        setAviso(definicionEditando ? 'Definición actualizada.' : 'Definición guardada.');
      }
    } catch (errorValidacion) {
      setError(errorValidacion.message);
    }
  };

  const editarDefinicion = (definicion) => {
    setDefinicionEditando(definicion.id);
    setFormDefinicion({
      concepto: definicion.concepto,
      categoria: definicion.categoria,
      tipoCosto: definicion.tipoCosto,
      frecuencia: definicion.frecuencia,
      estimadoMin: definicion.estimadoMin ?? '',
      estimadoMax: definicion.estimadoMax ?? '',
      notas: definicion.notas || '',
    });
    setFormDefinicionVisible(true);
  };

  const alternarDefinicion = (definicion) => {
    try {
      const definiciones = cambiarEstadoDefinicionGasto(
        gastos.definiciones,
        definicion.id,
        !definicion.activo,
      );
      if (persistir({ ...gastos, definiciones })) {
        setAviso(definicion.activo
          ? 'Definición archivada; sus registros históricos se conservan.'
          : 'Definición reactivada.');
      }
    } catch (errorCambio) {
      setError(errorCambio.message);
    }
  };

  const seleccionarDefinicionRegistro = (id) => {
    const definicion = definicionesActivas.find((item) => item.id === id);
    setFormRegistro({
      ...nuevoRegistro(),
      definicionId: id,
      concepto: definicion?.concepto || '',
      categoria: definicion?.categoria || CATEGORIAS_GASTO[0],
      frecuencia: definicion?.frecuencia || 'ocasional',
    });
  };

  const guardarRegistro = (evento) => {
    evento.preventDefault();
    const definicion = gastos.definiciones.find((item) => item.id === formRegistro.definicionId);
    try {
      const registro = crearRegistroGasto(definicion, formRegistro);
      if (persistir({ ...gastos, registros: [...gastos.registros, registro] })) {
        setFormRegistro(nuevoRegistro());
        setFormRegistroVisible(false);
        setAviso('Gasto real registrado. El estimado de la definición no se sumó al balance.');
      }
    } catch (errorValidacion) {
      setError(errorValidacion.message);
    }
  };

  const guardarPago = (evento) => {
    evento.preventDefault();
    const registro = gastos.registros.find((item) => item.id === formPago.registroId);
    try {
      const pago = crearPagoGasto(registro, gastos.pagos, formPago);
      if (persistir({ ...gastos, pagos: [...gastos.pagos, pago] })) {
        setFormPago(nuevoPago());
        setAviso('Pago registrado con su fecha real.');
      }
    } catch (errorValidacion) {
      setError(errorValidacion.message);
    }
  };

  const anularRegistro = (registro) => {
    const motivo = window.prompt(`Motivo para anular el gasto de ${registro.concepto}:`);
    if (motivo === null) return;
    try {
      const registros = anularRegistroGasto(gastos.registros, registro.id, motivo);
      if (persistir({ ...gastos, registros })) setAviso('Gasto anulado y excluido del balance; se conserva el historial.');
    } catch (errorAnulacion) {
      setError(errorAnulacion.message);
    }
  };

  const anularPago = (pago) => {
    const motivo = window.prompt('Motivo para anular este pago:');
    if (motivo === null) return;
    try {
      const pagos = anularPagoGasto(gastos.pagos, pago.id, motivo);
      if (persistir({ ...gastos, pagos })) setAviso('Pago anulado; se conserva el historial.');
    } catch (errorAnulacion) {
      setError(errorAnulacion.message);
    }
  };

  const iniciarPago = (registro, saldo) => {
    setFormPago(nuevoPago(registro.id, saldo));
  };

  return (
    <div className="fixed-expenses-page">
      <header className="fixed-expenses-heading">
        <div>
          <p className="fixed-expenses-eyebrow">CONTROL FINANCIERO · PROTOTIPO</p>
          <h1>Balance y rentabilidad</h1>
          <p>Compara ventas, costo de productos vendidos y gastos reales del negocio.</p>
        </div>
        <label className="financial-period-control">
          Período del balance
          <input type="month" value={periodo} onChange={(evento) => setPeriodo(evento.target.value)} />
        </label>
      </header>

      {error && <p className="fixed-expenses-feedback is-error" role="alert">{error}</p>}
      {aviso && <p className="fixed-expenses-feedback is-success" role="status">{aviso}</p>}

      <nav className="financial-tabs" aria-label="Secciones financieras">
        {[
          ['resumen', 'Balance y rentabilidad'],
          ['definiciones', 'Definición de gastos'],
          ['registros', 'Gastos reales y pagos'],
        ].map(([id, label]) => (
          <button
            type="button"
            className={pestana === id ? 'is-active' : ''}
            aria-pressed={pestana === id}
            key={id}
            onClick={() => {
              setPestana(id);
              setError('');
              setAviso('');
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {pestana === 'resumen' && (
        <section className="financial-dashboard">
          <div className="financial-section-title">
            <div>
              <p className="fixed-expenses-eyebrow">RESULTADO OPERATIVO · {periodo}</p>
              <h2>Resumen del período</h2>
            </div>
          </div>
          <div className="financial-summary-grid">
            <article>
              <span>Ventas netas</span>
              <strong>{formatearMonto(balance.ventasNetas)}</strong>
              <small>Sin IVA ni propinas</small>
            </article>
            <article>
              <span>Costo de productos vendidos</span>
              <strong>{formatearMonto(balance.costoVentas)}</strong>
              <small>Según consumos de inventario registrados</small>
            </article>
            <article>
              <span>Gastos operativos incurridos</span>
              <strong>{formatearMonto(balance.gastosOperativos)}</strong>
              <small>Registros reales, no estimados</small>
            </article>
            <article className={balance.resultadoOperativo === null
              ? 'is-incomplete'
              : balance.resultadoOperativo < 0 ? 'is-negative' : 'is-positive'}
            >
              <span>Resultado operativo</span>
              <strong>{balance.resultadoOperativo === null ? 'Incompleto' : formatearMonto(balance.resultadoOperativo)}</strong>
              <small>{balance.resultadoOperativo === null ? 'Faltan costos de productos vendidos' : 'Ventas netas − costo vendido − gastos reales'}</small>
            </article>
          </div>

          <div className="financial-detail-grid">
            <section className="financial-panel">
              <div className="fixed-expenses-panel-heading">
                <div>
                  <p className="fixed-expenses-eyebrow">COMPOSICIÓN</p>
                  <h2>Ventas y costos</h2>
                </div>
              </div>
              {[
                ['Ventas netas', balance.ventasNetas, 'sales'],
                ['Costo de ventas', balance.costoVentas, 'cost'],
                ['Gastos operativos', balance.gastosOperativos, 'expense'],
                ...(balance.resultadoOperativo === null
                  ? []
                  : [['Resultado operativo', balance.resultadoOperativo, balance.resultadoOperativo < 0 ? 'negative' : 'profit']]),
              ].map(([label, amount, kind]) => (
                <div className="financial-bar-row" key={label}>
                  <div><span>{label}</span><strong>{formatearMonto(amount)}</strong></div>
                  <div className="financial-bar-track">
                    <span
                      className={`financial-bar-fill is-${kind}`}
                      style={{ width: `${Math.min(100, (Math.abs(amount) / maxBarra) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
              <div className="financial-margin-pills">
                <span>Margen bruto <strong>{formatearPorcentaje(balance.margenBruto)}</strong></span>
                <span>Margen operativo <strong>{formatearPorcentaje(balance.margenOperativo)}</strong></span>
              </div>
            </section>

            <section className="financial-panel">
              <div className="fixed-expenses-panel-heading">
                <div>
                  <p className="fixed-expenses-eyebrow">MOVIMIENTO DE DINERO</p>
                  <h2>Cobros y obligaciones</h2>
                </div>
              </div>
              <dl className="financial-kpi-list">
                <div><dt>Cobros recibidos en el mes</dt><dd>{formatearMonto(balance.cobrosRecibidos)}</dd></div>
                <div><dt>Saldo por cobrar de ventas del mes</dt><dd>{formatearMonto(balance.saldoPorCobrar)}</dd></div>
                <div><dt>Pagos reales de gastos en el mes</dt><dd>{formatearMonto(balance.gastosPagadosPeriodo)}</dd></div>
                <div><dt>Gastos del mes pendientes de pago</dt><dd>{formatearMonto(balance.saldoGastosPorPagar)}</dd></div>
                <div><dt>Compras de inventario registradas</dt><dd>{formatearMonto(balance.comprasInventario)}</dd></div>
              </dl>
              <p className="financial-note">
                Las compras aumentan inventario; no se restan otra vez de la utilidad. Su costo entra al resultado cuando el producto se consume o vende.
              </p>
            </section>
          </div>

          <section className="financial-panel">
            <div className="fixed-expenses-panel-heading">
              <div>
                <p className="fixed-expenses-eyebrow">GASTO INCURRIDO</p>
                <h2>Gastos reales por categoría</h2>
              </div>
              <button type="button" className="fixed-expenses-text-button" onClick={() => setPestana('registros')}>
                Ver registros
              </button>
            </div>
            {gastosPorCategoria.length === 0 ? (
              <p className="fixed-expenses-no-payments">Aún no hay gastos reales en este período.</p>
            ) : (
              <div className="financial-category-list">
                {gastosPorCategoria.map((item) => {
                  const maxCategoria = gastosPorCategoria[0].monto || 1;
                  return (
                    <div className="financial-bar-row" key={item.categoria}>
                      <div><span>{item.categoria}</span><strong>{formatearMonto(item.monto)}</strong></div>
                      <div className="financial-bar-track">
                        <span className="financial-bar-fill is-expense" style={{ width: `${(item.monto / maxCategoria) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {balance.ventasSinCostoRegistrado > 0 && (
            <p className="fixed-expenses-feedback is-warning">
              {balance.ventasSinCostoRegistrado} venta(s) con productos no tienen consumos de inventario asociados. No se calcula utilidad ni márgenes para evitar mostrar una rentabilidad engañosa.
            </p>
          )}
          {balance.comprasHistoricasEstimadas > 0 && (
            <p className="fixed-expenses-feedback is-warning">
              {balance.comprasHistoricasEstimadas} compra(s) histórica(s) no guardaban el costo total exacto; se muestran con una estimación. Las compras nuevas guardan su importe real.
            </p>
          )}
          <p className="financial-disclaimer">
            Este es un balance operativo estimado, no un balance contable formal. No incluye saldo inicial de caja, deudas a proveedores, impuestos pendientes ni gastos que aún no se registren.
          </p>
        </section>
      )}

      {pestana === 'definiciones' && (
        <section className="fixed-expenses-section">
          <div className="fixed-expenses-panel-heading">
            <div>
              <p className="fixed-expenses-eyebrow">PLANTILLAS · NO SON GASTOS DEL BALANCE</p>
              <h2>Definición de gastos</h2>
            </div>
            <button type="button" className="fixed-expenses-primary-button" onClick={() => {
              setDefinicionEditando(null);
              setFormDefinicion(nuevaDefinicion());
              setFormDefinicionVisible((visible) => !visible);
            }}>
              {formDefinicionVisible ? 'Cerrar' : '+ Nueva definición'}
            </button>
          </div>

          {formDefinicionVisible && (
            <form className="fixed-expenses-form" onSubmit={guardarDefinicion}>
              <div className="fixed-expenses-form-grid">
                <label>Concepto
                  <input required maxLength={80} value={formDefinicion.concepto} placeholder="Ej. Pago diario de cocina" onChange={(evento) => setFormDefinicion({ ...formDefinicion, concepto: evento.target.value })} />
                </label>
                <label>Categoría
                  <select value={formDefinicion.categoria} onChange={(evento) => setFormDefinicion({ ...formDefinicion, categoria: evento.target.value })}>
                    {CATEGORIAS_GASTO.map((categoria) => <option key={categoria} value={categoria}>{categoria}</option>)}
                  </select>
                </label>
                <label>Comportamiento del costo
                  <select value={formDefinicion.tipoCosto} onChange={(evento) => setFormDefinicion({ ...formDefinicion, tipoCosto: evento.target.value })}>
                    <option value="fijo">Fijo / estable</option>
                    <option value="variable">Variable</option>
                  </select>
                </label>
                <label>Frecuencia
                  <select value={formDefinicion.frecuencia} onChange={(evento) => setFormDefinicion({ ...formDefinicion, frecuencia: evento.target.value })}>
                    {FRECUENCIAS_GASTO.map((frecuencia) => <option key={frecuencia.id} value={frecuencia.id}>{frecuencia.label}</option>)}
                  </select>
                </label>
                <label>Estimado mínimo por frecuencia (opcional)
                  <input type="number" min="0" step="0.01" value={formDefinicion.estimadoMin} placeholder="Ej. 10.00" onChange={(evento) => setFormDefinicion({ ...formDefinicion, estimadoMin: evento.target.value })} />
                </label>
                <label>Estimado máximo por frecuencia (opcional)
                  <input type="number" min="0" step="0.01" value={formDefinicion.estimadoMax} placeholder="Ej. 15.00" onChange={(evento) => setFormDefinicion({ ...formDefinicion, estimadoMax: evento.target.value })} />
                </label>
                <label className="fixed-expenses-notes-field">Notas
                  <textarea rows="2" maxLength={240} value={formDefinicion.notas} placeholder="Ej. El monto depende del volumen de ventas" onChange={(evento) => setFormDefinicion({ ...formDefinicion, notas: evento.target.value })} />
                </label>
              </div>
              <p className="financial-form-hint">
                El rango es orientativo. Solo los gastos reales que registres después participan en el balance.
              </p>
              <div className="fixed-expenses-form-actions">
                <button type="button" className="fixed-expenses-secondary-button" onClick={() => {
                  setFormDefinicionVisible(false);
                  setDefinicionEditando(null);
                  setFormDefinicion(nuevaDefinicion());
                }}>Cancelar</button>
                <button type="submit" className="fixed-expenses-primary-button">{definicionEditando ? 'Guardar cambios' : 'Guardar definición'}</button>
              </div>
            </form>
          )}

          {definicionesActivas.length === 0 ? (
            <div className="fixed-expenses-empty">
              <h3>No hay definiciones activas</h3>
              <p>Define gastos diarios, semanales, mensuales, por consumo u ocasionales.</p>
            </div>
          ) : (
            <div className="fixed-expenses-grid">
              {definicionesActivas.map((definicion) => (
                <article className="fixed-expense-card" key={definicion.id}>
                  <div className="fixed-expense-card-top">
                    <span className="fixed-expense-category">{definicion.categoria} · {definicion.tipoCosto}</span>
                    <strong>{formatEstimate(definicion)}</strong>
                  </div>
                  <h3>{definicion.concepto}</h3>
                  {definicion.notas && <p>{definicion.notas}</p>}
                  <div className="fixed-expense-card-actions">
                    <button type="button" className="fixed-expenses-text-button" onClick={() => editarDefinicion(definicion)}>Editar</button>
                    <button type="button" className="fixed-expenses-text-button is-muted" onClick={() => alternarDefinicion(definicion)}>Archivar</button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {definicionesArchivadas.length > 0 && (
            <details className="fixed-expenses-archived">
              <summary>Definiciones archivadas ({definicionesArchivadas.length})</summary>
              {definicionesArchivadas.map((definicion) => (
                <div className="fixed-expenses-archived-row" key={definicion.id}>
                  <span>{definicion.concepto} · {nombreFrecuencia(definicion.frecuencia)}</span>
                  <button type="button" className="fixed-expenses-text-button" onClick={() => alternarDefinicion(definicion)}>Reactivar</button>
                </div>
              ))}
            </details>
          )}
        </section>
      )}

      {pestana === 'registros' && (
        <section className="fixed-expenses-section">
          <div className="fixed-expenses-panel-heading">
            <div>
              <p className="fixed-expenses-eyebrow">IMPORTES DEVENGADOS Y PAGOS</p>
              <h2>Gastos reales de {periodo}</h2>
            </div>
            <button type="button" className="fixed-expenses-primary-button" onClick={() => setFormRegistroVisible((visible) => !visible)}>
              {formRegistroVisible ? 'Cerrar' : '+ Registrar gasto real'}
            </button>
          </div>
          <p className="financial-form-hint">
            Registra el costo cuando corresponde al trabajo, consumo o servicio. Después registra uno o varios pagos; así se distingue rentabilidad de dinero efectivamente pagado.
          </p>

          {formRegistroVisible && (
            <form className="fixed-expenses-form" onSubmit={guardarRegistro}>
              <div className="fixed-expenses-form-grid">
                <label>Definición relacionada (opcional)
                  <select value={formRegistro.definicionId} onChange={(evento) => seleccionarDefinicionRegistro(evento.target.value)}>
                    <option value="">Gasto ocasional sin definición</option>
                    {definicionesActivas.map((definicion) => <option key={definicion.id} value={definicion.id}>{definicion.concepto} · {nombreFrecuencia(definicion.frecuencia)}</option>)}
                  </select>
                </label>
                <label>Concepto real
                  <input required maxLength={80} value={formRegistro.concepto} placeholder="Ej. Sueldo semanal de cocina" disabled={Boolean(formRegistro.definicionId)} onChange={(evento) => setFormRegistro({ ...formRegistro, concepto: evento.target.value })} />
                </label>
                <label>Categoría
                  <select value={formRegistro.categoria} disabled={Boolean(formRegistro.definicionId)} onChange={(evento) => setFormRegistro({ ...formRegistro, categoria: evento.target.value })}>
                    {CATEGORIAS_GASTO.map((categoria) => <option key={categoria} value={categoria}>{categoria}</option>)}
                  </select>
                </label>
                <label>Frecuencia
                  <select value={formRegistro.frecuencia} disabled={Boolean(formRegistro.definicionId)} onChange={(evento) => setFormRegistro({ ...formRegistro, frecuencia: evento.target.value })}>
                    {FRECUENCIAS_GASTO.map((frecuencia) => <option key={frecuencia.id} value={frecuencia.id}>{frecuencia.label}</option>)}
                  </select>
                </label>
                <label>Fecha a la que corresponde el gasto
                  <input required type="date" value={formRegistro.fechaGasto} onChange={(evento) => setFormRegistro({ ...formRegistro, fechaGasto: evento.target.value })} />
                </label>
                <label>Monto real incurrido
                  <input required type="number" min="0.01" step="0.01" value={formRegistro.montoReal} placeholder="0.00" onChange={(evento) => setFormRegistro({ ...formRegistro, montoReal: evento.target.value })} />
                </label>
                <label className="fixed-expenses-notes-field">Detalle / período trabajado
                  <input maxLength={160} value={formRegistro.notas} placeholder="Ej. Semana del 14 al 20 de diciembre" onChange={(evento) => setFormRegistro({ ...formRegistro, notas: evento.target.value })} />
                </label>
              </div>
              <div className="fixed-expenses-form-actions">
                <button type="button" className="fixed-expenses-secondary-button" onClick={() => {
                  setFormRegistroVisible(false);
                  setFormRegistro(nuevoRegistro());
                }}>Cancelar</button>
                <button type="submit" className="fixed-expenses-primary-button">Guardar gasto real</button>
              </div>
            </form>
          )}

          {registrosDelPeriodo.length === 0 ? (
            <div className="fixed-expenses-empty">
              <h3>No hay gastos reales en {periodo}</h3>
              <p>Las definiciones por sí solas no se contabilizan como gastos.</p>
            </div>
          ) : (
            <div className="financial-expense-records">
              {registrosDelPeriodo.map((registro) => {
                const pagado = calcularPagadoRegistro(registro.id, gastos.pagos);
                const saldo = Math.max(0, Number((registro.montoReal - pagado).toFixed(2)));
                const pagos = gastos.pagos
                  .filter((pago) => pago.registroId === registro.id)
                  .sort((a, b) => b.fechaPago.localeCompare(a.fechaPago));
                const estaAnulado = registro.estado === 'anulado';
                return (
                  <article className={`financial-expense-record ${estaAnulado ? 'is-voided' : ''}`} key={registro.id}>
                    <div className="financial-expense-record-main">
                      <div>
                        <span className="fixed-expense-category">{registro.categoria} · {nombreFrecuencia(registro.frecuencia)}</span>
                        <h3>{registro.concepto}</h3>
                        <p>{registro.fechaGasto}{registro.notas ? ` · ${registro.notas}` : ''}</p>
                      </div>
                      <dl>
                        <div><dt>Incurrido</dt><dd>{formatearMonto(registro.montoReal)}</dd></div>
                        <div><dt>Pagado</dt><dd>{formatearMonto(pagado)}</dd></div>
                        <div><dt>Pendiente</dt><dd>{formatearMonto(saldo)}</dd></div>
                      </dl>
                    </div>
                    <div className="financial-expense-record-actions">
                      {!estaAnulado && saldo > 0 && (
                        <button type="button" className="fixed-expenses-primary-button" onClick={() => iniciarPago(registro, saldo)}>
                          Registrar pago
                        </button>
                      )}
                      {!estaAnulado && (
                        <button type="button" className="fixed-expenses-text-button is-danger" onClick={() => anularRegistro(registro)}>
                          Anular gasto
                        </button>
                      )}
                      {estaAnulado && <span className="financial-void-label">Anulado · {registro.motivoAnulacion}</span>}
                    </div>

                    {formPago.registroId === registro.id && !estaAnulado && saldo > 0 && (
                      <form className="fixed-expense-payment-form" onSubmit={guardarPago}>
                        <h4>Registrar pago de {registro.concepto}</h4>
                        <div className="fixed-expense-payment-fields">
                          <label>Monto pagado
                            <input required type="number" min="0.01" max={saldo} step="0.01" value={formPago.monto} onChange={(evento) => setFormPago({ ...formPago, monto: evento.target.value })} />
                          </label>
                          <label>Fecha real del pago
                            <input required type="date" value={formPago.fechaPago} onChange={(evento) => setFormPago({ ...formPago, fechaPago: evento.target.value })} />
                          </label>
                          <label>Método de pago
                            <select value={formPago.metodoPago} onChange={(evento) => setFormPago({ ...formPago, metodoPago: evento.target.value })}>
                              {METODOS_PAGO_GASTO.map((metodo) => <option key={metodo.id} value={metodo.id}>{metodo.label}</option>)}
                            </select>
                          </label>
                          <label>Referencia (opcional)
                            <input maxLength={160} value={formPago.notas} onChange={(evento) => setFormPago({ ...formPago, notas: evento.target.value })} />
                          </label>
                        </div>
                        <div className="fixed-expenses-form-actions">
                          <button type="button" className="fixed-expenses-secondary-button" onClick={() => setFormPago(nuevoPago())}>Cancelar</button>
                          <button type="submit" className="fixed-expenses-primary-button">Guardar pago</button>
                        </div>
                      </form>
                    )}

                    {pagos.length > 0 && (
                      <details className="financial-record-payments">
                        <summary>Ver pagos ({pagos.filter((pago) => pago.estado !== 'anulado').length} vigentes)</summary>
                        {pagos.map((pago) => (
                          <div className={`financial-record-payment ${pago.estado === 'anulado' ? 'is-voided' : ''}`} key={pago.id}>
                            <span>{pago.fechaPago} · {nombreMetodo(pago.metodoPago)} · {formatearMonto(pago.monto)}{pago.notas ? ` · ${pago.notas}` : ''}</span>
                            {pago.estado === 'anulado'
                              ? <small>Anulado · {pago.motivoAnulacion}</small>
                              : <button type="button" className="fixed-expenses-text-button is-danger" onClick={() => anularPago(pago)}>Anular pago</button>}
                          </div>
                        ))}
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {gastos.pagosLegados.length > 0 && (
            <aside className="financial-legacy-notice">
              <strong>Pagos del formato anterior conservados ({gastos.pagosLegados.length})</strong>
              <p>No se mezclan en la rentabilidad porque el formato anterior guardaba pagos, pero no el gasto total incurrido. Revisa y registra el gasto real correspondiente.</p>
              <ul>
                {gastos.pagosLegados.map((pago) => (
                  <li key={pago.id}>{pago.concepto || 'Gasto fijo'} · {pago.fechaPago || pago.fecha || 'sin fecha'} · {formatearMonto(pago.monto)}</li>
                ))}
              </ul>
            </aside>
          )}
        </section>
      )}
    </div>
  );
}
