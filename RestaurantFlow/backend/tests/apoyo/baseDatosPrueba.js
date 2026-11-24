// Ayudantes de las pruebas sobre proyecto_db_test (la base se recarga una vez por `npm test`).
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const { almacenSesiones } = require('../../src/modulos/sesion/almacenSesiones');
const prepararBaseDatosPrueba = require('./prepararBaseDatosPrueba');

const CONTRASENA_PRUEBA = 'Resto2026';

// Recarga proyecto_db_test con schema.sql y seed.sql, con las mismas protecciones del globalSetup.
// La usan las pruebas que modifican pedidos y mesas, para empezar siempre desde el seed.
async function recargarBaseDatos() {
  await prepararBaseDatosPrueba();
}

// Consulta directa a proyecto_db_test para preparar datos o comprobar resultados.
async function consultar(sql, parametros = []) {
  const { rows } = await pool.query(sql, parametros);
  return rows;
}

// El seed no tiene productos inactivos: se desactiva uno solo en la base de pruebas.
async function desactivarProducto(productoId) {
  await pool.query('UPDATE producto SET activo = FALSE WHERE id = $1', [productoId]);
}

// Deja a todos los usuarios sin intentos fallidos ni bloqueo, y sin sesiones activas.
async function reiniciarEstado() {
  await pool.query('UPDATE usuario SET intentos_fallidos = 0, bloqueado_hasta = NULL');
  almacenSesiones.vaciar();
}

// Simula que el bloqueo de 15 minutos ya venció, sin esperar.
async function vencerBloqueo(username) {
  await pool.query(
    "UPDATE usuario SET bloqueado_hasta = CURRENT_TIMESTAMP - INTERVAL '1 minute' WHERE username = $1",
    [username],
  );
}

async function leerUsuario(username) {
  const { rows } = await pool.query(
    'SELECT id, intentos_fallidos, bloqueado_hasta FROM usuario WHERE username = $1',
    [username],
  );
  return rows[0];
}

async function ultimoIdAuditoria() {
  const { rows } = await pool.query('SELECT COALESCE(MAX(id), 0) AS id FROM auditoria');
  return rows[0].id;
}

async function auditoriaDesde(id) {
  const { rows } = await pool.query('SELECT * FROM auditoria WHERE id > $1 ORDER BY id', [id]);
  return rows;
}

async function iniciarSesion(username, password = CONTRASENA_PRUEBA) {
  return request(app).post('/api/auth/login').send({ username, password });
}

async function obtenerToken(username) {
  const respuesta = await iniciarSesion(username);
  if (respuesta.status !== 200) {
    throw new Error(`No se pudo iniciar sesión con ${username} (estado ${respuesta.status}).`);
  }
  return respuesta.body.token;
}

module.exports = {
  CONTRASENA_PRUEBA,
  recargarBaseDatos,
  consultar,
  desactivarProducto,
  reiniciarEstado,
  vencerBloqueo,
  leerUsuario,
  ultimoIdAuditoria,
  auditoriaDesde,
  iniciarSesion,
  obtenerToken,
};
