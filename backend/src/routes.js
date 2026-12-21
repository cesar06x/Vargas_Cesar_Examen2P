const express = require('express');
const pool = require('./db');
const { ESTADOS_VALIDOS, validarVuelo } = require('./validators');

const router = express.Router();

function crearError(status, message, detalles = null) {
  const err = new Error(message);
  err.status = status;
  if (detalles) err.detalles = detalles;
  return err;
}

function parsearId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw crearError(400, 'El ID de vuelo debe ser un número entero positivo.');
  }
  return id;
}

router.get('/estadisticas', async (req, res, next) => {
  try {
    const [[resumen]] = await pool.query(`
      SELECT
        COUNT(*) AS total_vuelos,
        COALESCE(SUM(CASE WHEN estado = 'programado' THEN 1 ELSE 0 END), 0) AS programado,
        COALESCE(SUM(CASE WHEN estado = 'en_vuelo' THEN 1 ELSE 0 END), 0) AS en_vuelo,
        COALESCE(SUM(CASE WHEN estado = 'aterrizado' THEN 1 ELSE 0 END), 0) AS aterrizado,
        COALESCE(SUM(CASE WHEN estado = 'cancelado' THEN 1 ELSE 0 END), 0) AS cancelado,
        COALESCE(SUM(capacidad), 0) AS capacidad_total,
        COALESCE(ROUND(AVG(precio_base), 2), 0) AS precio_promedio,
        COUNT(DISTINCT aerolinea) AS aerolineas_activas
      FROM vuelos
    `);

    const [porAerolinea] = await pool.query(`
      SELECT aerolinea, COUNT(*) AS total
      FROM vuelos
      GROUP BY aerolinea
      ORDER BY total DESC, aerolinea ASC
    `);

    res.json({
      total_vuelos: Number(resumen.total_vuelos),
      por_estado: {
        programado: Number(resumen.programado),
        en_vuelo: Number(resumen.en_vuelo),
        aterrizado: Number(resumen.aterrizado),
        cancelado: Number(resumen.cancelado),
      },
      capacidad_total: Number(resumen.capacidad_total),
      precio_promedio: Number(resumen.precio_promedio),
      aerolineas_activas: Number(resumen.aerolineas_activas),
      por_aerolinea: porAerolinea.map((item) => ({
        aerolinea: item.aerolinea,
        total: Number(item.total),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/vuelos', async (req, res, next) => {
  try {
    const { origen, destino, estado, fecha_desde, fecha_hasta } = req.query;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const condiciones = [];
    const params = [];

    if (origen && origen.trim()) {
      condiciones.push('origen = ?');
      params.push(origen.trim().toUpperCase());
    }

    if (destino && destino.trim()) {
      condiciones.push('destino = ?');
      params.push(destino.trim().toUpperCase());
    }

    if (estado && estado.trim()) {
      const estadoLimpio = estado.trim().toLowerCase();
      if (!ESTADOS_VALIDOS.includes(estadoLimpio)) {
        throw crearError(400, `Filtro estado inválido. Valores permitidos: ${ESTADOS_VALIDOS.join(', ')}.`);
      }
      condiciones.push('estado = ?');
      params.push(estadoLimpio);
    }

    if (fecha_desde && fecha_desde.trim()) {
      const desde = fecha_desde.trim().length === 10
        ? `${fecha_desde.trim()} 00:00:00`
        : fecha_desde.trim().replace('T', ' ');
      condiciones.push('fecha_salida >= ?');
      params.push(desde);
    }

    if (fecha_hasta && fecha_hasta.trim()) {
      const hasta = fecha_hasta.trim().length === 10
        ? `${fecha_hasta.trim()} 23:59:59`
        : fecha_hasta.trim().replace('T', ' ');
      condiciones.push('fecha_salida <= ?');
      params.push(hasta);
    }

    const where = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM vuelos ${where}`,
      params
    );

    const [vuelos] = await pool.query(
      `SELECT * FROM vuelos ${where} ORDER BY fecha_salida ASC, id ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      data: vuelos,
      pagination: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/vuelos/:id', async (req, res, next) => {
  try {
    const id = parsearId(req.params.id);
    const [filas] = await pool.query('SELECT * FROM vuelos WHERE id = ?', [id]);

    if (filas.length === 0) {
      throw crearError(404, `No se encontró un vuelo con ID ${id}.`);
    }

    res.json(filas[0]);
  } catch (err) {
    next(err);
  }
});

router.post('/vuelos', async (req, res, next) => {
  try {
    const { errores, datos } = validarVuelo(req.body);
    if (errores.length > 0) {
      throw crearError(400, 'Los datos del vuelo no son válidos.', errores);
    }

    const [existente] = await pool.query(
      'SELECT id FROM vuelos WHERE numero_vuelo = ?',
      [datos.numero_vuelo]
    );
    if (existente.length > 0) {
      throw crearError(409, `Ya existe un vuelo registrado con el número ${datos.numero_vuelo}.`);
    }

    const [resultado] = await pool.query(
      `INSERT INTO vuelos
        (numero_vuelo, aerolinea, origen, destino, fecha_salida, fecha_llegada, estado, capacidad, precio_base)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        datos.numero_vuelo,
        datos.aerolinea,
        datos.origen,
        datos.destino,
        datos.fecha_salida,
        datos.fecha_llegada,
        datos.estado,
        datos.capacidad,
        datos.precio_base,
      ]
    );

    const [[nuevoVuelo]] = await pool.query('SELECT * FROM vuelos WHERE id = ?', [
      resultado.insertId,
    ]);

    res.status(201).json(nuevoVuelo);
  } catch (err) {
    next(err);
  }
});

router.put('/vuelos/:id', async (req, res, next) => {
  try {
    const id = parsearId(req.params.id);

    const [actual] = await pool.query('SELECT id FROM vuelos WHERE id = ?', [id]);
    if (actual.length === 0) {
      throw crearError(404, `No se encontró un vuelo con ID ${id}.`);
    }

    const { errores, datos } = validarVuelo(req.body);
    if (errores.length > 0) {
      throw crearError(400, 'Los datos del vuelo no son válidos.', errores);
    }

    const [duplicado] = await pool.query(
      'SELECT id FROM vuelos WHERE numero_vuelo = ? AND id <> ?',
      [datos.numero_vuelo, id]
    );
    if (duplicado.length > 0) {
      throw crearError(409, `Ya existe otro vuelo con el número ${datos.numero_vuelo}.`);
    }

    await pool.query(
      `UPDATE vuelos
       SET numero_vuelo = ?, aerolinea = ?, origen = ?, destino = ?,
           fecha_salida = ?, fecha_llegada = ?, estado = ?, capacidad = ?, precio_base = ?
       WHERE id = ?`,
      [
        datos.numero_vuelo,
        datos.aerolinea,
        datos.origen,
        datos.destino,
        datos.fecha_salida,
        datos.fecha_llegada,
        datos.estado,
        datos.capacidad,
        datos.precio_base,
        id,
      ]
    );

    const [[actualizado]] = await pool.query('SELECT * FROM vuelos WHERE id = ?', [id]);
    res.json(actualizado);
  } catch (err) {
    next(err);
  }
});

  router.delete('/vuelos/:id', async (req, res, next) => {
  try {
    const id = parsearId(req.params.id);
    const [resultado] = await pool.query('DELETE FROM vuelos WHERE id = ?', [id]);

    if (resultado.affectedRows === 0) {
      throw crearError(404, `No se encontró un vuelo con ID ${id}.`);
    }

    res.json({ mensaje: 'Vuelo eliminado correctamente.', id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
