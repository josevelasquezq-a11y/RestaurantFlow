// Registra un evento en la tabla auditoria (RNF §2.3, API_CONTRATO.md §6).
// `ejecutor` es el cliente de la transacción en curso (para que el registro de éxito sea atómico
// con la operación) o el pool (para los fallos, que deben quedar aunque la operación no ocurra).
// La fecha y hora la pone la base de datos (DEFAULT CURRENT_TIMESTAMP).
// Prohibido pasar contraseñas, PIN, tokens o datos de tarjetas en `detalle`.

async function registrarAuditoria(ejecutor, {
  usuarioId = null,
  rolId = null,
  operacion,
  entidad = null,
  registroId = null,
  resultado,
  autorizadoPorId = null,
  detalle = null,
}) {
  await ejecutor.query(
    `INSERT INTO auditoria (usuario_id, rol_id, operacion, entidad, registro_id, resultado, autorizado_por_id, detalle)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [usuarioId, rolId, operacion, entidad, registroId, resultado, autorizadoPorId, detalle],
  );
}

module.exports = { registrarAuditoria };
