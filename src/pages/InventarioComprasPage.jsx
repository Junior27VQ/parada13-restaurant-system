import { useMemo, useState } from 'react';
import { MENU_COMPLETO } from '../data/menuData';
import {
  ACOMPANAMIENTOS_DISPONIBLES,
  MARISCOS_DISPONIBLES,
  PRODUCTOS_REVENTA,
} from '../data/barData';
import { lotesInsumos as lotesIniciales, UNIDADES_BASE_INSUMO } from '../data/insumos';
import { createUniqueId, currentTimestamp } from '../utils/clock';
import {
  aplicarAjusteInventario,
  calcularCostoUnidadPaquete,
  calcularCostoReceta,
  calcularMargenReceta,
  calcularPrecioRecomendado,
  calcularValorInventario,
  INVENTORY_STORAGE_KEYS,
  leerInsumosInventario,
  leerRecetasInventario,
  obtenerInsumosCriticos,
} from '../utils/inventory';
import '../styles/InventarioComprasPage.css';

const leerLista = (key, fallback) => {
  const saved = localStorage.getItem(key);
  return saved === null ? fallback : JSON.parse(saved);
};

const guardarLista = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value));
};

const nuevoInsumo = () => ({
  id: '',
  nombre: '',
  codigoBarras: '',
  categoria: '',
  unidadBase: 'kg',
  stockActual: 0,
  stockMinimo: 0,
  costoUnitario: 0,
  proveedorId: '',
  tipoInsumo: 'materia-prima',
  unidadesPorEmpaque: 1,
  costoEmpaque: 0,
  activo: true,
});

const nuevaReceta = () => ({
  id: '',
  menuProductKey: '',
  producto: '',
  categoria: '',
  tipoProducto: 'preparacion',
  precioVenta: '',
  ingredientes: [{ insumoId: '', cantidad: '' }],
  envases: [],
  precioEnvase: 0,
  margenObjetivo: 60,
});

const productosMenu = Object.entries(MENU_COMPLETO).flatMap(([categoria, productos]) => (
  productos.map((producto) => ({
    key: `${categoria}:${producto.id}`,
    id: producto.id,
    nombre: producto.name,
    categoria,
    precio: Number(producto.price) || 0,
    tipoProducto: 'preparacion',
  }))
)).concat(PRODUCTOS_REVENTA.map((producto) => ({
  key: `${producto.categoriaMenu}:${producto.id}`,
  id: producto.id,
  nombre: producto.name,
  categoria: producto.categoriaReventa,
  precio: Number(producto.price) || 0,
  tipoProducto: 'reventa',
})));

const formatearMonto = (valor) => `$${(Number(valor) || 0).toFixed(2)}`;
const unidad = (id) => UNIDADES_BASE_INSUMO.find(
  (registro) => registro.id.toLowerCase() === String(id || '').toLowerCase(),
)?.id || id;
const stockCritico = (insumo) => (Number(insumo.stockActual) || 0) <= (Number(insumo.stockMinimo) || 0);

export default function InventarioComprasPage() {
  const [insumos, setInsumos] = useState(
    leerInsumosInventario,
  );
  const [lotes, setLotes] = useState(
    () => leerLista(INVENTORY_STORAGE_KEYS.lots, lotesIniciales),
  );
  const [recetas, setRecetas] = useState(
    leerRecetasInventario,
  );
  const [movimientos, setMovimientos] = useState(
    () => leerLista(INVENTORY_STORAGE_KEYS.movements, []),
  );
  const [pestana, setPestana] = useState('insumos');
  const [busqueda, setBusqueda] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState('todas');
  const [soloCriticos, setSoloCriticos] = useState(false);
  const [modal, setModal] = useState('');
  const [insumoActivo, setInsumoActivo] = useState(null);
  const [formInsumo, setFormInsumo] = useState(nuevoInsumo);
  const [formReceta, setFormReceta] = useState(nuevaReceta);
  const [recetaActiva, setRecetaActiva] = useState(null);
  const [ajuste, setAjuste] = useState({ cantidad: '', motivo: 'compra', proveedorId: '', costoEmpaque: '', unidadesPorEmpaque: '', costoUnitario: '', fechaVencimiento: '' });
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  const opcionesProducto = useMemo(() => {
    const registrados = new Map(productosMenu.map((producto) => [producto.key, producto]));
    recetas.forEach((receta) => {
      if (!registrados.has(receta.menuProductKey)) {
        registrados.set(receta.menuProductKey, {
          key: receta.menuProductKey,
          id: receta.menuProductId,
          nombre: receta.producto,
          categoria: receta.categoria,
          precio: Number(receta.precioVenta) || 0,
          tipoProducto: receta.tipoProducto || 'preparacion',
        });
      }
    });
    return [...registrados.values()];
  }, [recetas]);

  const categorias = useMemo(
    () => [...new Set(insumos.map((item) => item.categoria).filter(Boolean))].sort(),
    [insumos],
  );
  const criticos = obtenerInsumosCriticos(insumos);
  const insumosVisibles = insumos.filter((insumo) => {
    const texto = `${insumo.nombre} ${insumo.id} ${insumo.codigoBarras || ''}`.toLocaleLowerCase('es');
    return texto.includes(busqueda.trim().toLocaleLowerCase('es'))
      && (categoriaFiltro === 'todas' || insumo.categoria === categoriaFiltro)
      && (!soloCriticos || stockCritico(insumo));
  });
  const insumosPorId = new Map(insumos.map((item) => [item.id, item]));

  const actualizarInsumos = (siguiente) => {
    setInsumos(siguiente);
    guardarLista(INVENTORY_STORAGE_KEYS.items, siguiente);
  };

  const actualizarRecetas = (siguiente) => {
    setRecetas(siguiente);
    guardarLista(INVENTORY_STORAGE_KEYS.recipes, siguiente);
  };

  const cerrarModal = () => {
    setModal('');
    setError('');
  };

  const abrirNuevoInsumo = () => {
    setInsumoActivo(null);
    setFormInsumo(nuevoInsumo());
    setError('');
    setModal('insumo');
  };

  const abrirEdicionInsumo = (insumo) => {
    setInsumoActivo(insumo);
    setFormInsumo({ ...nuevoInsumo(), ...insumo });
    setError('');
    setModal('insumo');
  };

  const guardarInsumo = (evento) => {
    evento.preventDefault();
    const nombre = formInsumo.nombre.trim();
    const categoria = formInsumo.categoria.trim();
    const stockMinimo = Number(formInsumo.stockMinimo);
    const unidadesPorEmpaque = Number(formInsumo.unidadesPorEmpaque);
    const costoEmpaque = Number(formInsumo.costoEmpaque);
    const costoUnitario = formInsumo.tipoInsumo === 'reventa'
      ? calcularCostoUnidadPaquete(costoEmpaque, unidadesPorEmpaque)
      : Number(formInsumo.costoUnitario);
    if (!nombre || !categoria || !formInsumo.unidadBase) {
      setError('Completa el nombre, la categoría y la unidad base.');
      return;
    }
    if (!Number.isFinite(stockMinimo) || stockMinimo < 0 || !Number.isFinite(costoUnitario) || costoUnitario < 0) {
      setError('El stock mínimo y el costo deben ser valores válidos, iguales o mayores a cero.');
      return;
    }
    if (formInsumo.tipoInsumo === 'reventa' && (!Number.isFinite(unidadesPorEmpaque) || unidadesPorEmpaque < 1 || !Number.isFinite(costoEmpaque) || costoEmpaque < 0)) {
      setError('Define unidades por empaque y su costo total para calcular el costo unitario de reventa.');
      return;
    }
    if (insumos.some((item) => item.id !== insumoActivo?.id && item.nombre.toLowerCase() === nombre.toLowerCase())) {
      setError('Ya existe un insumo con ese nombre.');
      return;
    }

    const guardado = {
      ...formInsumo,
      id: insumoActivo?.id || `INS-${createUniqueId()}`,
      nombre,
      categoria,
      stockActual: Number(insumoActivo?.stockActual ?? formInsumo.stockActual) || 0,
      stockMinimo,
      costoUnitario,
      tipoInsumo: formInsumo.tipoInsumo || 'materia-prima',
      unidadesPorEmpaque: formInsumo.tipoInsumo === 'reventa' ? unidadesPorEmpaque : 1,
      costoEmpaque: formInsumo.tipoInsumo === 'reventa' ? costoEmpaque : costoUnitario,
      valorTotal: (Number(insumoActivo?.stockActual ?? formInsumo.stockActual) || 0) * costoUnitario,
      proveedorId: formInsumo.proveedorId.trim(),
      codigoBarras: formInsumo.codigoBarras.trim(),
      creadoEn: insumoActivo?.creadoEn || currentTimestamp(),
      actualizadoEn: currentTimestamp(),
      activo: formInsumo.activo !== false,
    };
    const siguiente = insumoActivo
      ? insumos.map((item) => item.id === insumoActivo.id ? guardado : item)
      : [...insumos, guardado];
    actualizarInsumos(siguiente);
    setMensaje(insumoActivo ? 'Insumo actualizado.' : 'Insumo creado.');
    cerrarModal();
  };

  const eliminarInsumo = (insumo) => {
    if (recetas.some((receta) => (
      [...(receta.ingredientes || []), ...(receta.envases || [])]
        .some((item) => item.insumoId === insumo.id)
    ))) {
      setMensaje('No se puede eliminar: el insumo forma parte de una receta. Edita primero esa receta.');
      return;
    }
    if (!window.confirm(`¿Eliminar "${insumo.nombre}" del catálogo de insumos?`)) return;
    actualizarInsumos(insumos.filter((item) => item.id !== insumo.id));
    setMensaje('Insumo eliminado.');
  };

  const abrirAjusteStock = (insumo) => {
    setInsumoActivo(insumo);
    setAjuste({
      cantidad: '',
      motivo: 'compra',
      proveedorId: insumo.proveedorId || '',
      costoEmpaque: String(insumo.costoEmpaque ?? insumo.costoUnitario ?? ''),
      unidadesPorEmpaque: String(insumo.unidadesPorEmpaque || 1),
      costoUnitario: String(insumo.costoUnitario || ''),
      fechaVencimiento: '',
    });
    setError('');
    setModal('ajuste');
  };

  const guardarAjusteStock = (evento) => {
    evento.preventDefault();
    try {
      const actual = insumos.find((item) => item.id === insumoActivo.id);
      const cantidadIngresada = Number(ajuste.cantidad);
      const esCompraReventa = ajuste.motivo === 'compra' && actual.tipoInsumo === 'reventa';
      const unidadesPorEmpaque = esCompraReventa
        ? Number(ajuste.unidadesPorEmpaque)
        : 1;
      const cantidad = esCompraReventa
        ? cantidadIngresada * unidadesPorEmpaque
        : cantidadIngresada;
      const costoEmpaque = Number(ajuste.costoEmpaque);
      const costoIngresado = esCompraReventa
        ? calcularCostoUnidadPaquete(costoEmpaque, unidadesPorEmpaque)
        : Number(ajuste.costoUnitario);
      if (ajuste.motivo === 'compra' && cantidadIngresada <= 0) {
        throw new Error('Una compra debe ingresar una cantidad mayor a cero; para restar stock usa un ajuste de merma o conteo.');
      }
      if (esCompraReventa && (
        !Number.isInteger(unidadesPorEmpaque)
        || unidadesPorEmpaque < 1
        || costoIngresado === null
      )) {
        throw new Error('Verifica las unidades por empaque y su costo total.');
      }
      if (ajuste.motivo === 'compra' && (!Number.isFinite(costoIngresado) || costoIngresado < 0)) {
        throw new Error('Ingresa un costo válido para el producto comprado.');
      }
      if (ajuste.motivo === 'compra' && cantidad > 0 && !ajuste.proveedorId.trim()) {
        throw new Error('Indica el proveedor para registrar el ingreso de compra.');
      }
      const actualizado = aplicarAjusteInventario(actual, cantidad, ajuste.motivo);
      if (ajuste.motivo === 'compra' && cantidad > 0 && Number.isFinite(costoIngresado) && costoIngresado >= 0) {
        const stockAnterior = Number(actual.stockActual) || 0;
        actualizado.costoUnitario = stockAnterior + cantidad > 0
          ? Number((((stockAnterior * (Number(actual.costoUnitario) || 0)) + cantidad * costoIngresado) / (stockAnterior + cantidad)).toFixed(4))
          : costoIngresado;
        if (esCompraReventa) {
          actualizado.unidadesPorEmpaque = unidadesPorEmpaque;
          actualizado.costoEmpaque = costoEmpaque;
        }
      }
      actualizado.valorTotal = actualizado.stockActual * actualizado.costoUnitario;
      actualizarInsumos(insumos.map((item) => item.id === actual.id ? actualizado : item));

      const momento = currentTimestamp();
      const movimiento = {
        id: `MOV-${createUniqueId()}`,
        insumoId: actual.id,
        insumo: actual.nombre,
        tipo: ajuste.motivo,
        cantidad,
        cantidadEmpaques: esCompraReventa ? cantidadIngresada : 0,
        cantidadBase: cantidad,
        unidad: actual.unidadBase,
        stockAnterior: Number(actual.stockActual) || 0,
        stockNuevo: actualizado.stockActual,
        costoUnitario: actualizado.costoUnitario,
        costoTotalCompra: ajuste.motivo === 'compra'
          ? Number((cantidadIngresada * (esCompraReventa ? costoEmpaque : costoIngresado)).toFixed(2))
          : null,
        costoEmpaque: esCompraReventa ? costoEmpaque : null,
        proveedorId: ajuste.proveedorId.trim(),
        registradoEn: momento,
      };
      const nuevosMovimientos = [movimiento, ...movimientos];
      setMovimientos(nuevosMovimientos);
      guardarLista(INVENTORY_STORAGE_KEYS.movements, nuevosMovimientos);

      if (ajuste.motivo === 'compra' && cantidad > 0) {
        const lote = {
          id: `LOTE-${createUniqueId()}`,
          insumoId: actual.id,
          compraId: movimiento.id,
          proveedorId: ajuste.proveedorId.trim(),
          cantidadInicial: cantidad,
          cantidadDisponible: cantidad,
          costoPorUnidad: costoIngresado,
          cantidadEmpaques: esCompraReventa ? cantidadIngresada : null,
          costoEmpaque: esCompraReventa ? costoEmpaque : null,
          fechaIngreso: momento,
          fechaVencimiento: ajuste.fechaVencimiento
            ? new Date(`${ajuste.fechaVencimiento}T12:00:00`).getTime()
            : null,
        };
        const nuevosLotes = [lote, ...lotes];
        setLotes(nuevosLotes);
        guardarLista(INVENTORY_STORAGE_KEYS.lots, nuevosLotes);
      }
      setMensaje('Movimiento de stock registrado.');
      cerrarModal();
    } catch (caught) {
      setError(caught.message);
    }
  };

  const abrirEditorReceta = (receta = null) => {
    setRecetaActiva(receta);
    setFormReceta(receta
      ? {
        ...receta,
        precioVenta: String(receta.precioVenta ?? ''),
        tipoProducto: receta.tipoProducto || 'preparacion',
        precioEnvase: String(receta.precioEnvase ?? 0),
        margenObjetivo: String(receta.margenObjetivo ?? 60),
        ingredientes: receta.ingredientes.map((item) => ({ ...item, cantidad: String(item.cantidad) })),
        envases: (receta.envases || []).map((item) => ({ ...item, cantidad: String(item.cantidad) })),
      }
      : nuevaReceta());
    setError('');
    setModal('receta');
  };

  const seleccionarProductoMenu = (key) => {
    if (key === 'nuevo:daily') {
      setFormReceta((actual) => ({
        ...actual,
        menuProductKey: key,
        producto: '',
        descripcion: '',
        categoria: 'Desayunos y almuerzos',
        tipoProducto: 'preparacion',
        precioVenta: '',
      }));
      return;
    }
    const producto = opcionesProducto.find((item) => item.key === key);
    setFormReceta((actual) => ({
      ...actual,
      menuProductKey: key,
      producto: producto?.nombre || '',
      categoria: producto?.categoria || '',
      tipoProducto: producto?.tipoProducto || 'preparacion',
      precioVenta: producto?.precio ? String(producto.precio) : actual.precioVenta,
    }));
  };

  const actualizarIngredienteReceta = (index, campo, valor) => {
    setFormReceta((actual) => ({
      ...actual,
      ingredientes: actual.ingredientes.map((item, itemIndex) => (
        itemIndex === index ? { ...item, [campo]: valor } : item
      )),
    }));
  };

  const guardarReceta = (evento) => {
    evento.preventDefault();
    const producto = opcionesProducto.find((item) => item.key === formReceta.menuProductKey);
    const precioVenta = Number(formReceta.precioVenta);
    const ingredientes = formReceta.ingredientes.map((item) => ({
      ...item,
      insumoId: item.insumoId,
      cantidad: Number(item.cantidad),
    }));
    if (!producto && !formReceta.menuProductKey.startsWith('nuevo:')) {
      setError('Selecciona el producto al que pertenece este escandallo.');
      return;
    }
    if (!Number.isFinite(precioVenta) || precioVenta < 0) {
      setError('Ingresa un precio de venta válido.');
      return;
    }
    if (ingredientes.some((item) => (
      !insumosPorId.has(item.insumoId) || !Number.isFinite(item.cantidad) || item.cantidad <= 0
      || (item.opcionTipo && !item.opcionId)
    ))) {
      setError('Cada ingrediente debe tener insumo, cantidad y una opción asignada si es condicional.');
      return;
    }
    if (ingredientes.length === 0) {
      setError('Agrega por lo menos un insumo para calcular el costo y descontar existencias.');
      return;
    }
    if (formReceta.menuProductKey === 'nuevo:daily' && !formReceta.producto.trim()) {
      setError('Escribe el nombre del producto nuevo.');
      return;
    }
    if (producto?.tipoProducto === 'reventa' && ingredientes.length !== 1) {
      setError('Un producto de reventa debe descontar exactamente un insumo de inventario por unidad vendida.');
      return;
    }
    if (
      producto?.tipoProducto === 'reventa'
      && insumosPorId.get(ingredientes[0]?.insumoId)?.tipoInsumo !== 'reventa'
    ) {
      setError('Vincula la reventa a un insumo de inventario tipo reventa.');
      return;
    }
    const envasesIngresados = formReceta.envases || [];
    if (envasesIngresados.some((item) => (
      (item.insumoId || item.cantidad)
      && (!insumosPorId.has(item.insumoId) || !Number.isFinite(Number(item.cantidad)) || Number(item.cantidad) <= 0)
    ))) {
      setError('Completa el insumo y la cantidad de cada envase o quita la fila incompleta.');
      return;
    }
    if (!Number.isFinite(Number(formReceta.precioEnvase)) || Number(formReceta.precioEnvase) < 0) {
      setError('El precio del envase debe ser igual o mayor a cero.');
      return;
    }
    if (recetas.some((item) => (
      item.id !== recetaActiva?.id && item.menuProductKey === formReceta.menuProductKey
    ))) {
      setError('Ese plato ya tiene una receta. Edítala desde su tarjeta.');
      return;
    }
    const menuProductId = producto?.id || `PROD-${createUniqueId()}`;
    const menuProductKey = producto?.key || `Desayunos y almuerzos:${menuProductId}`;
    const guardada = {
      id: recetaActiva?.id || `REC-${createUniqueId()}`,
      menuProductKey,
      menuProductId,
      producto: producto?.nombre || formReceta.producto.trim(),
      descripcion: formReceta.descripcion?.trim() || '',
      categoria: producto?.categoria || 'Desayunos y almuerzos',
      tipoProducto: producto?.tipoProducto || formReceta.tipoProducto || 'preparacion',
      precioVenta,
      ingredientes,
      envases: (formReceta.envases || []).filter((item) => item.insumoId && Number(item.cantidad) > 0)
        .map((item) => ({ insumoId: item.insumoId, cantidad: Number(item.cantidad) })),
      precioEnvase: Number(formReceta.precioEnvase) || 0,
      margenObjetivo: Number(formReceta.margenObjetivo) || 0,
      esDatoPrueba: false,
      actualizadoEn: currentTimestamp(),
      creadaEn: recetaActiva?.creadaEn || currentTimestamp(),
    };
    actualizarRecetas(recetaActiva
      ? recetas.map((item) => item.id === recetaActiva.id ? guardada : item)
      : [guardada, ...recetas]);
    setMensaje(recetaActiva ? 'Receta actualizada.' : 'Receta creada.');
    cerrarModal();
  };

  const verReceta = (receta) => {
    setRecetaActiva(receta);
    setModal('ver-receta');
  };

  const eliminarReceta = (receta) => {
    if (!window.confirm(`¿Eliminar la receta de "${receta.producto}"?`)) return;
    actualizarRecetas(recetas.filter((item) => item.id !== receta.id));
    setMensaje('Receta eliminada.');
  };

  return (
    <div className="inventory-page">
      <header className="inventory-page-heading">
        <div>
          <p className="inventory-eyebrow">GESTIÓN INTERNA</p>
          <h1>Inventario, insumos y escandallos</h1>
          <p>Controla existencias, costos por ingrediente y recetas de los platos del menú.</p>
        </div>
      </header>

      {mensaje && <p className="inventory-message" role="status">{mensaje}<button onClick={() => setMensaje('')} aria-label="Cerrar aviso">×</button></p>}

      <section className="inventory-summary" aria-label="Resumen de inventario">
        <article>
          <span>Valoración del inventario</span>
          <strong>{formatearMonto(calcularValorInventario(insumos))}</strong>
          <small>{insumos.filter((item) => item.activo !== false).length} insumos activos</small>
        </article>
        <article className={criticos.length ? 'inventory-summary-critical' : ''}>
          <span>Insumos en stock crítico</span>
          <strong>{criticos.length}</strong>
          <small>{criticos.length ? 'Requieren reposición o revisión' : 'No hay insumos bajo el mínimo'}</small>
        </article>
        <article className="inventory-summary-recipes">
          <span>Platos con escandallo / receta</span>
          <strong>{recetas.length} / {opcionesProducto.length}</strong>
          <small>La receta calcula costo estimado y margen bruto</small>
        </article>
      </section>

      <nav className="inventory-tabs" aria-label="Secciones de inventario">
        <div className="inventory-tab-buttons">
          <button type="button" className={pestana === 'insumos' ? 'active' : ''} onClick={() => setPestana('insumos')}>
            ◈ Insumos y materia prima <span>{insumos.length}</span>
          </button>
          <button type="button" className={pestana === 'recetas' ? 'active' : ''} onClick={() => setPestana('recetas')}>
            ▱ Escandallos y recetas <span>{recetas.length}</span>
          </button>
          <button type="button" className={pestana === 'movimientos' ? 'active' : ''} onClick={() => setPestana('movimientos')}>
            ◷ Movimientos <span>{movimientos.length}</span>
          </button>
        </div>
        <div className="inventory-toolbar-actions">
          {pestana === 'insumos' && (
            <button type="button" className="inventory-primary-button" onClick={abrirNuevoInsumo}>＋ Nuevo insumo</button>
          )}
          {pestana === 'recetas' && (
            <button type="button" className="inventory-primary-button" onClick={() => abrirEditorReceta()}>＋ Nueva receta</button>
          )}
        </div>
      </nav>

      {pestana === 'insumos' && (
        <section className="inventory-panel">
          <div className="inventory-filters">
            <label className="inventory-search">
              <span aria-hidden="true">⌕</span>
              <input value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Buscar por nombre, código o código de barras..." />
            </label>
            <select aria-label="Filtrar por categoría" value={categoriaFiltro} onChange={(event) => setCategoriaFiltro(event.target.value)}>
              <option value="todas">Todas las categorías</option>
              {categorias.map((categoria) => <option key={categoria} value={categoria}>{categoria}</option>)}
            </select>
            <button type="button" className={`inventory-filter-button ${soloCriticos ? 'active' : ''}`} onClick={() => setSoloCriticos((actual) => !actual)}>
              Solo críticos ({criticos.length})
            </button>
          </div>
          <div className="inventory-table-wrap">
            <table className="inventory-table">
              <thead>
                <tr><th>Código</th><th>Insumo</th><th>Tipo</th><th>Categoría</th><th>Stock actual</th><th>Stock mínimo</th><th>Costo unitario</th><th>Valor total</th><th>Proveedor</th><th>Acciones</th></tr>
              </thead>
              <tbody>
                {insumosVisibles.map((insumo) => (
                  <tr key={insumo.id} className={stockCritico(insumo) ? 'inventory-row-critical' : ''}>
                    <td><span className="inventory-code">{insumo.id}</span>{insumo.codigoBarras && <small>{insumo.codigoBarras}</small>}</td>
                    <td><strong>{insumo.nombre}</strong></td>
                    <td>{insumo.tipoInsumo === 'reventa' ? 'Reventa' : 'Preparación'}</td>
                    <td><span className="inventory-category">{insumo.categoria}</span></td>
                    <td><span className={`inventory-stock ${stockCritico(insumo) ? 'critical' : ''}`}>{Number(insumo.stockActual) || 0} {unidad(insumo.unidadBase)}</span></td>
                    <td>{Number(insumo.stockMinimo) || 0} {unidad(insumo.unidadBase)}</td>
                    <td>{formatearMonto(insumo.costoUnitario)} / {unidad(insumo.unidadBase)}</td>
                    <td><strong>{formatearMonto((Number(insumo.stockActual) || 0) * (Number(insumo.costoUnitario) || 0))}</strong></td>
                    <td>{insumo.proveedorId || '—'}</td>
                    <td>
                      <div className="inventory-row-actions">
                        <button type="button" onClick={() => abrirAjusteStock(insumo)}>Ajustar</button>
                        <button type="button" aria-label={`Editar ${insumo.nombre}`} onClick={() => abrirEdicionInsumo(insumo)}>Editar</button>
                        <button type="button" className="danger" aria-label={`Eliminar ${insumo.nombre}`} onClick={() => eliminarInsumo(insumo)}>Eliminar</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!insumosVisibles.length && <tr><td colSpan="10" className="inventory-empty">No se encontraron insumos con esos filtros.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {pestana === 'recetas' && (
        <section className="inventory-panel">
          <div className="inventory-panel-heading">
            <div><h2>Escandallos y coste de platos del menú</h2><p>El costo usa precios actuales e incluye los ingredientes opcionales configurados; el descuento real depende de lo que se marque en la comanda.</p></div>
            <span>{recetas.length} recetas guardadas</span>
          </div>
          {recetas.length === 0 ? (
            <div className="inventory-empty-state">
              <strong>Aún no hay recetas configuradas</strong>
              <span>Agrega una receta para empezar a calcular el costo de sus ingredientes.</span>
              <button type="button" className="inventory-primary-button" onClick={() => abrirEditorReceta()}>＋ Nueva receta</button>
            </div>
          ) : (
            <div className="inventory-recipe-grid">
              {recetas.map((receta) => {
                const costo = calcularCostoReceta(receta, insumos);
                const margen = calcularMargenReceta(receta, insumos);
                return (
                  <article className="inventory-recipe-card" key={receta.id}>
                    <div className="inventory-recipe-header">
                      <div><h3>{receta.producto}</h3><span>{receta.categoria} · {receta.tipoProducto === 'reventa' ? 'Reventa' : 'Preparación'}{receta.esDatoPrueba ? ' · Dato de prueba' : ''}</span></div>
                      <div className="inventory-recipe-price"><strong>PVP: {formatearMonto(receta.precioVenta)}</strong><small>Costo local: {formatearMonto(costo)} · Margen: {margen === null ? '—' : `${margen}%`}</small>{receta.envases?.length > 0 && <small>Envase para llevar: costo {formatearMonto(calcularCostoReceta(receta, insumos, 'para-llevar') - costo)} · cobro {formatearMonto(receta.precioEnvase)}</small>}</div>
                    </div>
                    <div className="inventory-recipe-ingredients">
                      <strong>Insumos que descuenta por unidad:</strong>
                      {receta.ingredientes.map((item) => (
                        <span key={item.insumoId}>
                          {insumosPorId.get(item.insumoId)?.nombre || 'Insumo eliminado'} · {item.cantidad} {unidad(insumosPorId.get(item.insumoId)?.unidadBase)}{item.opcionTipo ? ` (si incluye ${item.opcionId})` : ''}
                        </span>
                      ))}
                      {receta.envases?.map((item) => (
                        <span key={`envase-${item.insumoId}`}>
                          Envase para llevar: {insumosPorId.get(item.insumoId)?.nombre || 'Insumo eliminado'} · {item.cantidad} {unidad(insumosPorId.get(item.insumoId)?.unidadBase)}
                        </span>
                      ))}
                    </div>
                    <div className="inventory-card-actions">
                      <button type="button" onClick={() => verReceta(receta)}>Ver</button>
                      <button type="button" onClick={() => abrirEditorReceta(receta)}>Editar</button>
                      <button type="button" className="danger" onClick={() => eliminarReceta(receta)}>Eliminar</button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {pestana === 'movimientos' && (
        <section className="inventory-panel">
          <div className="inventory-panel-heading"><div><h2>Historial de movimientos de stock</h2><p>Compras ingresadas y ajustes quedan guardados en este navegador.</p></div></div>
          {!movimientos.length ? (
            <div className="inventory-empty-state"><strong>No hay movimientos registrados</strong><span>Usa “Ajustar” en un insumo para ingresar una compra o registrar una corrección.</span></div>
          ) : (
            <div className="inventory-table-wrap">
              <table className="inventory-table">
                <thead><tr><th>Fecha</th><th>Insumo</th><th>Motivo</th><th>Cantidad</th><th>Stock anterior</th><th>Stock nuevo</th><th>Proveedor</th><th>Costo unitario</th></tr></thead>
                <tbody>{movimientos.map((movimiento) => (
                  <tr key={movimiento.id}>
                    <td>{new Date(movimiento.registradoEn).toLocaleString('es-EC')}</td>
                    <td>{movimiento.insumo}</td>
                    <td>{movimiento.tipo}</td>
                    <td>{movimiento.cantidad > 0 ? '+' : ''}{movimiento.cantidad} {unidad(movimiento.unidad)}</td>
                    <td>{movimiento.stockAnterior} {unidad(movimiento.unidad)}</td>
                    <td>{movimiento.stockNuevo} {unidad(movimiento.unidad)}</td>
                    <td>{movimiento.proveedorId || '—'}</td>
                    <td>{formatearMonto(movimiento.costoUnitario)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <p className="inventory-disclaimer">Prototipo: los cambios se guardan en localStorage de este navegador. Aún no se sincronizan entre usuarios ni dispositivos y no registran compras contables.</p>

      {modal && (
        <div className="inventory-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) cerrarModal(); }}>
          {modal === 'insumo' && (
            <form className="inventory-modal" onSubmit={guardarInsumo}>
              <button type="button" className="inventory-modal-close" onClick={cerrarModal} aria-label="Cerrar">×</button>
              <p className="inventory-eyebrow">{insumoActivo ? 'ACTUALIZAR CATÁLOGO' : 'NUEVO REGISTRO'}</p>
              <h2>{insumoActivo ? 'Editar insumo' : 'Nuevo insumo'}</h2>
              <div className="inventory-form-grid">
                <label>Nombre<input autoFocus value={formInsumo.nombre} onChange={(event) => setFormInsumo({ ...formInsumo, nombre: event.target.value })} required /></label>
                <label>Categoría<input value={formInsumo.categoria} onChange={(event) => setFormInsumo({ ...formInsumo, categoria: event.target.value })} required placeholder="Mariscos, granos..." /></label>
                <label>Tipo de insumo<select value={formInsumo.tipoInsumo || 'materia-prima'} onChange={(event) => setFormInsumo({ ...formInsumo, tipoInsumo: event.target.value })}><option value="materia-prima">Materia prima / preparación</option><option value="reventa">Producto de reventa</option></select></label>
                <label>Código de barras<input value={formInsumo.codigoBarras} onChange={(event) => setFormInsumo({ ...formInsumo, codigoBarras: event.target.value })} /></label>
                <label>Unidad base<select value={formInsumo.unidadBase} onChange={(event) => setFormInsumo({ ...formInsumo, unidadBase: event.target.value })}>{UNIDADES_BASE_INSUMO.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
                <label>Stock mínimo<input type="number" min="0" step="0.001" value={formInsumo.stockMinimo} onChange={(event) => setFormInsumo({ ...formInsumo, stockMinimo: event.target.value })} required /></label>
                {formInsumo.tipoInsumo === 'reventa' ? (
                  <>
                    <label>Unidades por empaque<input type="number" min="1" step="1" value={formInsumo.unidadesPorEmpaque} onChange={(event) => setFormInsumo({ ...formInsumo, unidadesPorEmpaque: event.target.value })} required /></label>
                    <label>Costo total del empaque<input type="number" min="0" step="0.0001" value={formInsumo.costoEmpaque} onChange={(event) => setFormInsumo({ ...formInsumo, costoEmpaque: event.target.value })} required /></label>
                    <label>Costo por unidad vendible<input type="number" value={calcularCostoUnidadPaquete(formInsumo.costoEmpaque, formInsumo.unidadesPorEmpaque) ?? ''} readOnly /></label>
                  </>
                ) : (
                  <label>Costo unitario<input type="number" min="0" step="0.0001" value={formInsumo.costoUnitario} onChange={(event) => setFormInsumo({ ...formInsumo, costoUnitario: event.target.value })} required /></label>
                )}
                <label>Proveedor habitual<input value={formInsumo.proveedorId} onChange={(event) => setFormInsumo({ ...formInsumo, proveedorId: event.target.value })} placeholder="Nombre o código" /></label>
                <label className="inventory-checkbox-label"><input type="checkbox" checked={formInsumo.activo !== false} onChange={(event) => setFormInsumo({ ...formInsumo, activo: event.target.checked })} /> Insumo activo</label>
              </div>
              {error && <p className="inventory-form-error" role="alert">{error}</p>}
              <div className="inventory-modal-actions"><button type="button" onClick={cerrarModal}>Cancelar</button><button type="submit" className="inventory-primary-button">Guardar insumo</button></div>
            </form>
          )}

          {modal === 'ajuste' && insumoActivo && (
            <form className="inventory-modal inventory-adjust-modal" onSubmit={guardarAjusteStock}>
              <button type="button" className="inventory-modal-close" onClick={cerrarModal} aria-label="Cerrar">×</button>
              <p className="inventory-eyebrow">CONTROL DE EXISTENCIAS</p>
              <h2>Ajustar stock: {insumoActivo.nombre}</h2>
              <div className="inventory-stock-summary"><span>Stock actual <strong>{Number(insumoActivo.stockActual) || 0} {unidad(insumoActivo.unidadBase)}</strong></span><span>Stock mínimo <strong>{Number(insumoActivo.stockMinimo) || 0} {unidad(insumoActivo.unidadBase)}</strong></span></div>
              <label>{ajuste.motivo === 'compra' && insumoActivo.tipoInsumo === 'reventa' ? 'Empaques a ingresar' : `Cantidad a sumar (+) o restar (-) en ${unidad(insumoActivo.unidadBase)}`}<input autoFocus type="number" step={ajuste.motivo === 'compra' && insumoActivo.tipoInsumo === 'reventa' ? '1' : '0.001'} value={ajuste.cantidad} onChange={(event) => setAjuste({ ...ajuste, cantidad: event.target.value })} placeholder={ajuste.motivo === 'compra' && insumoActivo.tipoInsumo === 'reventa' ? 'Número de paquetes' : '+10 o -2'} required /></label>
              <p className="inventory-resulting-stock">Resultado: {(Number(insumoActivo.stockActual) || 0) + (ajuste.motivo === 'compra' && insumoActivo.tipoInsumo === 'reventa' ? (Number(ajuste.cantidad) || 0) * (Number(ajuste.unidadesPorEmpaque) || 0) : (Number(ajuste.cantidad) || 0))} {unidad(insumoActivo.unidadBase)}</p>
              <label>Motivo del ajuste<select value={ajuste.motivo} onChange={(event) => setAjuste({ ...ajuste, motivo: event.target.value })}><option value="compra">Ingreso por compra</option><option value="produccion">Consumo de producción</option><option value="merma">Merma o pérdida por caducidad</option><option value="conteo">Corrección por conteo físico</option><option value="otro">Otro ajuste</option></select></label>
              {ajuste.motivo === 'compra' && Number(ajuste.cantidad) > 0 && (
                <div className="inventory-form-grid">
                  <label>Proveedor<input value={ajuste.proveedorId} onChange={(event) => setAjuste({ ...ajuste, proveedorId: event.target.value })} required /></label>
                  {insumoActivo.tipoInsumo === 'reventa' ? (
                    <>
                      <label>Unidades por empaque<input type="number" min="1" step="1" value={ajuste.unidadesPorEmpaque} onChange={(event) => setAjuste({ ...ajuste, unidadesPorEmpaque: event.target.value })} required /></label>
                      <label>Costo total del empaque<input type="number" min="0" step="0.0001" value={ajuste.costoEmpaque} onChange={(event) => setAjuste({ ...ajuste, costoEmpaque: event.target.value })} required /></label>
                      <label>Costo por unidad<input type="number" value={calcularCostoUnidadPaquete(ajuste.costoEmpaque, ajuste.unidadesPorEmpaque) ?? ''} readOnly /></label>
                    </>
                  ) : (
                    <label>Costo por {unidad(insumoActivo.unidadBase)}<input type="number" min="0" step="0.0001" value={ajuste.costoUnitario} onChange={(event) => setAjuste({ ...ajuste, costoUnitario: event.target.value })} required /></label>
                  )}
                  <label>Vencimiento (opcional)<input type="date" value={ajuste.fechaVencimiento} onChange={(event) => setAjuste({ ...ajuste, fechaVencimiento: event.target.value })} /></label>
                </div>
              )}
              {error && <p className="inventory-form-error" role="alert">{error}</p>}
              <div className="inventory-modal-actions"><button type="button" onClick={cerrarModal}>Cancelar</button><button type="submit" className="inventory-primary-button">Guardar ajuste</button></div>
            </form>
          )}

          {modal === 'receta' && (
            <form className="inventory-modal inventory-recipe-modal" onSubmit={guardarReceta}>
              <button type="button" className="inventory-modal-close" onClick={cerrarModal} aria-label="Cerrar">×</button>
              <p className="inventory-eyebrow">ESCANDALLO DEL MENÚ</p>
              <h2>{recetaActiva ? 'Editar receta' : 'Nueva receta'}</h2>
              <div className="inventory-form-grid">
                <label className="inventory-form-wide">Producto que se venderá<select value={formReceta.menuProductKey} onChange={(event) => seleccionarProductoMenu(event.target.value)} required><option value="">Selecciona un plato o producto de reventa</option>{opcionesProducto.map((producto) => <option key={producto.key} value={producto.key}>{producto.nombre} · {producto.categoria}{producto.tipoProducto === 'reventa' ? ' · Reventa' : ''}</option>)}<option value="nuevo:daily">＋ Crear nuevo producto de desayuno o almuerzo</option></select></label>
                {formReceta.menuProductKey === 'nuevo:daily' && (
                  <>
                    <label>Nombre del producto<input value={formReceta.producto} onChange={(event) => setFormReceta({ ...formReceta, producto: event.target.value })} required /></label>
                    <label>Descripción para el menú<input value={formReceta.descripcion || ''} onChange={(event) => setFormReceta({ ...formReceta, descripcion: event.target.value })} /></label>
                  </>
                )}
                <label>Precio de venta<input type="number" min="0" step="0.01" value={formReceta.precioVenta} onChange={(event) => setFormReceta({ ...formReceta, precioVenta: event.target.value })} required /></label>
                <label>Margen bruto objetivo (%)<input type="number" min="0" max="99.99" step="0.1" value={formReceta.margenObjetivo} onChange={(event) => setFormReceta({ ...formReceta, margenObjetivo: event.target.value })} /></label>
                <p className="inventory-form-wide">Costo configurado: {formatearMonto(calcularCostoReceta(formReceta, insumos))} · Precio sugerido: {formatearMonto(calcularPrecioRecomendado(calcularCostoReceta(formReceta, insumos), formReceta.margenObjetivo) || 0)}. El precio sugerido no cambia el precio guardado.</p>
              </div>
              <div className="inventory-ingredient-heading"><strong>Envase para llevar (opcional)</strong><button type="button" onClick={() => setFormReceta({ ...formReceta, envases: [...(formReceta.envases || []), { insumoId: '', cantidad: '' }] })}>＋ Agregar envase</button></div>
              {(formReceta.envases || []).map((envase, index) => (
                <div className="inventory-ingredient-row" key={`container-${index}`}>
                  <select aria-label={`Envase ${index + 1}`} value={envase.insumoId} onChange={(event) => setFormReceta({ ...formReceta, envases: formReceta.envases.map((item, itemIndex) => itemIndex === index ? { ...item, insumoId: event.target.value } : item) })}>
                    <option value="">Selecciona insumo de envase</option>{insumos.filter((item) => item.activo !== false).map((item) => <option key={item.id} value={item.id}>{item.nombre} ({unidad(item.unidadBase)})</option>)}
                  </select>
                  <input aria-label={`Cantidad de envase ${index + 1}`} type="number" min="0.0001" step="0.0001" value={envase.cantidad} onChange={(event) => setFormReceta({ ...formReceta, envases: formReceta.envases.map((item, itemIndex) => itemIndex === index ? { ...item, cantidad: event.target.value } : item) })} placeholder="Cantidad" />
                  <span>{unidad(insumosPorId.get(envase.insumoId)?.unidadBase)}</span>
                  <button type="button" className="danger" aria-label={`Quitar envase ${index + 1}`} onClick={() => setFormReceta({ ...formReceta, envases: formReceta.envases.filter((_, itemIndex) => itemIndex !== index) })}>×</button>
                </div>
              ))}
              <label>Precio cobrado por envase (para llevar)<input type="number" min="0" step="0.01" value={formReceta.precioEnvase} onChange={(event) => setFormReceta({ ...formReceta, precioEnvase: event.target.value })} /></label>
              <div className="inventory-ingredient-heading"><strong>Ingredientes por porción</strong><button type="button" onClick={() => setFormReceta({ ...formReceta, ingredientes: [...formReceta.ingredientes, { insumoId: '', cantidad: '' }] })}>＋ Agregar ingrediente</button></div>
              <div className="inventory-ingredient-list">
                {formReceta.ingredientes.map((ingrediente, index) => (
                  <div className="inventory-ingredient-row" key={`ingredient-${index}`}>
                    <select aria-label={`Insumo ${index + 1}`} value={ingrediente.insumoId} onChange={(event) => actualizarIngredienteReceta(index, 'insumoId', event.target.value)} required>
                      <option value="">Selecciona insumo</option>{insumos.filter((item) => item.activo !== false).map((item) => <option key={item.id} value={item.id}>{item.nombre} ({unidad(item.unidadBase)})</option>)}
                    </select>
                    <input aria-label={`Cantidad ${index + 1}`} type="number" min="0.0001" step="0.0001" value={ingrediente.cantidad} onChange={(event) => actualizarIngredienteReceta(index, 'cantidad', event.target.value)} placeholder="Cantidad" required />
                    <span>{unidad(insumosPorId.get(ingrediente.insumoId)?.unidadBase)}</span>
                    <button type="button" className="danger" aria-label={`Quitar ingrediente ${index + 1}`} disabled={formReceta.ingredientes.length === 1} onClick={() => setFormReceta({ ...formReceta, ingredientes: formReceta.ingredientes.filter((_, itemIndex) => itemIndex !== index) })}>×</button>
                    <select className="inventory-ingredient-condition" aria-label={`Condición del ingrediente ${index + 1}`} value={ingrediente.opcionTipo || ''} onChange={(event) => setFormReceta({ ...formReceta, ingredientes: formReceta.ingredientes.map((item, itemIndex) => itemIndex === index ? { ...item, opcionTipo: event.target.value, opcionId: '' } : item) })}>
                      <option value="">Ingrediente base (siempre)</option><option value="acompanamiento">Solo si se incluye acompañamiento</option><option value="marisco">Solo si se selecciona marisco</option>
                    </select>
                    {ingrediente.opcionTipo && (
                      <select className="inventory-ingredient-condition" aria-label={`Opción condicional ${index + 1}`} value={ingrediente.opcionId || ''} onChange={(event) => actualizarIngredienteReceta(index, 'opcionId', event.target.value)} required>
                        <option value="">Selecciona la opción</option>
                        {(ingrediente.opcionTipo === 'marisco' ? MARISCOS_DISPONIBLES : ACOMPANAMIENTOS_DISPONIBLES).map((opcion) => (
                          <option key={opcion.id} value={opcion.id}>{opcion.label}</option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </div>
              {error && <p className="inventory-form-error" role="alert">{error}</p>}
              <div className="inventory-modal-actions"><button type="button" onClick={cerrarModal}>Cancelar</button><button type="submit" className="inventory-primary-button">Guardar receta</button></div>
            </form>
          )}

          {modal === 'ver-receta' && recetaActiva && (
            <div className="inventory-modal">
              <button type="button" className="inventory-modal-close" onClick={cerrarModal} aria-label="Cerrar">×</button>
              <p className="inventory-eyebrow">DETALLE DEL ESCANDALLO</p>
              <h2>{recetaActiva.producto}</h2>
              <p className="inventory-view-category">{recetaActiva.categoria}</p>
              <div className="inventory-stock-summary"><span>Precio de venta <strong>{formatearMonto(recetaActiva.precioVenta)}</strong></span><span>Costo local <strong>{formatearMonto(calcularCostoReceta(recetaActiva, insumos))}</strong></span><span>Margen bruto local <strong>{calcularMargenReceta(recetaActiva, insumos) ?? '—'}{calcularMargenReceta(recetaActiva, insumos) === null ? '' : '%'}</strong></span>{recetaActiva.envases?.length > 0 && <span>Costo/envase para llevar <strong>{formatearMonto(calcularCostoReceta(recetaActiva, insumos, 'para-llevar') - calcularCostoReceta(recetaActiva, insumos))} · cobro {formatearMonto(recetaActiva.precioEnvase)}</strong></span>}</div>
              <h3>Ingredientes por porción</h3>
              <ul className="inventory-view-ingredients">{recetaActiva.ingredientes.map((item) => <li key={item.insumoId}>{insumosPorId.get(item.insumoId)?.nombre || 'Insumo eliminado'} <strong>{item.cantidad} {unidad(insumosPorId.get(item.insumoId)?.unidadBase)}</strong></li>)}</ul>
              {recetaActiva.envases?.length > 0 && (
                <>
                  <h3>Envases para llevar</h3>
                  <ul className="inventory-view-ingredients">{recetaActiva.envases.map((item, index) => <li key={`${item.insumoId}-${index}`}>{insumosPorId.get(item.insumoId)?.nombre || 'Insumo eliminado'} <strong>{item.cantidad} {unidad(insumosPorId.get(item.insumoId)?.unidadBase)}</strong></li>)}</ul>
                </>
              )}
              <div className="inventory-modal-actions"><button type="button" onClick={cerrarModal}>Cerrar</button><button type="button" className="inventory-primary-button" onClick={() => abrirEditorReceta(recetaActiva)}>Editar receta</button></div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
