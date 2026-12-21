require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');
const vuelosRoutes = require('./routes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    next(err);
  }
});

app.use('/api', vuelosRoutes);

app.use((req, res) => {
  res.status(404).json({
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'El cuerpo de la petición contiene JSON inválido.',
    });
  }

  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      error: 'Ya existe un registro con ese número de vuelo.',
    });
  }

  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return res.status(400).json({
      error: 'Los datos incumplen una restricción de la base de datos.',
    });
  }

  const status = err.status || 500;
  const respuesta = {
    error: status === 500 ? 'Error interno del servidor.' : err.message,
  };

  if (err.detalles) {
    respuesta.detalles = err.detalles;
  }

  if (status === 500) {
    console.error('[ERROR 500]', err);
  }

  return res.status(status).json(respuesta);
});

app.listen(PORT, () => {
  console.log(`API de Registro de Vuelos escuchando en http://localhost:${PORT}`);
});
