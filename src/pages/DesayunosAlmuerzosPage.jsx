import { useState } from 'react';
import MenuPaginaLayout from '../components/MenuPaginaLayout';
import MenuProductos from '../components/MenuProductos';
import { leerMenuDiario, obtenerFechaLocal } from '../data/menuDiario';

export default function DesayunosAlmuerzosPage() {
  const [menuPublicado] = useState(() => leerMenuDiario());
  const fechaHoy = obtenerFechaLocal();
  const menuDeHoy = menuPublicado?.fecha === fechaHoy && menuPublicado.publicado;
  const fechaVisible = new Date(`${fechaHoy}T00:00:00`).toLocaleDateString('es-EC', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });

  return (
    <MenuPaginaLayout
      categoria="Menú diario"
      titulo="Desayunos y almuerzos"
      descripcion="Revisa las opciones disponibles para hoy. El menú se actualiza diariamente."
    >
      {menuDeHoy ? (
        <>
          <p className="public-menu-date">Menú publicado para el {fechaVisible}</p>
          <MenuProductos
            secciones={[{ titulo: 'Menú de hoy', productos: menuPublicado.items }]}
            mensajeVacio="El menú de hoy todavía no tiene platos publicados."
          />
        </>
      ) : (
        <div className="public-menu-empty-state">
          <span aria-hidden="true">🍽️</span>
          <h2>El menú de hoy aún no está publicado</h2>
          <p>Vuelve a consultar más tarde para conocer las opciones del día.</p>
        </div>
      )}
      <p className="public-menu-prototype-note">
        La publicación diaria se guarda localmente en este prototipo y todavía no se sincroniza entre dispositivos.
      </p>
    </MenuPaginaLayout>
  );
}
