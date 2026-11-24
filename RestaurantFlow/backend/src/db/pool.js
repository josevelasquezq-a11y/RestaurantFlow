// Pool de conexiones de PostgreSQL: proyecto_db en desarrollo, proyecto_db_test en las pruebas.
const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool({
  connectionString: config.urlBaseDatos,
  // Evita que una petición quede esperando indefinidamente si la base no responde.
  connectionTimeoutMillis: 5000,
});

// Error en una conexión inactiva (por ejemplo, la base se reinició). Solo se registra el código.
pool.on('error', (error) => {
  console.error(`PostgreSQL: error en una conexión inactiva (código ${error.code ?? 'sin código'}).`);
});

module.exports = pool;
