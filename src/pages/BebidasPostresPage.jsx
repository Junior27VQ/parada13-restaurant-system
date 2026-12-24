import { useState } from 'react';
import MenuPaginaLayout from '../components/MenuPaginaLayout';
import MenuProductos from '../components/MenuProductos';
import { crearCatalogoConfigurado } from '../utils/productCatalog';

export default function BebidasPostresPage() {
  const [seccionesBebidas] = useState(() => {
    const reventa = crearCatalogoConfigurado().reventa;
    return [
      { titulo: 'Bebidas sin alcohol', productos: reventa.filter((producto) => producto.categoriaReventa === 'Bebidas sin alcohol') },
      { titulo: 'Bebidas con alcohol', productos: reventa.filter((producto) => producto.categoriaReventa === 'Bebidas con alcohol') },
      { titulo: 'Helados', productos: reventa.filter((producto) => producto.id.startsWith('helado-')) },
      { titulo: 'Postres', productos: reventa.filter((producto) => producto.id.startsWith('postre-')) },
    ];
  });

  return (
    <MenuPaginaLayout
      categoria="Para acompañar"
      titulo="Bebidas y postres"
      descripcion="Acompaña tu comida con bebidas con o sin alcohol, helados y postres."
    >
      <MenuProductos
        secciones={seccionesBebidas}
        mensajeVacio="Próximamente publicaremos opciones en esta categoría."
        mostrarImagen
      />
    </MenuPaginaLayout>
  );
}
