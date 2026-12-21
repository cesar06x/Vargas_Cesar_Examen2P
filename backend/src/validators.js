const ESTADOS_VALIDOS = ['programado', 'en_vuelo', 'aterrizado', 'cancelado'];
const REGEX_NUMERO_VUELO = /^[A-Z]{2}\d{4}$/;
const REGEX_IATA = /^[A-Z]{3}$/;

function parsearFecha(valor) {
  if (!valor || typeof valor !== 'string') return null;

  const limpio = valor.trim().replace('T', ' ');
  const coincidencia = limpio.match(
    /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/
  );

  if (!coincidencia) return null;

  const [, anio, mes, dia, hora, min, seg = '00'] = coincidencia;
  const fecha = new Date(
    Number(anio),
    Number(mes) - 1,
    Number(dia),
    Number(hora),
    Number(min),
    Number(seg)
  );

  if (
    Number.isNaN(fecha.getTime()) ||
    fecha.getFullYear() !== Number(anio) ||
    fecha.getMonth() !== Number(mes) - 1 ||
    fecha.getDate() !== Number(dia) ||
    fecha.getHours() !== Number(hora) ||
    fecha.getMinutes() !== Number(min)
  ) {
    return null;
  }

  return {
    mysql: `${anio}-${mes}-${dia} ${hora}:${min}:${seg}`,
    timestamp: fecha.getTime(),
  };
}


function validarVuelo(body) {
  const errores = [];
  const data = body || {};

  const numero_vuelo =
    typeof data.numero_vuelo === 'string' ? data.numero_vuelo.trim().toUpperCase() : '';
  if (!numero_vuelo) {
    errores.push('El campo numero_vuelo es obligatorio.');
  } else if (!REGEX_NUMERO_VUELO.test(numero_vuelo)) {
    errores.push('numero_vuelo debe tener formato AA1234 (2 letras y 4 dígitos).');
  }

  const aerolinea = typeof data.aerolinea === 'string' ? data.aerolinea.trim() : '';
  if (!aerolinea) {
    errores.push('El campo aerolinea es obligatorio.');
  } else if (aerolinea.length > 60) {
    errores.push('aerolinea no puede superar los 60 caracteres.');
  }

  const origen = typeof data.origen === 'string' ? data.origen.trim().toUpperCase() : '';
  const destino = typeof data.destino === 'string' ? data.destino.trim().toUpperCase() : '';

  if (!origen) {
    errores.push('El campo origen es obligatorio.');
  } else if (!REGEX_IATA.test(origen)) {
    errores.push('origen debe ser un código IATA válido de 3 letras (ej. UIO).');
  }

  if (!destino) {
    errores.push('El campo destino es obligatorio.');
  } else if (!REGEX_IATA.test(destino)) {
    errores.push('destino debe ser un código IATA válido de 3 letras (ej. GYE).');
  }

  if (origen && destino && origen === destino) {
    errores.push('El destino debe ser distinto al origen.');
  }

  const salida = parsearFecha(data.fecha_salida);
  const llegada = parsearFecha(data.fecha_llegada);

  if (!data.fecha_salida) {
    errores.push('El campo fecha_salida es obligatorio.');
  } else if (!salida) {
    errores.push('fecha_salida debe tener formato válido YYYY-MM-DD HH:MM:SS o YYYY-MM-DDTHH:MM.');
  }

  if (!data.fecha_llegada) {
    errores.push('El campo fecha_llegada es obligatorio.');
  } else if (!llegada) {
    errores.push('fecha_llegada debe tener formato válido YYYY-MM-DD HH:MM:SS o YYYY-MM-DDTHH:MM.');
  }

  if (salida && llegada && llegada.timestamp <= salida.timestamp) {
    errores.push('fecha_llegada debe ser posterior a fecha_salida.');
  }

  const estado =
    data.estado === undefined || data.estado === null || data.estado === ''
      ? 'programado'
      : String(data.estado).trim().toLowerCase();

  if (!ESTADOS_VALIDOS.includes(estado)) {
    errores.push(`estado debe ser uno de: ${ESTADOS_VALIDOS.join(', ')}.`);
  }

  const capacidad = Number(data.capacidad);
  if (data.capacidad === undefined || data.capacidad === null || data.capacidad === '') {
    errores.push('El campo capacidad es obligatorio.');
  } else if (!Number.isInteger(capacidad) || capacidad <= 0) {
    errores.push('capacidad debe ser un número entero mayor que cero.');
  }

  const precio_base = Number(data.precio_base);
  if (data.precio_base === undefined || data.precio_base === null || data.precio_base === '') {
    errores.push('El campo precio_base es obligatorio.');
  } else if (!Number.isFinite(precio_base) || precio_base < 0) {
    errores.push('precio_base debe ser un número mayor o igual a cero.');
  } else if (precio_base > 99999999.99) {
    errores.push('precio_base excede el valor máximo permitido.');
  }

  return {
    errores,
    datos: {
      numero_vuelo,
      aerolinea,
      origen,
      destino,
      fecha_salida: salida ? salida.mysql : null,
      fecha_llegada: llegada ? llegada.mysql : null,
      estado,
      capacidad,
      precio_base: Number.isFinite(precio_base) ? Number(precio_base.toFixed(2)) : null,
    },
  };
}

module.exports = {
  ESTADOS_VALIDOS,
  validarVuelo,
};
