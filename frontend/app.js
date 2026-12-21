const API_URL = 'http://localhost:3000/api';
const LIMITE_POR_PAGINA = 10;

const ETIQUETAS_ESTADO = {
  programado: 'Programado',
  en_vuelo: 'En vuelo',
  aterrizado: 'Aterrizado',
  cancelado: 'Cancelado',
};

let paginaActual = 1;
let totalPaginas = 1;
let vuelosCargados = [];
let vueloAEliminar = null;
let temporizadorAlerta = null;

const elAlerta = document.getElementById('alerta');
const elLoader = document.getElementById('loader');
const elTabla = document.getElementById('tablaVuelos');
const elInfoResultados = document.getElementById('infoResultados');
const elTextoPagina = document.getElementById('textoPagina');
const btnAnterior = document.getElementById('btnAnterior');
const btnSiguiente = document.getElementById('btnSiguiente');

const modalVuelo = document.getElementById('modalVuelo');
const tituloModal = document.getElementById('tituloModal');
const formVuelo = document.getElementById('formVuelo');
const elErroresForm = document.getElementById('erroresForm');
const btnGuardar = document.getElementById('btnGuardar');

const modalEliminar = document.getElementById('modalEliminar');
const textoEliminar = document.getElementById('textoEliminar');
const btnConfirmarEliminar = document.getElementById('btnConfirmarEliminar');

function mostrarAlerta(mensaje, tipo = 'exito') {
  clearTimeout(temporizadorAlerta);
  elAlerta.textContent = mensaje;
  elAlerta.className = `alerta ${tipo}`;
  temporizadorAlerta = setTimeout(() => {
    elAlerta.classList.add('oculto');
  }, 4500);
}

function mostrarCargando(activo) {
  elLoader.classList.toggle('oculto', !activo);
}

function formatearFechaTabla(fechaMysql) {
  if (!fechaMysql) return '-';
  const [fecha, hora = ''] = fechaMysql.replace('T', ' ').split(' ');
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio} ${hora.slice(0, 5)}`;
}

function aInputDatetime(fechaMysql) {
  if (!fechaMysql) return '';
  return fechaMysql.replace(' ', 'T').slice(0, 16);
}

function escaparHtml(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function cargarEstadisticas() {
  try {
    const res = await fetch(`${API_URL}/estadisticas`);
    if (!res.ok) throw new Error('No se pudieron obtener las estadísticas.');
    const stats = await res.json();

    document.getElementById('statTotal').textContent = stats.total_vuelos;
    document.getElementById('statProgramado').textContent = stats.por_estado.programado;
    document.getElementById('statEnVuelo').textContent = stats.por_estado.en_vuelo;
    document.getElementById('statAterrizado').textContent = stats.por_estado.aterrizado;
    document.getElementById('statCancelado').textContent = stats.por_estado.cancelado;
    document.getElementById('statPrecio').textContent = `$${Number(stats.precio_promedio).toFixed(2)}`;
    document.getElementById('statMeta').textContent =
      `${stats.aerolineas_activas} aerolíneas • ${stats.capacidad_total.toLocaleString('es-EC')} asientos totales`;
  } catch (err) {
    document.getElementById('statMeta').textContent = 'Error al cargar estadísticas';
  }
}

async function cargarVuelos(pagina = 1) {
  mostrarCargando(true);
  try {
    const params = new URLSearchParams({
      page: String(pagina),
      limit: String(LIMITE_POR_PAGINA),
    });

    const origen = document.getElementById('filtroOrigen').value.trim().toUpperCase();
    const destino = document.getElementById('filtroDestino').value.trim().toUpperCase();
    const estado = document.getElementById('filtroEstado').value;
    const desde = document.getElementById('filtroDesde').value;
    const hasta = document.getElementById('filtroHasta').value;

    if (origen) params.set('origen', origen);
    if (destino) params.set('destino', destino);
    if (estado) params.set('estado', estado);
    if (desde) params.set('fecha_desde', desde);
    if (hasta) params.set('fecha_hasta', hasta);

    const res = await fetch(`${API_URL}/vuelos?${params.toString()}`);
    const body = await res.json();

    if (!res.ok) {
      throw new Error(body.error || 'Error al consultar los vuelos.');
    }

    vuelosCargados = body.data;
    paginaActual = body.pagination.page;
    totalPaginas = body.pagination.totalPages;

    renderizarTabla(vuelosCargados);
    elInfoResultados.textContent = `${body.pagination.total} vuelo(s) encontrado(s)`;
    elTextoPagina.textContent = `Página ${paginaActual} de ${totalPaginas}`;
    btnAnterior.disabled = paginaActual <= 1;
    btnSiguiente.disabled = paginaActual >= totalPaginas;
  } catch (err) {
    mostrarAlerta(err.message || 'No se pudo conectar con el servidor.', 'error');
    elTabla.innerHTML = '<tr><td colspan="9" class="empty-cell">No se pudieron cargar los vuelos.</td></tr>';
  } finally {
    mostrarCargando(false);
  }
}

function renderizarTabla(vuelos) {
  if (vuelos.length === 0) {
    elTabla.innerHTML =
      '<tr><td colspan="9" class="empty-cell">No se encontraron vuelos con los filtros aplicados.</td></tr>';
    return;
  }

  elTabla.innerHTML = vuelos
    .map(
      (v) => `
      <tr>
        <td><span class="code-badge">${escaparHtml(v.numero_vuelo)}</span></td>
        <td>${escaparHtml(v.aerolinea)}</td>
        <td><strong>${escaparHtml(v.origen)}</strong> &rarr; <strong>${escaparHtml(v.destino)}</strong></td>
        <td>${formatearFechaTabla(v.fecha_salida)}</td>
        <td>${formatearFechaTabla(v.fecha_llegada)}</td>
        <td><span class="badge badge-${escaparHtml(v.estado)}">${ETIQUETAS_ESTADO[v.estado] || v.estado}</span></td>
        <td>${v.capacidad}</td>
        <td>$${Number(v.precio_base).toFixed(2)}</td>
        <td>
          <div class="acciones">
            <button class="btn btn-secondary btn-sm" data-editar="${v.id}">Editar</button>
            <button class="btn btn-danger btn-sm" data-eliminar="${v.id}">Eliminar</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}


function abrirModalVuelo(vuelo = null) {
  formVuelo.reset();
  elErroresForm.classList.add('oculto');
  elErroresForm.innerHTML = '';

  if (vuelo) {
    tituloModal.textContent = `Editar Vuelo ${vuelo.numero_vuelo}`;
    document.getElementById('vueloId').value = vuelo.id;
    document.getElementById('numero_vuelo').value = vuelo.numero_vuelo;
    document.getElementById('aerolinea').value = vuelo.aerolinea;
    document.getElementById('origen').value = vuelo.origen;
    document.getElementById('destino').value = vuelo.destino;
    document.getElementById('fecha_salida').value = aInputDatetime(vuelo.fecha_salida);
    document.getElementById('fecha_llegada').value = aInputDatetime(vuelo.fecha_llegada);
    document.getElementById('estado').value = vuelo.estado;
    document.getElementById('capacidad').value = vuelo.capacidad;
    document.getElementById('precio_base').value = Number(vuelo.precio_base).toFixed(2);
  } else {
    tituloModal.textContent = 'Registrar Nuevo Vuelo';
    document.getElementById('vueloId').value = '';
    document.getElementById('estado').value = 'programado';
  }

  modalVuelo.classList.remove('oculto');
}

function cerrarModalVuelo() {
  modalVuelo.classList.add('oculto');
}

function validarFormularioCliente(payload) {
  const errores = [];

  if (!/^[A-Z]{2}\d{4}$/.test(payload.numero_vuelo)) {
    errores.push('El número de vuelo debe tener formato AA1234 (2 letras y 4 dígitos).');
  }
  if (!payload.aerolinea || payload.aerolinea.length > 60) {
    errores.push('La aerolínea es obligatoria y debe tener máximo 60 caracteres.');
  }
  if (!/^[A-Z]{3}$/.test(payload.origen)) {
    errores.push('El origen debe ser un código IATA de 3 letras (ej. UIO).');
  }
  if (!/^[A-Z]{3}$/.test(payload.destino)) {
    errores.push('El destino debe ser un código IATA de 3 letras (ej. GYE).');
  }
  if (payload.origen && payload.destino && payload.origen === payload.destino) {
    errores.push('El destino debe ser diferente al origen.');
  }
  if (!payload.fecha_salida) {
    errores.push('La fecha y hora de salida son obligatorias.');
  }
  if (!payload.fecha_llegada) {
    errores.push('La fecha y hora de llegada son obligatorias.');
  }
  if (payload.fecha_salida && payload.fecha_llegada) {
    const salidaMs = new Date(payload.fecha_salida).getTime();
    const llegadaMs = new Date(payload.fecha_llegada).getTime();
    if (llegadaMs <= salidaMs) {
      errores.push('La fecha de llegada debe ser posterior a la fecha de salida.');
    }
  }
  if (!Number.isInteger(payload.capacidad) || payload.capacidad <= 0) {
    errores.push('La capacidad debe ser un entero mayor que cero.');
  }
  if (!Number.isFinite(payload.precio_base) || payload.precio_base < 0) {
    errores.push('El precio base debe ser mayor o igual a cero.');
  }

  return errores;
}

function mostrarErroresFormulario(errores) {
  elErroresForm.innerHTML = `<ul>${errores.map((e) => `<li>${escaparHtml(e)}</li>`).join('')}</ul>`;
  elErroresForm.classList.remove('oculto');
}

formVuelo.addEventListener('submit', async (e) => {
  e.preventDefault();
  elErroresForm.classList.add('oculto');

  const id = document.getElementById('vueloId').value;
  const payload = {
    numero_vuelo: document.getElementById('numero_vuelo').value.trim().toUpperCase(),
    aerolinea: document.getElementById('aerolinea').value.trim(),
    origen: document.getElementById('origen').value.trim().toUpperCase(),
    destino: document.getElementById('destino').value.trim().toUpperCase(),
    fecha_salida: document.getElementById('fecha_salida').value,
    fecha_llegada: document.getElementById('fecha_llegada').value,
    estado: document.getElementById('estado').value,
    capacidad: Number(document.getElementById('capacidad').value),
    precio_base: Number(document.getElementById('precio_base').value),
  };

  const errores = validarFormularioCliente(payload);
  if (errores.length > 0) {
    mostrarErroresFormulario(errores);
    return;
  }

  btnGuardar.disabled = true;
  btnGuardar.textContent = 'Guardando...';

  try {
    const url = id ? `${API_URL}/vuelos/${id}` : `${API_URL}/vuelos`;
    const method = id ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      const lista = Array.isArray(data.detalles) ? data.detalles : [data.error || 'Error al guardar.'];
      mostrarErroresFormulario(lista);
      return;
    }

    cerrarModalVuelo();
    mostrarAlerta(
      id ? `Vuelo ${data.numero_vuelo} actualizado correctamente.` : `Vuelo ${data.numero_vuelo} registrado correctamente.`,
      'exito'
    );
    await Promise.all([cargarVuelos(paginaActual), cargarEstadisticas()]);
  } catch (err) {
    mostrarErroresFormulario(['No se pudo conectar con la API.']);
  } finally {
    btnGuardar.disabled = false;
    btnGuardar.textContent = 'Guardar Vuelo';
  }
});

function abrirModalEliminar(vuelo) {
  vueloAEliminar = vuelo;
  textoEliminar.textContent = `¿Seguro que deseas eliminar el vuelo ${vuelo.numero_vuelo} (${vuelo.origen} → ${vuelo.destino})? Esta acción no se puede deshacer.`;
  modalEliminar.classList.remove('oculto');
}

function cerrarModalEliminar() {
  vueloAEliminar = null;
  modalEliminar.classList.add('oculto');
}

btnConfirmarEliminar.addEventListener('click', async () => {
  if (!vueloAEliminar) return;

  btnConfirmarEliminar.disabled = true;
  btnConfirmarEliminar.textContent = 'Eliminando...';

  try {
    const res = await fetch(`${API_URL}/vuelos/${vueloAEliminar.id}`, {
      method: 'DELETE',
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'No se pudo eliminar el vuelo.');
    }

    const numero = vueloAEliminar.numero_vuelo;
    cerrarModalEliminar();
    mostrarAlerta(`Vuelo ${numero} eliminado correctamente.`, 'exito');
    await Promise.all([cargarVuelos(paginaActual), cargarEstadisticas()]);
  } catch (err) {
    mostrarAlerta(err.message, 'error');
  } finally {
    btnConfirmarEliminar.disabled = false;
    btnConfirmarEliminar.textContent = 'Eliminar';
  }
});


document.getElementById('btnNuevoVuelo').addEventListener('click', () => abrirModalVuelo());
document.getElementById('btnCerrarModal').addEventListener('click', cerrarModalVuelo);
document.getElementById('btnCancelarModal').addEventListener('click', cerrarModalVuelo);

document.getElementById('btnCerrarEliminar').addEventListener('click', cerrarModalEliminar);
document.getElementById('btnCancelarEliminar').addEventListener('click', cerrarModalEliminar);

document.getElementById('formFiltros').addEventListener('submit', (e) => {
  e.preventDefault();
  cargarVuelos(1);
});

document.getElementById('btnLimpiar').addEventListener('click', () => {
  document.getElementById('formFiltros').reset();
  cargarVuelos(1);
});

btnAnterior.addEventListener('click', () => {
  if (paginaActual > 1) cargarVuelos(paginaActual - 1);
});

btnSiguiente.addEventListener('click', () => {
  if (paginaActual < totalPaginas) cargarVuelos(paginaActual + 1);
});

elTabla.addEventListener('click', (e) => {
  const btnEdit = e.target.closest('[data-editar]');
  const btnDel = e.target.closest('[data-eliminar]');

  if (btnEdit) {
    const id = Number(btnEdit.dataset.editar);
    const vuelo = vuelosCargados.find((v) => v.id === id);
    if (vuelo) abrirModalVuelo(vuelo);
  }

  if (btnDel) {
    const id = Number(btnDel.dataset.eliminar);
    const vuelo = vuelosCargados.find((v) => v.id === id);
    if (vuelo) abrirModalEliminar(vuelo);
  }
});

['numero_vuelo', 'origen', 'destino', 'filtroOrigen', 'filtroDestino'].forEach((id) => {
  document.getElementById(id).addEventListener('input', (e) => {
    e.target.value = e.target.value.toUpperCase();
  });
});

Promise.all([cargarVuelos(1), cargarEstadisticas()]);
