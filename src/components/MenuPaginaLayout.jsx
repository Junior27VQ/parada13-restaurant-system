import { Link } from 'react-router-dom';
import Navbar from './Navbar';
import '../styles/MenuPages.css';

export default function MenuPaginaLayout({ categoria, titulo, descripcion, children }) {
  return (
    <div className="public-menu-page">
      <Navbar />
      <main className="public-menu-main">
        <header className="public-menu-header">
          <Link className="public-menu-back" to="/">← Volver al inicio</Link>
          <span className="public-menu-eyebrow">{categoria}</span>
          <h1>{titulo}</h1>
          <p>{descripcion}</p>
        </header>
        {children}
      </main>
      <footer className="public-menu-footer">
        <span>Bar Restaurante Parada 13</span>
        <Link to="/">Página de inicio</Link>
      </footer>
    </div>
  );
}
