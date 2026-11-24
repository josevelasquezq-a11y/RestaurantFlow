// Consultas SQL del módulo sesion. Todas parametrizadas (regla de seguridad 18).
// password_hash solo se lee para compararlo; nunca sale de la capa de servicio.

async function buscarPorUsername(ejecutor, username) {
  const { rows } = await ejecutor.query(
    `SELECT u.id, u.nombre_completo, u.username, u.password_hash, u.activo,
            u.intentos_fallidos, u.bloqueado_hasta, r.id AS rol_id, r.nombre AS rol_nombre
       FROM usuario u
       JOIN rol r ON r.id = u.rol_id
      WHERE u.username = $1`,
    [username],
  );
  return rows[0] ?? null;
}

// Suma un intento fallido de forma atómica. Si el bloqueo anterior ya venció, empieza de nuevo en 1.
// Al llegar a 5 intentos fija bloqueado_hasta (RNF §2.1). Devuelve el nuevo número de intentos.
async function registrarIntentoFallido(ejecutor, usuarioId, bloqueadoHasta) {
  const { rows } = await ejecutor.query(
    `UPDATE usuario
        SET intentos_fallidos = CASE WHEN bloqueado_hasta IS NOT NULL THEN 1 ELSE intentos_fallidos + 1 END,
            bloqueado_hasta   = CASE WHEN bloqueado_hasta IS NULL AND intentos_fallidos + 1 >= 5
                                     THEN $2::timestamptz ELSE NULL END
      WHERE id = $1
      RETURNING intentos_fallidos`,
    [usuarioId, bloqueadoHasta],
  );
  return rows[0].intentos_fallidos;
}

async function reiniciarIntentos(ejecutor, usuarioId) {
  await ejecutor.query(
    'UPDATE usuario SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = $1',
    [usuarioId],
  );
}

module.exports = { buscarPorUsername, registrarIntentoFallido, reiniciarIntentos };
