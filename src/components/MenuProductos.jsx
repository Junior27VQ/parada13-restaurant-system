const mostrarPrecio = (precio) => {
  const valor = Number(precio);
  return Number.isFinite(valor) && valor > 0
    ? `$${valor.toFixed(2)}`
    : 'Consultar precio';
};

export default function MenuProductos({ secciones, mensajeVacio, mostrarImagen = false }) {
  return (
    <div className="public-menu-sections">
      {secciones.map(({ titulo, productos }) => (
        <section className="public-menu-section" key={titulo}>
          <h2>{titulo}</h2>
          {productos.length === 0 ? (
            <p className="public-menu-empty">{mensajeVacio}</p>
          ) : (
            <div className="public-menu-products">
              {productos.map((producto, index) => (
                <article
                  className={`public-menu-product ${mostrarImagen ? 'has-image-slot' : ''}`}
                  key={`${titulo}-${producto.id}-${index}`}
                >
                  {mostrarImagen && (
                    <div className="public-menu-product-image" aria-label={`Imagen de ${producto.name}, pendiente`}>
                      {producto.image && <img src={producto.image} alt={producto.name} />}
                    </div>
                  )}
                  <div>
                    <h3>{producto.name}</h3>
                    {producto.description && <p>{producto.description}</p>}
                    {producto.priceDescription && (
                      <p className="public-menu-price-description">{producto.priceDescription}</p>
                    )}
                    {producto.ml && <span className="public-menu-detail">{producto.ml} ml</span>}
                  </div>
                  <strong>
                    {producto.priceDescription
                      ? `Desde $${Number(producto.price).toFixed(2)}`
                      : mostrarPrecio(producto.price)}
                  </strong>
                </article>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
