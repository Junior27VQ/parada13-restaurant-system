import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { leerConfiguracionSitio, SITE_SETTINGS_KEY } from '../utils/siteSettings';
import '../styles/HomePage.css';

const formatearHora = (hora) => {
  const [hora24, minutos] = hora.split(':').map(Number);
  const periodo = hora24 >= 12 ? 'p. m.' : 'a. m.';
  const hora12 = hora24 % 12 || 12;
  return `${hora12}:${String(minutos).padStart(2, '0')} ${periodo}`;
};

export default function HomePage() {
  const [configuracion, setConfiguracion] = useState(leerConfiguracionSitio);

  useEffect(() => {
    const actualizarConfiguracion = (evento) => {
      if (evento.key === SITE_SETTINGS_KEY) {
        setConfiguracion(leerConfiguracionSitio());
      }
    };
    window.addEventListener('storage', actualizarConfiguracion);
    return () => window.removeEventListener('storage', actualizarConfiguracion);
  }, []);

  const mensajeWhatsApp = encodeURIComponent(
    'Hola, quisiera consultar el horario de atención de Bar Restaurante Parada 13.'
  );

  return (
    <div className="home-page">
      <Navbar mostrarAccesoPersonal={false} />

      <main>
        <section className="home-hero">
          <div className="home-hero-copy">
            <span className="home-eyebrow">Bar Restaurante · Parada 13</span>
            <h1>Sabores del mar para compartir.</h1>
            <p>
              Disfruta ceviches, encocados, arroces y otros platos preparados
              para compartir en familia y con amigos.
            </p>
            <div className="home-hero-actions">
              <a className="home-button home-button-primary" href="#atencion">
                Planifica tu visita
              </a>
              <a className="home-button home-button-outline" href="#contacto">
                Contáctanos
              </a>
            </div>
          </div>

          <div className="home-hero-image">
            <img
              src="/parada13-identidad.jpg"
              alt="Identidad de Bar Restaurante Parada 13"
            />
          </div>
        </section>

        <section className="home-menu-section" aria-labelledby="menu-heading">
          <div className="home-section-heading">
            <span className="home-eyebrow">Nuestra cocina</span>
            <h2 id="menu-heading">Un sabor para cada antojo</h2>
            <p>
              Explora platos del mar y sabores de la cocina ecuatoriana en un
              ambiente cercano y familiar.
            </p>
          </div>
          <div className="home-specialties">
            <Link className="home-specialty-card" to="/menu/desayunos-almuerzos">
              <span className="home-specialty-icon" aria-hidden="true">🍳</span>
              <h3>Desayunos / Almuerzos</h3>
              <p>Consulta el menú del día publicado por nuestro equipo.</p>
              <span className="home-card-link">Ver menú <span aria-hidden="true">→</span></span>
            </Link>
            <Link className="home-specialty-card" to="/menu/a-la-carta">
              <span className="home-specialty-icon" aria-hidden="true">🍲</span>
              <h3>Platos a la carta</h3>
              <p>Revisa ceviches, encocados, arroces y especialidades de la casa.</p>
              <span className="home-card-link">Ver menú <span aria-hidden="true">→</span></span>
            </Link>
            <Link className="home-specialty-card" to="/menu/bebidas-postres">
              <span className="home-specialty-icon" aria-hidden="true">🥤</span>
              <h3>Bebidas / Postres</h3>
              <p>Encuentra bebidas frías, opciones con alcohol, helados y postres.</p>
              <span className="home-card-link">Ver menú <span aria-hidden="true">→</span></span>
            </Link>
          </div>
        </section>

        <section className="home-visit-section" id="atencion" aria-labelledby="visit-heading">
          <div className="home-hours-card">
            <span className="home-eyebrow">Ven a visitarnos</span>
            <h2 id="visit-heading">Días de atención</h2>
            <p className="home-card-intro">
              Horario habitual. La atención puede cambiar en feriados o ante cierres extraordinarios.
            </p>
            <div className="home-schedule-grid">
              {configuracion.horarios.map((horario) => {
                const esLunesFeriado = horario.id === 'lunes' && configuracion.aperturaLunesFeriado;
                const estado = horario.abierto ? 'Abierto' : esLunesFeriado ? 'Cerrado habitualmente' : 'Cerrado';
                const detalleHorario = horario.abierto
                  ? `${formatearHora(horario.apertura)} – ${formatearHora(horario.cierre)}`
                  : esLunesFeriado
                    ? 'Feriado: apertura solo si todo el personal está de acuerdo.'
                    : 'Sin atención';

                return (
                  <div className={`home-schedule-day ${horario.abierto ? 'is-open' : 'is-closed'}`} key={horario.id}>
                    <span>{horario.dia}</span>
                    <strong>{estado}</strong>
                    <small>{detalleHorario}</small>
                  </div>
                );
              })}
            </div>
            <div className="home-hours-notes" aria-label="Excepciones del horario">
              <p className="home-hours-note">
                <strong>Feriados largos:</strong> {configuracion.avisosHorario.feriadosLargos}
              </p>
              <p className="home-hours-note">
                <strong>Cierres imprevistos:</strong> {configuracion.avisosHorario.cierresImprevistos}
              </p>
            </div>
          </div>

          <div className="home-contact-card" id="contacto">
            <span className="home-eyebrow">Estamos para atenderte</span>
            <h2>Contacto y ubicación</h2>
            <p className="home-address">
              <span aria-hidden="true">📍</span>
              <span><strong>Dirección</strong>{configuracion.direccion}</span>
            </p>
            <p className="home-card-intro">
              Llámanos o escríbenos para consultar horarios y atención.
            </p>
            <div className="home-phone-list">
              {configuracion.contactos.map(({ id, numero, llamada, whatsapp }) => (
                <div className="home-phone-row" key={id}>
                  <strong>{numero}</strong>
                  <div>
                    <a href={`tel:${llamada}`}>Llamar</a>
                    <a
                      href={`https://wa.me/${whatsapp}?text=${mensajeWhatsApp}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <span>Bar Restaurante Parada 13</span>
        <Link to="/login">Acceso al personal</Link>
      </footer>
    </div>
  );
}
