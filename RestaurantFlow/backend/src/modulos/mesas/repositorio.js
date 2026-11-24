// Consultas SQL del módulo mesas. Todas parametrizadas (regla de seguridad 18).

// E-07: mesas con su pedido abierto y su reserva próxima.
// reserva_proxima = la reserva confirmada más cercana de la mesa cuya fecha y hora (hora de Lima)
// sea igual o posterior a ahora menos 15 minutos de tolerancia (RF-28).
async function listarMesas(ejecutor, { estados }) {
  const { rows } = await ejecutor.query(
    `SELECT m.id, m.numero, m.capacidad, m.estado,
            p.id AS pedido_abierto_id,
            r.id AS reserva_id, to_char(r.hora, 'HH24:MI') AS reserva_hora, r.nombre_cliente AS reserva_cliente
       FROM mesa m
       LEFT JOIN pedido p ON p.mesa_id = m.id AND p.estado = 'abierto'
       LEFT JOIN LATERAL (
              SELECT re.id, re.hora, re.nombre_cliente
                FROM reserva re
               WHERE re.mesa_id = m.id
                 AND re.estado = 'confirmada'
                 AND (re.fecha + re.hora) >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima') - INTERVAL '15 minutes'
               ORDER BY re.fecha, re.hora
               LIMIT 1
            ) r ON TRUE
      WHERE ($1::text[] IS NULL OR m.estado = ANY($1::text[]))
      ORDER BY m.numero`,
    [estados ?? null],
  );
  return rows;
}

module.exports = { listarMesas };
