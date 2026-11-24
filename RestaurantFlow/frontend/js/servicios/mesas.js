/**
 * Servicio de mesas · Roles: Administrador, Mesero.
 * Backend real: E-07 GET /mesas (con pedido_abierto_id y reserva_proxima calculados por el servidor).
 * Pendientes (simulados): E-08/E-09 PATCH /mesas/{id}, sin uso desde la interfaz.
 */
import { api, apiBackend } from "../api/cliente.js";
import { auditar, errorApi, exigirRol, hoyISO } from "../simulacion/servidor.js";

/** E-07: mesas con su estado. estado puede ser un valor o una lista. */
export async function listar({ estado } = {}) {
  return apiBackend.get("/mesas", { estado });
}

/**
 * SIMULACIÓN: reemplazar en el Laboratorio 5. Mesas de JSON Server para la pantalla de Reservas
 * (proceso 8, aún simulado), que debe trabajar con los ids de mesa de la simulación (D3).
 */
export async function listarSimulado({ estado } = {}) {
  exigirRol("administrador", "mesero");
  const [mesas, pedidos, reservas] = await Promise.all([
    api.get("/mesas", { estado }),
    api.get("/pedidos", { estado: "abierto" }),
    api.get("/reservas", { estado: "confirmada" }),
  ]);
  const hoy = hoyISO();
  return mesas
    .map(m => {
      const pedido = pedidos.find(p => String(p.mesa_id) === String(m.id));
      // La próxima reserva confirmada; si todas ya pasaron (datos de prueba), la más reciente
      const propias = reservas.filter(r => String(r.mesa_id) === String(m.id))
        .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
      const reserva = propias.find(r => r.fecha >= hoy) || propias[propias.length - 1];
      return {
        ...m,
        pedido_abierto_id: pedido?.id ?? null,
        reserva_proxima: reserva ? { id: reserva.id, fecha: reserva.fecha, hora: reserva.hora, nombre_cliente: reserva.nombre_cliente } : null,
      };
    })
    .sort((a, b) => a.numero - b.numero);
}

/**
 * E-08 asignar (estado "ocupada") · E-09 liberar sin consumo (estado "libre")
 * SIMULACIÓN: reemplazar en el Laboratorio 5. La pantalla de Mesas deshabilita estas acciones
 * hasta que el backend las implemente.
 */
export async function cambiarEstado(id, estado) {
  exigirRol("administrador", "mesero");
  const mesa = await api.get(`/mesas/${id}`);

  if (estado === "ocupada") {
    if (mesa.estado === "reservada") {
      throw errorApi(409, "MESA_RESERVADA", `La mesa ${mesa.numero} está reservada. Registre el check-in de la reserva.`);
    }
    if (mesa.estado !== "libre") {
      throw errorApi(409, "MESA_NO_DISPONIBLE", `La mesa ${mesa.numero} no está libre.`);
    }
  } else if (estado === "libre") {
    const abiertos = await api.get("/pedidos", { mesa_id: id, estado: "abierto" });
    if (abiertos.length) {
      throw errorApi(409, "MESA_CON_PEDIDO", `La mesa ${mesa.numero} tiene un pedido abierto. Se libera sola al pagar la cuenta.`);
    }
    if (mesa.estado !== "ocupada") {
      throw errorApi(409, "TRANSICION_INVALIDA", `La mesa ${mesa.numero} no está ocupada.`);
    }
  } else {
    throw errorApi(409, "TRANSICION_INVALIDA", "El estado 'reservada' solo lo asigna el sistema (RF-26).");
  }

  const actualizada = await api.patch(`/mesas/${id}`, { estado });
  await auditar({ operacion: estado === "ocupada" ? "asignar_mesa" : "liberar_mesa", entidad: "mesa", registro_id: id });
  return actualizada;
}
