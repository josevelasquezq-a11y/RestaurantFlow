// Ejecuta una operación dentro de una transacción con un mismo cliente (RNF-06, regla de trabajo 6).
// Uso: await conTransaccion(async (cliente) => { await cliente.query('...', [valor]); });
const pool = require('./pool');

async function conTransaccion(operacion) {
  const cliente = await pool.connect();
  let errorAlDeshacer;
  try {
    await cliente.query('BEGIN');
    const resultado = await operacion(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    try {
      await cliente.query('ROLLBACK');
    } catch (errorRollback) {
      // Si ni siquiera se pudo deshacer, la conexión se descarta en lugar de devolverla al pool.
      errorAlDeshacer = errorRollback;
    }
    throw error;
  } finally {
    cliente.release(errorAlDeshacer);
  }
}

module.exports = { conTransaccion };
