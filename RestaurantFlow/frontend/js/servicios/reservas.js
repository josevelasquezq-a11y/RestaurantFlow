/**
 * Servicio de reservas (proceso 8) · Roles: Administrador, Mesero
 * E-41 GET /reservas · E-42 POST /reservas
 * PATCH /reservas/{id}: E-43 asignar mesa · E-44 check-in · E-45 cancelar · E-46 No Show
 */
import { api } from "../api/cliente.js";
import { ahoraISO, auditar, errorApi, exigirRol, hoyISO, indexar, TOLERANCIA_NO_SHOW_MIN, validar, usuarioSimulado } from "../simulacion/servidor.js";

const ROLES = ["administrador", "mesero"];

async function enriquecer(lista) {
  const [mesas, usuarios] = await Promise.all([api.get("/mesas"), api.get("/usuarios")]);
  const mes = indexar(mesas), usu = indexar(usuarios);
  return lista.map(r => ({
    ...r,
    mesa_numero: mes.get(String(r.mesa_id))?.numero ?? null,
    registrado_por_nombre: usu.get(String(r.registrado_por_id))?.nombre_completo,
  }));
}

// SIMULACIÓN: reemplazar en el Laboratorio 5 (reglas RF-24: duplicado y capacidad).
async function validarMesa(mesa_id, fecha, hora, numero_personas, excluirId = null) {
  if (!mesa_id) return;
  const mesa = await api.get(`/mesas/${mesa_id}`);
  if (numero_personas > mesa.capacidad) {
    throw errorApi(409, "CAPACIDAD_EXCEDIDA", `La mesa ${mesa.numero} es para ${mesa.capacidad} personas.`,
                   [{ campo: "mesa_id", mensaje: "Capacidad insuficiente" }]);
  }
  const ocupadas = await api.get("/reservas", { mesa_id, fecha, estado: "confirmada" });
  if (ocupadas.some(r => r.hora === hora && String(r.id) !== String(excluirId))) {
    throw errorApi(409, "RESERVA_CONFLICTO", `La mesa ${mesa.numero} ya tiene una reserva confirmada el ${fecha} a las ${hora}.`,
                   [{ campo: "hora", mensaje: "Horario no disponible para la mesa seleccionada" }]);
  }
}

export async function listar({ fecha, desde, estado } = {}) {
  exigirRol(...ROLES); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const reservas = await api.get("/reservas", { fecha, estado });
  return (await enriquecer(reservas.filter(r => !desde || r.fecha >= desde)))
    .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
}

export async function crear({ nombre_cliente, telefono_cliente, numero_personas, fecha, hora, mesa_id }) {
  exigirRol(...ROLES); // SIMULACIÓN: reemplazar en el Laboratorio 5
  validar([
    ((nombre_cliente || "").trim().length < 3) && { campo: "nombre_cliente", mensaje: "Ingrese de 3 a 100 caracteres" },
    !/^[0-9 -]{7,15}$/.test(telefono_cliente || "") && { campo: "telefono_cliente", mensaje: "De 7 a 15 caracteres: dígitos, espacios o guiones" },
    !(Number.isInteger(numero_personas) && numero_personas >= 1) && { campo: "numero_personas", mensaje: "Ingrese 1 o más personas" },
    !fecha && { campo: "fecha", mensaje: "Ingrese la fecha" },
    fecha && fecha < hoyISO() && { campo: "fecha", mensaje: "La fecha no puede ser anterior a hoy" },
    !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(hora || "") && { campo: "hora", mensaje: "Ingrese la hora (HH:MM)" },
  ]);
  await validarMesa(mesa_id || null, fecha, hora, numero_personas);
  const reserva = await api.post("/reservas", {
    nombre_cliente: nombre_cliente.trim(), telefono_cliente: telefono_cliente.trim(), numero_personas, fecha, hora,
    mesa_id: mesa_id || null, estado: "confirmada", registrado_por_id: usuarioSimulado().id, /* SIMULACIÓN: usuario de JSON Server (D2) */ checkin_en: null, creado_en: ahoraISO(),
  });
  await auditar({ operacion: "crear_reserva", entidad: "reserva", registro_id: reserva.id,
                  detalle: `${fecha} ${hora}, ${numero_personas} personas` });
  return (await enriquecer([reserva]))[0];
}

async function cargarConfirmada(id) {
  const reserva = await api.get(`/reservas/${id}`);
  if (reserva.estado !== "confirmada") {
    throw errorApi(409, "TRANSICION_INVALIDA", `La reserva ya está ${reserva.estado.replace("_", " ")}.`);
  }
  return reserva;
}

// Libera la mesa si estaba reservada (D-22, RF-28).
async function liberarSiReservada(mesa_id) {
  if (!mesa_id) return;
  const mesa = await api.get(`/mesas/${mesa_id}`);
  if (mesa.estado === "reservada") await api.patch(`/mesas/${mesa_id}`, { estado: "libre" });
}

/** E-43: asignar o cambiar la mesa de una reserva confirmada (RF-25). */
export async function asignarMesa(id, mesa_id) {
  exigirRol(...ROLES); // SIMULACIÓN: reemplazar en el Laboratorio 5
  validar([!mesa_id && { campo: "mesa_id", mensaje: "Seleccione una mesa" }]);
  const reserva = await cargarConfirmada(id);
  await validarMesa(mesa_id, reserva.fecha, reserva.hora, reserva.numero_personas, id);
  if (reserva.mesa_id && String(reserva.mesa_id) !== String(mesa_id)) await liberarSiReservada(reserva.mesa_id);
  const actualizada = await api.patch(`/reservas/${id}`, { mesa_id });
  await auditar({ operacion: "asignar_mesa", entidad: "reserva", registro_id: id });
  return (await enriquecer([actualizada]))[0];
}

/** E-44: check-in; la mesa pasa a ocupada (RF-27). */
export async function checkin(id) {
  exigirRol(...ROLES); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const reserva = await cargarConfirmada(id);
  if (!reserva.mesa_id) throw errorApi(409, "RESERVA_SIN_MESA", "Asigne una mesa a la reserva antes del check-in.");
  const mesa = await api.get(`/mesas/${reserva.mesa_id}`);
  if (mesa.estado === "ocupada") {
    throw errorApi(409, "MESA_NO_DISPONIBLE", `La mesa ${mesa.numero} está ocupada por otro grupo. Asigne otra mesa.`);
  }
  await api.patch(`/mesas/${mesa.id}`, { estado: "ocupada" });
  const actualizada = await api.patch(`/reservas/${id}`, { estado: "atendida", checkin_en: ahoraISO() });
  await auditar({ operacion: "checkin_reserva", entidad: "reserva", registro_id: id });
  return (await enriquecer([actualizada]))[0];
}

/** E-45: el cliente avisó que no vendrá (D-22). */
export async function cancelar(id) {
  exigirRol(...ROLES); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const reserva = await cargarConfirmada(id);
  await liberarSiReservada(reserva.mesa_id);
  const actualizada = await api.patch(`/reservas/${id}`, { estado: "cancelada" });
  await auditar({ operacion: "cancelar_reserva", entidad: "reserva", registro_id: id });
  return (await enriquecer([actualizada]))[0];
}

/** E-46: No Show manual, solo pasados 15 minutos de la hora (RF-28, D-30). */
export async function marcarNoShow(id) {
  exigirRol(...ROLES); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const reserva = await cargarConfirmada(id);
  const limite = new Date(`${reserva.fecha}T${reserva.hora}:00-05:00`).getTime() + TOLERANCIA_NO_SHOW_MIN * 60000;
  if (Date.now() < limite) {
    throw errorApi(409, "TOLERANCIA_NO_CUMPLIDA",
      `Aún no pasan los ${TOLERANCIA_NO_SHOW_MIN} minutos de tolerancia desde las ${reserva.hora} del ${reserva.fecha}.`);
  }
  await liberarSiReservada(reserva.mesa_id);
  const actualizada = await api.patch(`/reservas/${id}`, { estado: "no_show" });
  await auditar({ operacion: "no_show_reserva", entidad: "reserva", registro_id: id });
  return (await enriquecer([actualizada]))[0];
}
