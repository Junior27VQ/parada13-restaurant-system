import { ESCANDALLOS_PRUEBA } from '../data/escaldalloData.js';
import { insumos as insumosIniciales } from '../data/insumos.js';
import { createUniqueId } from './clock.js';

export const INVENTORY_STORAGE_KEYS = {
  items: 'parada13-inventory-items',
  lots: 'parada13-inventory-lots',
  recipes: 'parada13-inventory-recipes',
  movements: 'parada13-inventory-movements',
  consumedOrders: 'parada13-inventory-consumed-orders',
  resaleConsumption: 'parada13-inventory-resale-consumption',
  recipeSeeds: 'parada13-inventory-recipe-seeds-v1',
  itemsCatalogVersion: 'parada13-inventory-items-catalog-version',
};

const VERSION_CATALOGO_INSUMOS = '1';

export const leerRecetasInventario = () => {
  const guardadas = JSON.parse(localStorage.getItem(INVENTORY_STORAGE_KEYS.recipes) || '[]');
  if (localStorage.getItem(INVENTORY_STORAGE_KEYS.recipeSeeds)) return guardadas;
  const recetas = [
    ...ESCANDALLOS_PRUEBA.filter((semilla) => !guardadas.some((item) => item.id === semilla.id)),
    ...guardadas,
  ];
  localStorage.setItem(INVENTORY_STORAGE_KEYS.recipes, JSON.stringify(recetas));
  localStorage.setItem(INVENTORY_STORAGE_KEYS.recipeSeeds, 'true');
  return recetas;
};

export const leerInsumosInventario = () => {
  const guardados = JSON.parse(
    localStorage.getItem(INVENTORY_STORAGE_KEYS.items) || 'null',
  );
  if (!guardados) {
    localStorage.setItem(INVENTORY_STORAGE_KEYS.itemsCatalogVersion, VERSION_CATALOGO_INSUMOS);
    return insumosIniciales;
  }
  const versionCatalogo = localStorage.getItem(INVENTORY_STORAGE_KEYS.itemsCatalogVersion);
  const idsGuardados = new Set(guardados.map((item) => item.id));
  const nuevosInsumos = versionCatalogo === VERSION_CATALOGO_INSUMOS
    ? []
    : insumosIniciales.filter((item) => !idsGuardados.has(item.id));
  const cocaBase = insumosIniciales.find((item) => item.id === 'IS0028');
  let actualizoCatalogo = false;
  const insumos = [...guardados.map((item) => {
    if (item.id !== 'IS0028' || item.tipoInsumo) return item;
    actualizoCatalogo = true;
    return {
      ...cocaBase,
      ...item,
      unidadBase: 'unidad',
      tipoInsumo: 'reventa',
      unidadesPorEmpaque: 24,
      costoEmpaque: 7.68,
      costoUnitario: 0.32,
      valorTotal: (Number(item.stockActual) || 0) * 0.32,
    };
  }), ...nuevosInsumos];
  if (actualizoCatalogo || nuevosInsumos.length || versionCatalogo !== VERSION_CATALOGO_INSUMOS) {
    localStorage.setItem(INVENTORY_STORAGE_KEYS.items, JSON.stringify(insumos));
    localStorage.setItem(INVENTORY_STORAGE_KEYS.itemsCatalogVersion, VERSION_CATALOGO_INSUMOS);
  }
  return insumos;
};

const redondear = (value, decimals = 2) => Number(Number(value).toFixed(decimals));

export const calcularValorInventario = (items) => items.reduce(
  (total, item) => total + (Number(item.stockActual) || 0) * (Number(item.costoUnitario) || 0),
  0,
);

export const calcularCostoUnidadPaquete = (costoEmpaque, unidadesPorEmpaque) => {
  const costo = Number(costoEmpaque);
  const unidades = Number(unidadesPorEmpaque);
  return Number.isFinite(costo) && costo >= 0
    && Number.isFinite(unidades) && unidades > 0
    ? redondear(costo / unidades, 4)
    : null;
};

export const calcularPrecioRecomendado = (costo, margenObjetivo) => {
  const costoUnitario = Number(costo);
  const margen = Number(margenObjetivo);
  if (
    !Number.isFinite(costoUnitario)
    || costoUnitario < 0
    || !Number.isFinite(margen)
    || margen < 0
    || margen >= 100
  ) return null;
  return redondear(costoUnitario / (1 - margen / 100));
};

export const obtenerInsumosCriticos = (items) => items.filter((item) => (
  item.activo !== false
  && (Number(item.stockActual) || 0) <= (Number(item.stockMinimo) || 0)
));

export const calcularCostoReceta = (receta, items, tipoServicio = 'local') => {
  const itemsPorId = new Map(items.map((item) => [item.id, item]));
  return redondear((receta.ingredientes || []).reduce((total, ingrediente) => {
    const insumo = itemsPorId.get(ingrediente.insumoId);
    return total + (Number(ingrediente.cantidad) || 0) * (Number(insumo?.costoUnitario) || 0);
  }, 0) + (tipoServicio === 'para-llevar' ? (receta.envases || []).reduce((total, envase) => (
    total + (Number(envase.cantidad) || 0)
      * (Number(itemsPorId.get(envase.insumoId)?.costoUnitario) || 0)
  ), 0) : 0));
};

export const calcularMargenReceta = (receta, items, tipoServicio = 'local') => {
  const precio = (Number(receta.precioVenta) || 0)
    + (tipoServicio === 'para-llevar' ? (Number(receta.precioEnvase) || 0) : 0);
  return precio > 0
    ? redondear(((precio - calcularCostoReceta(receta, items, tipoServicio)) / precio) * 100)
    : null;
};

export const calcularConsumoComanda = (pedido, recetas, tipoProducto = 'preparacion') => {
  const recetasPorProducto = new Map(
    recetas.map((receta) => [receta.menuProductKey, receta]),
  );
  const porInsumo = new Map();
  const productosSinReceta = [];

  (pedido.items || []).forEach((item) => {
    const productKey = item.categoriaMenu && item.id !== undefined
      ? `${item.categoriaMenu}:${item.id}`
      : '';
    const receta = recetasPorProducto.get(productKey);
    if (item.esReventa && !receta) {
      if (tipoProducto === 'reventa') {
        productosSinReceta.push(item.name || 'Producto de reventa sin escandallo');
      }
      return;
    }
    const tipoReceta = receta?.tipoProducto || 'preparacion';
    if (tipoReceta !== tipoProducto) return;
    if (tipoReceta === 'reventa' && !item.esReventa) return;
    if (!receta) {
      productosSinReceta.push(item.name || 'Producto sin nombre');
      return;
    }

    const cantidadPlatos = Number(item.quantity) || 1;
    receta.ingredientes.forEach((ingrediente) => {
      const opciones = ingrediente.opcionTipo === 'marisco'
        ? item.mariscos
        : ingrediente.opcionTipo === 'acompanamiento'
          ? item.acompaniamientos
          : null;
      if (opciones && !opciones[ingrediente.opcionId]) return;
      const consumo = (Number(ingrediente.cantidad) || 0) * cantidadPlatos;
      porInsumo.set(
        ingrediente.insumoId,
        (porInsumo.get(ingrediente.insumoId) || 0) + consumo,
      );
    });
    if (
      pedido.tipoServicio === 'para-llevar'
      && tipoReceta === 'preparacion'
      && receta.envases?.length
    ) {
      receta.envases.forEach((envase) => {
        const consumo = (Number(envase.cantidad) || 0) * cantidadPlatos;
        porInsumo.set(
          envase.insumoId,
          (porInsumo.get(envase.insumoId) || 0) + consumo,
        );
      });
    }
  });

  return {
    ingredientes: [...porInsumo].map(([insumoId, cantidad]) => ({ insumoId, cantidad })),
    productosSinReceta: [...new Set(productosSinReceta)],
  };
};

export const descontarConsumoComanda = ({
  pedido,
  recetas,
  insumos,
  lotes = [],
  tipoProducto = 'preparacion',
  registradoEn = Date.now(),
}) => {
  const consumo = calcularConsumoComanda(pedido, recetas, tipoProducto);
  const insumosPorId = new Map(insumos.map((insumo) => [insumo.id, insumo]));
  const insuficientes = consumo.ingredientes.filter(({ insumoId, cantidad }) => (
    !insumosPorId.has(insumoId)
    || (Number(insumosPorId.get(insumoId).stockActual) || 0) < cantidad
  ));

  if (insuficientes.length) {
    const nombres = insuficientes.map(({ insumoId, cantidad }) => {
      const insumo = insumosPorId.get(insumoId);
      return `${insumo?.nombre || insumoId} (faltan ${Math.max(
        0,
        cantidad - (Number(insumo?.stockActual) || 0),
      )} ${insumo?.unidadBase || ''})`;
    });
    const accion = tipoProducto === 'reventa' ? 'vender' : 'preparar';
    throw new Error(`Stock insuficiente para ${accion}: ${nombres.join(', ')}.`);
  }

  const stockActualizado = insumos.map((insumo) => {
    const ingrediente = consumo.ingredientes.find((item) => item.insumoId === insumo.id);
    if (!ingrediente) return insumo;
    return {
      ...insumo,
      stockActual: Number((Number(insumo.stockActual) - ingrediente.cantidad).toFixed(4)),
      actualizadoEn: registradoEn,
    };
  });
  const lotesActualizados = lotes.map((lote) => ({ ...lote }));
  const asignacionesLotes = new Map();
  consumo.ingredientes.forEach(({ insumoId, cantidad }) => {
    let restante = cantidad;
    const disponibles = lotesActualizados
      .filter((lote) => lote.insumoId === insumoId && Number(lote.cantidadDisponible) > 0)
      .sort((a, b) => (
        (Number(a.fechaVencimiento) || Number.MAX_SAFE_INTEGER)
        - (Number(b.fechaVencimiento) || Number.MAX_SAFE_INTEGER)
      ));

    disponibles.forEach((lote) => {
      if (restante <= 0) return;
      const descontado = Math.min(Number(lote.cantidadDisponible), restante);
      lote.cantidadDisponible = Number((Number(lote.cantidadDisponible) - descontado).toFixed(4));
      restante = Number((restante - descontado).toFixed(4));
      const asignaciones = asignacionesLotes.get(insumoId) || [];
      asignaciones.push({ loteId: lote.id, cantidad: descontado });
      asignacionesLotes.set(insumoId, asignaciones);
    });
  });
  const movimientos = consumo.ingredientes.map(({ insumoId, cantidad }) => {
    const insumo = insumosPorId.get(insumoId);
    return {
      id: `MOV-CONSUMO-${tipoProducto}-${pedido.id}-${insumoId}`,
      insumoId,
      insumo: insumo.nombre,
      tipo: tipoProducto === 'reventa' ? 'consumo-reventa' : 'consumo-receta',
      cantidad: -cantidad,
      unidad: insumo.unidadBase,
      stockAnterior: Number(insumo.stockActual) || 0,
      stockNuevo: Number((Number(insumo.stockActual) - cantidad).toFixed(4)),
      costoUnitario: Number(insumo.costoUnitario) || 0,
      costoTotal: redondear(cantidad * (Number(insumo.costoUnitario) || 0), 4),
      pedidoId: String(pedido.id),
      comanda: pedido.numeroComanda || String(pedido.id),
      lotesConsumidos: asignacionesLotes.get(insumoId) || [],
      registradoEn,
    };
  });

  return {
    insumos: stockActualizado,
    lotes: lotesActualizados,
    movimientos,
    productosSinReceta: consumo.productosSinReceta,
    ingredientesDescontados: consumo.ingredientes.length,
  };
};

export const descontarReventaComandas = ({
  pedidos,
  recetas,
  insumos,
  lotes = [],
  movimientos = [],
  ordenesConsumidas = [],
  consumosReventa = {},
  registradoEn = Date.now(),
}) => {
  let insumosActualizados = insumos.map((item) => ({ ...item }));
  let lotesActualizados = lotes.map((item) => ({ ...item }));
  const movimientosActualizados = [...movimientos];
  const consumosActualizados = Object.fromEntries(
    Object.entries(consumosReventa).map(([id, items]) => [
      id,
      Object.fromEntries(Object.entries(items).map(([key, item]) => [key, {
        ...item,
        lotesConsumidos: (item.lotesConsumidos || []).map((lote) => ({ ...lote })),
      }])),
    ]),
  );
  const productosSinReceta = [];
  const consumosExistentes = new Set(ordenesConsumidas.map(String));
  const recetasPorProducto = new Map(recetas.map((receta) => [receta.menuProductKey, receta]));

  pedidos.forEach((pedido) => {
    const pedidoId = String(pedido.id);
    const tieneSnapshotPrevio = Object.prototype.hasOwnProperty.call(
      consumosActualizados,
      pedidoId,
    );
    const previos = consumosActualizados[pedidoId] || {};
    const tieneReventa = (pedido.items || []).some((item) => item.esReventa);
    if (!tieneReventa && !Object.keys(previos).length) return;

    const actuales = new Map();
    const clavesActuales = new Set();
    (pedido.items || []).filter((item) => item.esReventa).forEach((item) => {
      const menuProductKey = item.categoriaMenu && item.id !== undefined
        ? `${item.categoriaMenu}:${item.id}`
        : '';
      clavesActuales.add(menuProductKey);
      const receta = recetasPorProducto.get(menuProductKey);
      if (!receta || receta.tipoProducto !== 'reventa' || receta.ingredientes?.length !== 1) {
        productosSinReceta.push(item.name || 'Producto de reventa sin escandallo');
        return;
      }
      const anterior = actuales.get(menuProductKey);
      actuales.set(menuProductKey, {
        insumoId: receta.ingredientes[0].insumoId,
        cantidadPorUnidad: Number(receta.ingredientes[0].cantidad) || 0,
        cantidad: (anterior?.cantidad || 0) + (Number(item.quantity) || 1),
        lotesConsumidos: anterior?.lotesConsumidos || [],
      });
    });

    if (
      !tieneSnapshotPrevio
      && consumosExistentes.has(`${pedidoId}:reventa`)
    ) {
      consumosActualizados[pedidoId] = Object.fromEntries([...actuales].map(([key, item]) => [
        key,
        { ...item, lotesConsumidos: [] },
      ]));
      return;
    }

    const actualizarStock = (insumoId, delta, asignacionesPrevias = []) => {
      const insumo = insumosActualizados.find((item) => item.id === insumoId);
      if (!insumo) {
        throw new Error(`No se encontró el insumo ${insumoId} para actualizar su stock de reventa.`);
      }
      const stockAnterior = Number(insumo.stockActual) || 0;
      if (stockAnterior + delta < 0) {
        throw new Error(`Stock insuficiente para vender: ${insumo.nombre} (faltan ${Math.abs(stockAnterior + delta)} ${insumo.unidadBase || ''}).`);
      }

      let asignaciones = asignacionesPrevias.map((item) => ({ ...item }));
      const lotesDevueltos = [];
      if (delta < 0) {
        let restante = Math.abs(delta);
        const lotesDisponibles = lotesActualizados
          .filter((lote) => lote.insumoId === insumoId && Number(lote.cantidadDisponible) > 0)
          .sort((a, b) => (
            (Number(a.fechaVencimiento) || Number.MAX_SAFE_INTEGER)
            - (Number(b.fechaVencimiento) || Number.MAX_SAFE_INTEGER)
          ));
        lotesDisponibles.forEach((lote) => {
          if (restante <= 0) return;
          const cantidad = Math.min(Number(lote.cantidadDisponible), restante);
          lote.cantidadDisponible = Number((Number(lote.cantidadDisponible) - cantidad).toFixed(4));
          restante = Number((restante - cantidad).toFixed(4));
          asignaciones.push({ loteId: lote.id, cantidad });
        });
      } else if (delta > 0) {
        let restante = delta;
        for (let index = asignaciones.length - 1; index >= 0 && restante > 0; index -= 1) {
          const asignacion = asignaciones[index];
          const cantidad = Math.min(Number(asignacion.cantidad) || 0, restante);
          const lote = lotesActualizados.find((item) => item.id === asignacion.loteId);
          if (lote) {
            lote.cantidadDisponible = Number((Number(lote.cantidadDisponible) + cantidad).toFixed(4));
            lotesDevueltos.push({ loteId: lote.id, cantidad });
          }
          asignacion.cantidad = Number((Number(asignacion.cantidad) - cantidad).toFixed(4));
          restante = Number((restante - cantidad).toFixed(4));
        }
        asignaciones = asignaciones.filter((item) => item.cantidad > 0);
      }

      insumosActualizados = insumosActualizados.map((item) => (
        item.id === insumoId
          ? {
            ...item,
            stockActual: Number((stockAnterior + delta).toFixed(4)),
            actualizadoEn: registradoEn,
          }
          : item
      ));

      if (delta !== 0) {
        movimientosActualizados.unshift({
          id: `MOV-REVENTA-${pedidoId}-${createUniqueId()}`,
          insumoId,
          insumo: insumo.nombre,
          tipo: delta < 0 ? 'consumo-reventa' : 'devolucion-reventa',
          cantidad: delta,
          unidad: insumo.unidadBase,
          stockAnterior,
          stockNuevo: Number((stockAnterior + delta).toFixed(4)),
          costoUnitario: Number(insumo.costoUnitario) || 0,
          costoTotal: redondear(Math.abs(delta) * (Number(insumo.costoUnitario) || 0), 4),
          pedidoId,
          comanda: pedido.numeroComanda || pedidoId,
          lotesConsumidos: delta < 0 ? asignaciones.slice(asignacionesPrevias.length) : [],
          lotesDevueltos,
          registradoEn,
        });
      }

      return asignaciones;
    };

    const claves = new Set([...Object.keys(previos), ...actuales.keys()]);
    const siguientes = {};
    claves.forEach((clave) => {
      const previo = previos[clave];
      const actual = actuales.get(clave);
      if (!actual && clavesActuales.has(clave) && previo) {
        siguientes[clave] = previo;
        return;
      }
      const anterior = previo || {
        cantidad: 0,
        cantidadPorUnidad: actual?.cantidadPorUnidad || 0,
        insumoId: actual?.insumoId,
        lotesConsumidos: [],
      };
      if (!actual) {
        actualizarStock(anterior.insumoId, Number(anterior.cantidad) * Number(anterior.cantidadPorUnidad), anterior.lotesConsumidos);
        return;
      }
      if (
        anterior.insumoId !== actual.insumoId
        || Number(anterior.cantidadPorUnidad) !== Number(actual.cantidadPorUnidad)
      ) {
        actualizarStock(anterior.insumoId, Number(anterior.cantidad) * Number(anterior.cantidadPorUnidad), anterior.lotesConsumidos);
        actual.lotesConsumidos = actualizarStock(
          actual.insumoId,
          -(Number(actual.cantidad) * Number(actual.cantidadPorUnidad)),
          [],
        );
      } else {
        const delta = (Number(actual.cantidad) - Number(anterior.cantidad))
          * Number(actual.cantidadPorUnidad);
        actual.lotesConsumidos = actualizarStock(actual.insumoId, -delta, anterior.lotesConsumidos);
      }
      siguientes[clave] = actual;
    });
    consumosActualizados[pedidoId] = siguientes;
    if (tieneReventa) consumosExistentes.add(`${pedidoId}:reventa`);
    else consumosExistentes.delete(`${pedidoId}:reventa`);
  });

  return {
    insumos: insumosActualizados,
    lotes: lotesActualizados,
    movimientos: movimientosActualizados,
    ordenesConsumidas: [...consumosExistentes],
    consumosReventa: consumosActualizados,
    productosSinReceta: [...new Set(productosSinReceta)],
  };
};

export const aplicarAjusteInventario = (insumo, cantidad, motivo) => {
  const delta = Number(cantidad);
  if (!Number.isFinite(delta) || delta === 0) {
    throw new Error('Ingresa una cantidad distinta de cero.');
  }
  if ((Number(insumo.stockActual) || 0) + delta < 0) {
    throw new Error('El ajuste no puede dejar el stock en negativo.');
  }
  if (!motivo) {
    throw new Error('Selecciona el motivo del ajuste.');
  }

  return {
    ...insumo,
    stockActual: redondear((Number(insumo.stockActual) || 0) + delta),
    actualizadoEn: Date.now(),
  };
};
