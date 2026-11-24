// Reglas de inicio y cierre de sesión (API_CONTRATO.md E-01, E-02, §1.6; RNF §2.1).
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../../config');
const pool = require('../../db/pool');
const { conTransaccion } = require('../../db/transaccion');
const ErrorApi = require('../../errores/errorApi');
const { registrarAuditoria } = require('../../auditoria/registrarAuditoria');
const { almacenSesiones, INACTIVIDAD_MAXIMA_MS } = require('./almacenSesiones');
const repositorio = require('./repositorio');

const INTENTOS_MAXIMOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;

// Mismo mensaje para usuario inexistente, inactivo o contraseña incorrecta.
const MENSAJE_CREDENCIALES = 'Usuario o contraseña incorrectos.';
const MENSAJE_BLOQUEO = 'La cuenta está bloqueada temporalmente por intentos fallidos. Intente nuevamente más tarde.';

// Hash ficticio: se compara aunque el usuario no exista, para que el tiempo de respuesta no lo revele.
const HASH_FICTICIO = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10);

function auditarFalloLogin(usuario, detalle) {
  return registrarAuditoria(pool, {
    usuarioId: usuario?.id ?? null,
    rolId: usuario?.rol_id ?? null,
    operacion: 'iniciar_sesion',
    entidad: 'usuario',
    registroId: usuario?.id ?? null,
    resultado: 'fallo',
    detalle,
  });
}

async function iniciarSesion({ username, password }) {
  const usuario = await repositorio.buscarPorUsername(pool, username);
  const ahora = Date.now();

  // Cuenta bloqueada: no se compara la contraseña ni se suman intentos.
  if (usuario?.bloqueado_hasta && usuario.bloqueado_hasta.getTime() > ahora) {
    await auditarFalloLogin(usuario, 'Cuenta bloqueada');
    throw new ErrorApi('CUENTA_BLOQUEADA', MENSAJE_BLOQUEO, [
      { campo: 'bloqueado_hasta', mensaje: usuario.bloqueado_hasta.toISOString() },
    ]);
  }

  const coincide = await bcrypt.compare(password, usuario?.password_hash ?? HASH_FICTICIO);

  if (!usuario || !usuario.activo || !coincide) {
    let detalle = 'Usuario inexistente';
    if (usuario) {
      const intentos = await repositorio.registrarIntentoFallido(pool, usuario.id, new Date(ahora + BLOQUEO_MS));
      detalle = usuario.activo ? 'Credenciales incorrectas' : 'Usuario inactivo';
      if (intentos >= INTENTOS_MAXIMOS) detalle += '; cuenta bloqueada 15 minutos';
    }
    await auditarFalloLogin(usuario, detalle);
    throw new ErrorApi('CREDENCIALES_INVALIDAS', MENSAJE_CREDENCIALES);
  }

  // Éxito: reinicio de intentos y auditoría en la misma transacción (regla de trabajo 6).
  await conTransaccion(async (cliente) => {
    await repositorio.reiniciarIntentos(cliente, usuario.id);
    await registrarAuditoria(cliente, {
      usuarioId: usuario.id,
      rolId: usuario.rol_id,
      operacion: 'iniciar_sesion',
      entidad: 'usuario',
      registroId: usuario.id,
      resultado: 'exito',
    });
  });

  const jti = crypto.randomUUID();
  const token = jwt.sign(
    { sub: String(usuario.id), rol_id: usuario.rol_id, rol: usuario.rol_nombre },
    config.jwtSecreto,
    { algorithm: 'HS256', expiresIn: config.jwtExpiracion, jwtid: jti },
  );
  almacenSesiones.registrar(jti, { usuarioId: usuario.id, rolId: usuario.rol_id, rol: usuario.rol_nombre });

  // Respuesta armada campo por campo: nunca incluye password_hash, pin_hash ni intentos_fallidos.
  return {
    token,
    // Informativo: la sesión es deslizante y se renueva con cada petición válida.
    expira_en: new Date(Date.now() + INACTIVIDAD_MAXIMA_MS).toISOString(),
    usuario: {
      id: usuario.id,
      nombre_completo: usuario.nombre_completo,
      username: usuario.username,
      rol: { id: usuario.rol_id, nombre: usuario.rol_nombre },
    },
  };
}

async function cerrarSesion(usuarioToken) {
  await registrarAuditoria(pool, {
    usuarioId: usuarioToken.id,
    rolId: usuarioToken.rol_id,
    operacion: 'cerrar_sesion',
    entidad: 'usuario',
    registroId: usuarioToken.id,
    resultado: 'exito',
  });
  almacenSesiones.eliminar(usuarioToken.jti);
}

module.exports = { iniciarSesion, cerrarSesion };
