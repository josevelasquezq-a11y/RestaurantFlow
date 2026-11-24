// Crea la aplicación Express. Se exporta sin levantar el servidor para que Supertest la use.
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const pool = require('./db/pool');
const ErrorApi = require('./errores/errorApi');
const { rutaNoEncontrada, manejadorErrores } = require('./errores/manejadorErrores');
const rutasSesion = require('./modulos/sesion/rutas');
const rutasMesas = require('./modulos/mesas/rutas');
const rutasPedidos = require('./modulos/pedidos/rutas');

const app = express();

// Encabezados de seguridad HTTP.
app.use(helmet());

// CORS solo para el origen de CORS_ORIGIN (regla de seguridad 20).
// Con otro origen no se envía Access-Control-Allow-Origin.
app.use(cors({
  origin: (origen, callback) => callback(null, origen === config.origenCors),
}));

app.use(express.json());

// Endpoint técnico pedido por el Laboratorio 14; no forma parte de API_CONTRATO.md.
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
  } catch (error) {
    console.error(`Health: la base de datos no respondió (código ${error.code ?? 'sin código'}).`);
    throw new ErrorApi('ERROR_INTERNO', 'El servidor no pudo conectarse con la base de datos.');
  }
  res.json({ estado: 'ok', base_datos: 'ok' });
});

// Módulo sesion: E-01 y E-02.
app.use('/api/auth', rutasSesion);

// Módulo mesas (primer corte): E-07.
app.use('/api/mesas', rutasMesas);

// Módulo pedidos (primer corte, sin PIN): E-10 a E-15 y E-18.
app.use('/api', rutasPedidos);

app.use(rutaNoEncontrada);
app.use(manejadorErrores);

module.exports = app;
