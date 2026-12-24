import { useState } from 'react';
import MenuPaginaLayout from '../components/MenuPaginaLayout';
import MenuProductos from '../components/MenuProductos';
import { crearCatalogoConfigurado } from '../utils/productCatalog';

export default function MenuALaCartaPage() {
  const [seccionesCarta] = useState(() => Object.entries(crearCatalogoConfigurado().menu)
    .filter(([categoria]) => !['Bebidas', 'Reventa', 'Desayunos y almuerzos'].includes(categoria))
    .map(([titulo, productos]) => ({ titulo, productos })));

  return (
    <MenuPaginaLayout
      categoria="Nuestra cocina"
      titulo="Platos a la carta"
      descripcion="Explora las opciones de la carta: ceviches, encocados, arroces, pescados y acompañamientos."
    >
      <MenuProductos
        secciones={seccionesCarta}
        mensajeVacio="No hay platos disponibles en esta categoría."
        mostrarImagen
      />
    </MenuPaginaLayout>
  );
}
