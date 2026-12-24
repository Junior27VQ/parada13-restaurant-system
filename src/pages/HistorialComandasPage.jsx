// src/pages/HistorialComandasPage.jsx
import { usePedidos } from '../context/usePedidos';
import { calcularCargoEnvasesPedido, contarEnvases } from '../utils/orderPricing';
import '../styles/HistorialComandasPage.css';


export default function HistorialComandasPage() {
  const { pedidos } = usePedidos();

  // Función auxiliar para calcular el tiempo transcurrido o duración total
  const calcularTiempoTranscurrido = (timestampInicio, timestampFin) => {
    const inicio = new Date(timestampInicio);
    const fin = timestampFin ? new Date(timestampFin) : new Date();
    const diferenciaMs = fin - inicio;
    
    const minutos = Math.floor(diferenciaMs / 60000);
    const segundos = Math.floor((diferenciaMs % 60000) / 1000);

    if (minutos === 0) {
      return `${segundos} segundos`;
    }
    return `${minutos} min ${segundos} seg`;
  };

  return (
    <div className="historial-container">
      <h2>📜 Seguimiento e Historial de Comandas</h2>
      <p className="historial-intro">
        Vista de solo lectura para verificar estados, auditoría de errores y tiempos de preparación.
      </p>

      <div className="historial-grid">
        {pedidos.length === 0 ? (
          <div className="sin-historial">
            <p>📭 No hay comandas registradas en este turno.</p>
          </div>
        ) : (
          pedidos.map((pedido) => (
            <div key={pedido.id} className="historial-card">
              <div className="historial-header">
                <h4>#{pedido.numeroComanda} · {pedido.mesa}</h4>
                <span className="historial-hora">Pedido a las: {pedido.hora}</span>
              </div>
              <p className="historial-servicio">
                Servicio: {pedido.tipoServicio === 'para-llevar' ? 'Para llevar' : 'En el local'}
              </p>
              

              <div className="historial-body">
                <ul className="lista-items-historial">
                  {pedido.items.map((item, index) => {
                    // Verificamos si tiene acompañamientos personalizados o "Con todo"
                    const tieneAcoms = item.aceptaAcompañamientos && item.acompaniamientos;
                    const esConTodo = item.modoTodo;
                    
                    // Extraemos los nombres de los acompañamientos activos si no está en modo "con todo"
                    const acompaniamientosActivos = tieneAcoms && !esConTodo 
                      ? Object.entries(item.acompaniamientos)
                          .filter(([, activo]) => activo)
                          .map(([key]) => key.charAt(0).toUpperCase() + key.slice(1))
                      : [];
                    const mariscosActivos = item.esMixto && item.mariscos
                      ? Object.entries(item.mariscos)
                          .filter(([, activo]) => activo)
                          .map(([key]) => key.charAt(0).toUpperCase() + key.slice(1))
                      : [];

                    return (
                      <li key={index} className="item-historial-fila">
                        <div className="historial-product-row">
                          <div className="historial-product-info">
                            <span className="item-historial-badge">{item.quantity}x</span>
                            <span className="historial-product-name">{item.name}</span>
                          </div>
                          <span className="historial-product-price">
                            ${((item.customPrice !== undefined ? item.customPrice : item.price) * (item.quantity || 1)).toFixed(2)}
                          </span>
                        </div>

                        {/* Detalle de mariscos seleccionados (Si es un plato mixto) */}
                        {item.esMixto && (
                          <div className="historial-mariscos">
                            <span>🐟 Mariscos: {mariscosActivos.length > 0 ? mariscosActivos.join(', ') : 'Ninguno'}</span>
                          </div>
                        )}

                        {/* Mostrar acompañamientos detallados en el historial */}
                        {tieneAcoms && (
                          <div className="historial-item-detail">
                            {esConTodo ? (
                              <span className="historial-con-todo">✨ Con Todo (Arroz, Menestra, etc.)</span>
                            ) : (
                              <span>🥗 Acompañamientos: {acompaniamientosActivos.join(', ') || 'Ninguno'}</span>
                            )}
                          </div>
                        )}

                        {/* Mostrar la nota específica del plato si existe */}
                        {item.notaItem && (
                          <div className="historial-nota-item">
                            <strong>Nota plato:</strong> {item.notaItem}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {/* Nota general de la comanda */}
                {pedido.nota && pedido.nota !== 'Ninguna' && (
                  <p className="historial-nota-general">
                    <strong>Nota General:</strong> {pedido.nota}
                  </p>
                )}
                {pedido.tipoServicio === 'para-llevar' && contarEnvases(pedido.items) > 0 && (
                  <p className="historial-envases">
                    Envases ({pedido.cantidadEnvases ?? contarEnvases(pedido.items)}): ${calcularCargoEnvasesPedido(pedido).toFixed(2)}
                  </p>
                )}

                <div className="historial-tiempos">
                  <span>🕒 <strong>Tiempo transcurrido / total:</strong></span>
                  <span className="historial-duration-value">
                    {calcularTiempoTranscurrido(pedido.creadoEn || pedido.id, pedido.tiempoListo)}
                  </span>
                </div>
              </div>

              <div className="historial-footer">
                <span className="historial-status-label">Estado actual:</span>
                <span className={`badge-estado-historial ${pedido.estado.toLowerCase()}`}>
                  {pedido.estado}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}