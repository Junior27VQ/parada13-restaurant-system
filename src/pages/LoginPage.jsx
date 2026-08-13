// src/pages/LoginPage.jsx
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import '../styles/LoginPage.css';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({ user: '', pass: '' });
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError(''); // Limpiar error al volver a escribir
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setCargando(true);
    setError('');

    const success = login(formData.user, formData.pass);
    
    if (success) {
      navigate('/');
    } else {
      setError('Usuario o contraseña incorrectos.');
      setCargando(false);
    }
  };

  return (
    <div className="login-container">
      <form onSubmit={handleSubmit} className="login-card">
        <h2>Bar - Restaurante - Parada 13</h2>

        <div className="form-group">
          <label>Usuario</label>
          <input
            type="text"
            name="user"
            value={formData.user}
            onChange={handleChange}
            required
            autoComplete="username"
          />
        </div>

        <div className="form-group">
          <label>Contraseña</label>
          <input
            type="password"
            name="pass"
            value={formData.pass}
            onChange={handleChange}
            required
            autoComplete="current-password"
          />
        </div>

        {/* Notificación de Error */}
        {error && (
          <div 
            className="notification error" 
            role="alert" 
            style={{ 
              color: '#dc2626', 
              background: '#fee2e2', 
              padding: '8px', 
              borderRadius: '4px', 
              fontSize: '0.85rem', 
              marginBottom: '15px',
              textAlign: 'center' 
            }}
          >
            {error}
          </div>
        )}

        <button type="submit" className="btn-login" disabled={cargando}>
          {cargando ? 'Validando...' : 'Entrar al Sistema'}
        </button>
      </form>
    </div>
  );
}