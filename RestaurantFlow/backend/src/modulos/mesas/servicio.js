// Reglas del módulo mesas (proceso 2). Primer corte: solo la consulta E-07.
const pool = require('../../db/pool');
const repositorio = require('./repositorio');

async function listarMesas({ estado }) {
  const filas = await repositorio.listarMesas(pool, { estados: estado });
  return filas.map((fila) => ({
    id: fila.id,
    numero: fila.numero,
    capacidad: fila.capacidad,
    estado: fila.estado,
    pedido_abierto_id: fila.pedido_abierto_id,
    reserva_proxima: fila.reserva_id
      ? { id: fila.reserva_id, hora: fila.reserva_hora, nombre_cliente: fila.reserva_cliente }
      : null,
  }));
}

module.exports = { listarMesas };
