/**
 * Servicio de turnos de caja (proceso 7)
 * E-36 GET /turnos-caja · E-37 GET /turnos-caja/{id} · E-38 POST /turnos-caja
 * E-39 POST /turnos-caja/{id}/arqueos (cierre ciego) · E-40 PATCH /turnos-caja/{id} (conciliar)
 */
import { api } from "../api/cliente.js";
import { rolActual } from "../api/sesion.js";
import { ahoraISO, auditar, errorApi, exigirRol, hoyISO, indexar, redondear, validar, usuarioSimulado } from "../simulacion/servidor.js";

const METODOS = ["efectivo", "tarjeta", "transferencia_qr"];
const TURNOS = ["manana", "tarde", "noche"];

const esAdmin = () => rolActual() === "administrador";

// SIMULACIÓN: reemplazar en el Laboratorio 5. El cajero solo ve sus propios turnos.
function exigirPropio(turno) {
  if (!esAdmin() && String(turno.cajero_id) !== String(usuarioSimulado().id)) { // SIMULACIÓN: usuario de JSON Server (D2)
    throw errorApi(403, "ACCESO_DENEGADO", "Solo puede consultar sus propios turnos.");
  }
}

/**
 * SIMULACIÓN: reemplazar en el Laboratorio 5. Visibilidad del cierre ciego (D-31).
 * Con el backend real, el servidor NO envía monto_esperado al cajero. JSON Server sí
 * lo envía, por lo que aquí se elimina antes de entregarlo a la pantalla.
 */
function aplicarVisibilidad(turno, pagos) {
  const abierto = turno.estado === "abierto";
  const resumen = METODOS.map(m => {
    const lista = pagos.filter(p => p.metodo === m);
    return { metodo_pago: m, cantidad_pagos: lista.length, total: redondear(lista.reduce((s, p) => s + p.monto + (p.propina || 0), 0)) };
  });
  const arqueos = (turno.arqueos || []).map(a => {
    const base = { metodo_pago: a.metodo_pago, monto_declarado: a.monto_declarado,
                   diferencia: redondear(a.monto_declarado - a.monto_esperado) };
    return esAdmin() ? { ...base, monto_esperado: a.monto_esperado } : base;
  });
  const vista = { ...turno, pagos, arqueos };
  if (esAdmin() || !abierto) vista.resumen_por_metodo = resumen;
  return vista;
}

export async function listar({ estado, fecha, cajero_id } = {}) {
  exigirRol("administrador", "cajero"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const filtroCajero = esAdmin() ? cajero_id : usuarioSimulado().id; // SIMULACIÓN: usuario de JSON Server (D2)
  const [turnos, usuarios] = await Promise.all([
    api.get("/turnos-caja", { estado, fecha, cajero_id: filtroCajero }), api.get("/usuarios"),
  ]);
  const usu = indexar(usuarios);
  return turnos
    .map(({ arqueos, ...t }) => ({ ...t, cajero_nombre: usu.get(String(t.cajero_id))?.nombre_completo }))
    .sort((a, b) => b.abierto_en.localeCompare(a.abierto_en));
}

export async function obtener(id) {
  exigirRol("administrador", "cajero"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const [turno, pagos, usuarios] = await Promise.all([
    api.get(`/turnos-caja/${id}`), api.get("/pagos", { turno_caja_id: id }), api.get("/usuarios"),
  ]);
  exigirPropio(turno);
  const usu = indexar(usuarios);
  return aplicarVisibilidad({
    ...turno,
    cajero_nombre: usu.get(String(turno.cajero_id))?.nombre_completo,
    conciliado_por_nombre: usu.get(String(turno.conciliado_por_id))?.nombre_completo ?? null,
  }, pagos.sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora)));
}

/** E-38: abre un turno con su fondo inicial. Fecha y cajero los asigna el servidor. */
export async function abrir({ turno, fondo_inicial }) {
  exigirRol("administrador", "cajero"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  validar([
    !TURNOS.includes(turno) && { campo: "turno", mensaje: "Seleccione el turno" },
    !(fondo_inicial >= 0) && { campo: "fondo_inicial", mensaje: "Ingrese el fondo inicial (0 o más)" },
  ]);
  const yo = usuarioSimulado(); // SIMULACIÓN: usuario de JSON Server (D2)
  const fecha = hoyISO();
  const propios = await api.get("/turnos-caja", { cajero_id: yo.id });
  if (propios.some(t => t.estado === "abierto")) {
    throw errorApi(409, "TURNO_YA_ABIERTO", "Ya tiene un turno abierto. Ciérrelo antes de abrir otro.");
  }
  if (propios.some(t => t.fecha === fecha && t.turno === turno)) {
    throw errorApi(409, "TURNO_DUPLICADO", "Ya registró ese turno en la fecha de hoy.", [{ campo: "turno", mensaje: "Turno ya registrado hoy" }]);
  }
  const nuevo = await api.post("/turnos-caja", {
    cajero_id: yo.id, fecha, turno, fondo_inicial: redondear(fondo_inicial), estado: "abierto",
    abierto_en: ahoraISO(), cerrado_en: null, conciliado_por_id: null, conciliado_en: null,
    observacion_conciliacion: null, arqueos: [],
  });
  await auditar({ operacion: "abrir_caja", entidad: "turno_caja", registro_id: nuevo.id,
                  detalle: `Turno ${turno}, fondo S/ ${Number(fondo_inicial).toFixed(2)}` });
  return obtener(nuevo.id);
}

/** E-39: cierre ciego. Calcula y congela el esperado; el cajero no lo ve (RF-22, D-20, D-31). */
export async function cerrar(id, arqueos) {
  exigirRol("administrador", "cajero"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const metodos = (arqueos || []).map(a => a.metodo_pago);
  validar([
    (metodos.length !== 3 || !METODOS.every(m => metodos.includes(m))) &&
      { campo: "arqueos", mensaje: "Declare los tres métodos de pago" },
    ...(arqueos || []).map(a => !(a.monto_declarado >= 0) && { campo: a.metodo_pago, mensaje: "Ingrese un monto (0 o más)" }),
  ]);
  const [turno, pagos] = await Promise.all([api.get(`/turnos-caja/${id}`), api.get("/pagos", { turno_caja_id: id })]);
  if (String(turno.cajero_id) !== String(usuarioSimulado().id)) { // SIMULACIÓN: usuario de JSON Server (D2)
    throw errorApi(403, "ACCESO_DENEGADO", "Solo el cajero dueño del turno puede cerrarlo.");
  }
  if (turno.estado !== "abierto") throw errorApi(409, "TURNO_NO_ABIERTO", "Este turno ya fue cerrado.");

  // SIMULACIÓN: reemplazar en el Laboratorio 5. Monto esperado por método (D-20).
  const congelados = METODOS.map(m => {
    const declarado = redondear(arqueos.find(a => a.metodo_pago === m).monto_declarado);
    const suma = pagos.filter(p => p.metodo === m).reduce((s, p) => s + p.monto + (p.propina || 0), 0);
    const esperado = redondear(suma + (m === "efectivo" ? turno.fondo_inicial : 0));
    return { metodo_pago: m, monto_declarado: declarado, monto_esperado: esperado };
  });
  const cuadra = congelados.every(a => Math.abs(a.monto_declarado - a.monto_esperado) < 0.005);
  await api.patch(`/turnos-caja/${id}`, {
    arqueos: congelados, estado: cuadra ? "cuadrado" : "observado", cerrado_en: ahoraISO(),
  });
  await auditar({ operacion: "cerrar_caja", entidad: "turno_caja", registro_id: id,
                  detalle: cuadra ? "Caja cuadrada" : "Caja observada" });
  const vista = await obtener(id);
  vista.mensaje = cuadra ? "La caja quedó cuadrada." : "La caja quedó observada. Un administrador debe revisar la diferencia.";
  return vista;
}

/** E-40: el administrador concilia un turno observado (RF-23). */
export async function conciliar(id, { observacion_conciliacion }) {
  exigirRol("administrador"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const obs = (observacion_conciliacion || "").trim();
  validar([(obs.length < 5 || obs.length > 300) && { campo: "observacion_conciliacion", mensaje: "Explique la conciliación (5 a 300 caracteres)" }]);
  const turno = await api.get(`/turnos-caja/${id}`);
  if (turno.estado !== "observado") throw errorApi(409, "TRANSICION_INVALIDA", "Solo se concilia un turno observado.");
  await api.patch(`/turnos-caja/${id}`, {
    estado: "conciliado", conciliado_por_id: usuarioSimulado().id, /* SIMULACIÓN: usuario de JSON Server (D2) */ conciliado_en: ahoraISO(), observacion_conciliacion: obs,
  });
  await auditar({ operacion: "conciliar_caja", entidad: "turno_caja", registro_id: id, detalle: obs });
  return obtener(id);
}
