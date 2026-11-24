// Almacén en memoria de las sesiones activas (opción A, RNF §2.1, D-16).
// Guarda el identificador del token (jti), nunca el token. Cada petición válida renueva
// la última actividad; tras 30 minutos sin actividad la sesión caduca.
// Límites: al reiniciar el backend se cierran todas las sesiones y requiere un solo proceso de Node.

const INACTIVIDAD_MAXIMA_MS = 30 * 60 * 1000;
const INTERVALO_LIMPIEZA_MS = 5 * 60 * 1000;

function crearAlmacenSesiones({ reloj = () => Date.now() } = {}) {
  const sesiones = new Map();

  function estaInactiva(sesion) {
    return reloj() - sesion.ultimaActividad > INACTIVIDAD_MAXIMA_MS;
  }

  function registrar(jti, { usuarioId, rolId, rol }) {
    sesiones.set(jti, { usuarioId, rolId, rol, ultimaActividad: reloj() });
  }

  // Devuelve la sesión y renueva su actividad, o null si no existe o caducó por inactividad.
  function usar(jti) {
    const sesion = sesiones.get(jti);
    if (!sesion) return null;
    if (estaInactiva(sesion)) {
      sesiones.delete(jti);
      return null;
    }
    sesion.ultimaActividad = reloj();
    return sesion;
  }

  function eliminar(jti) {
    return sesiones.delete(jti);
  }

  // Para el futuro módulo usuarios: al desactivar un usuario o cambiarle el rol.
  function eliminarDeUsuario(usuarioId) {
    for (const [jti, sesion] of sesiones) {
      if (sesion.usuarioId === usuarioId) sesiones.delete(jti);
    }
  }

  function limpiarInactivas() {
    for (const [jti, sesion] of sesiones) {
      if (estaInactiva(sesion)) sesiones.delete(jti);
    }
  }

  function vaciar() {
    sesiones.clear();
  }

  return { registrar, usar, eliminar, eliminarDeUsuario, limpiarInactivas, vaciar };
}

const almacenSesiones = crearAlmacenSesiones();

// Limpieza periódica; unref() evita que el temporizador mantenga vivo el proceso (o Jest).
setInterval(() => almacenSesiones.limpiarInactivas(), INTERVALO_LIMPIEZA_MS).unref();

module.exports = { almacenSesiones, crearAlmacenSesiones, INACTIVIDAD_MAXIMA_MS };
