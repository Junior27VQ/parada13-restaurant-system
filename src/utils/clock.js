let uniqueIdSequence = 0;

export const currentTimestamp = () => Date.now();

export const createUniqueId = () => `${currentTimestamp()}-${uniqueIdSequence++}`;

export const obtenerFechaOperativa = (fecha = new Date()) => {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
};

export const fechaOperativaDeTimestamp = (timestamp) => {
  const fecha = new Date(timestamp);
  return Number.isNaN(fecha.getTime()) ? null : obtenerFechaOperativa(fecha);
};
