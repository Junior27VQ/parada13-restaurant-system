import { useState } from 'react';
import { currentTimestamp } from '../utils/clock';
import { guardarMenuDiario, leerMenuDiario, obtenerFechaLocal } from '../data/menuDiario';
import { leerRecetasInventario } from '../utils/inventory';

export default function AdminMenuDiario() {
  const fecha = obtenerFechaLocal();
  const [menuInicial] = useState(() => leerMenuDiario());
  const menuGuardado = menuInicial?.fecha === fecha ? menuInicial : null;
  const [productos, setProductos] = useState(menuGuardado?.items || []);
  const [platosConfigurados] = useState(() => leerRecetasInventario().filter(
    (receta) => receta.tipoProducto !== 'reventa' && receta.categoria === 'Desayunos y almuerzos',
  ));
  const [productoKey, setProductoKey] = useState('');
  const [publicado, setPublicado] = useState(Boolean(menuGuardado?.publicado));
  const [mensaje, setMensaje] = useState('');

  const agregarProducto = (event) => {
    event.preventDefault();
    const receta = platosConfigurados.find((item) => item.menuProductKey === productoKey);
    if (!receta) {
      setMensaje('Primero crea un escandallo de desayuno o almuerzo en Inventario.');
      return;
    }

    setProductos((actuales) => [
      ...actuales,
      {
        id: `${currentTimestamp()}-${receta.menuProductId}`,
        menuProductKey: receta.menuProductKey,
        name: receta.producto,
        description: receta.descripcion || '',
        price: Number(receta.precioVenta),
      }
    ]);
    setProductoKey('');
    setPublicado(false);
    setMensaje('');
  };

  const quitarProducto = (id) => {
    setProductos((actuales) => actuales.filter((producto) => producto.id !== id));
    setPublicado(false);
    setMensaje('');
  };

  const publicarMenu = () => {
    if (productos.length === 0) {
      setMensaje('Agrega al menos un plato antes de publicar el menú.');
      return;
    }

    guardarMenuDiario(fecha, {
      fecha,
      publicado: true,
      items: productos,
      actualizadoEn: new Date().toISOString()
    });
    setPublicado(true);
    setMensaje('El menú de hoy se publicó correctamente en este navegador.');
  };

  return (
    <section className="admin-daily-menu">
      <div className="admin-daily-menu-heading">
        <div>
          <h2>Menú de desayunos y almuerzos</h2>
          <p>Publica las opciones del día para mostrarlas en la página pública.</p>
        </div>
        <span className={`admin-daily-menu-status ${publicado ? 'is-published' : ''}`}>
          {publicado ? 'Publicado hoy' : 'Borrador'}
        </span>
      </div>

      <form className="admin-daily-menu-form" onSubmit={agregarProducto}>
        <label>
          Plato del escandallo
          <select value={productoKey} onChange={(event) => setProductoKey(event.target.value)} required disabled={!platosConfigurados.length}>
            <option value="">{platosConfigurados.length ? 'Selecciona un plato' : 'No hay platos configurados'}</option>
            {platosConfigurados.map((receta) => (
              <option key={receta.menuProductKey} value={receta.menuProductKey}>
                {receta.producto} · ${Number(receta.precioVenta).toFixed(2)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={!platosConfigurados.length}>Agregar plato</button>
      </form>
      {!platosConfigurados.length && <p role="status">Crea primero productos en “Inventario, insumos y escandallos”; el precio publicado se tomará de su escandallo.</p>}

      {productos.length > 0 && (
        <ul className="admin-daily-menu-items">
          {productos.map((producto) => (
            <li key={producto.id}>
              <span>
                <strong>{producto.name}</strong>
                {producto.description && <small>{producto.description}</small>}
              </span>
              <span>${Number(producto.price).toFixed(2)}</span>
              <button type="button" onClick={() => quitarProducto(producto.id)} aria-label={`Quitar ${producto.name}`}>
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="admin-daily-menu-footer">
        <p role="status">{mensaje}</p>
        <button type="button" onClick={publicarMenu}>Publicar menú de hoy</button>
      </div>
      <p className="admin-daily-menu-note">
        En este prototipo el menú se guarda en el almacenamiento local de este navegador; para que todos los clientes lo vean se necesitará sincronización con un servidor.
      </p>
    </section>
  );
}
