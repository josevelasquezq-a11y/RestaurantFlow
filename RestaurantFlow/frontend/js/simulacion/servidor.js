/**
 * SIMULACIÓN: reemplazar en el Laboratorio 5.
 *
 * JSON Server solo guarda y devuelve datos: no autentica, no autoriza y no valida
 * reglas de negocio. Este archivo reúne la lógica que en el Laboratorio 5 hará el
 * backend real, para que los servicios devuelvan los mismos errores del contrato
 * (API_CONTRATO §2.3). Cuando exista el backend, esta carpeta se elimina.
 */
import { api, ApiError } from "../api/cliente.js";
import { usuarioActual, rolActual } from "../api/sesion.js";

// SIMULACIÓN: reemplazar en el Laboratorio 5. PIN de prueba del seed.sql. db.json no guarda PIN ni contraseñas;
// en el Laboratorio 5 el backend compara el PIN con usuario.pin_hash.
const PINES_PRUEBA = { admin: "1234", cajero1: "5678", cajero2: "2468" };

export const TOLERANCIA_NO_SHOW_MIN = 15;

// SIMULACIÓN: reemplazar en el Laboratorio 5. El usuario de la sesión viene del backend real (id numérico),
// pero db.json usa otros ids ("usr-4"). Los procesos simulados usan el usuario de JSON Server con el mismo
// username, para que sus filtros por propietario y los registros que crean sigan funcionando.
let usuarioSimuladoCache = null;

/** Busca en JSON Server el usuario con el mismo username que el usuario real. No lanza errores. */
export async function prepararUsuarioSimulado() {
  const real = usuarioActual();
  usuarioSimuladoCache = null;
  if (!real) return;
  try {
    const [encontrados, roles] = await Promise.all([api.get("/usuarios", { username: real.username }), api.get("/roles")]);
    const u = encontrados.find(x => x.username === real.username);
    if (!u) return;
    const rol = roles.find(r => String(r.id) === String(u.rol_id));
    usuarioSimuladoCache = {
      id: u.id,
      nombre_completo: u.nombre_completo,
      username: u.username,
      rol: { id: u.rol_id, nombre: rol?.nombre ?? real.rol.nombre },
    };
  } catch {
    // JSON Server no responde: las pantallas simuladas mostrarán su propio error de conexión.
  }
}

/** Usuario de la sesión con los ids de JSON Server; si aún no se resolvió, el usuario real. */
export function usuarioSimulado() {
  const real = usuarioActual();
  if (real && usuarioSimuladoCache?.username === real.username) return usuarioSimuladoCache;
  return real;
}

export function errorApi(status, codigo, mensaje, detalles = []) {
  return new ApiError(status, codigo, mensaje, detalles);
}

/** Lanza 400 VALIDACION si hay errores. errores = [{ campo, mensaje }] */
export function validar(errores) {
  const lista = errores.filter(Boolean);
  if (lista.length) {
    throw errorApi(400, "VALIDACION", "Revise los campos marcados.", lista);
  }
}

/** Lanza 403 si el rol del usuario no puede usar el endpoint (RNF-11). */
export function exigirRol(...roles) {
  if (!roles.includes(rolActual())) {
    throw errorApi(403, "ACCESO_DENEGADO", "Su rol no tiene permiso para esta operación.");
  }
}

/** Fecha y hora de Lima (UTC−5) en ISO 8601 con zona: 2026-11-10T12:45:00-05:00 */
export function ahoraISO() {
  const lima = new Date(Date.now() - 5 * 3600 * 1000);
  return lima.toISOString().slice(0, 19) + "-05:00";
}

export function hoyISO() {
  return ahoraISO().slice(0, 10);
}

export const redondear = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const redondear3 = n => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;

export function indexar(lista) {
  return new Map(lista.map(x => [String(x.id), x]));
}

/** Registra un evento en auditoría (RNF §2.3). Nunca incluye contraseñas ni PIN. */
export async function auditar({ operacion, entidad = null, registro_id = null, resultado = "exito",
                                autorizado_por_id = null, detalle = null, usuario = usuarioSimulado() }) {
  try {
    await api.post("/auditoria", {
      fecha_hora: ahoraISO(),
      usuario_id: usuario?.id ?? null,
      rol_id: usuario?.rol?.id ?? null,
      operacion, entidad, registro_id, resultado, autorizado_por_id,
      detalle: detalle ? String(detalle).slice(0, 300) : null,
    });
  } catch {
    // La auditoría simulada no debe impedir la operación en el prototipo.
  }
}

/**
 * Verifica un PIN de autorización (D-08).
 * @param pin              PIN escrito en el modal
 * @param rolesPermitidos  roles cuyo PIN autoriza la operación
 * @param mismoUsuario     true si el PIN debe ser del usuario de la sesión (D-29)
 * @param auditoria        datos para registrar el intento fallido
 * @returns {{id, nombre_completo}} usuario que autorizó
 */
export async function verificarPin(pin, { rolesPermitidos, mismoUsuario = false, auditoria }) {
  if (!/^[0-9]{4,6}$/.test(pin || "")) {
    throw errorApi(400, "VALIDACION", "Ingrese el PIN de autorización.", [{ campo: "pin", mensaje: "El PIN tiene de 4 a 6 dígitos" }]);
  }
  const [usuarios, roles] = await Promise.all([api.get("/usuarios"), api.get("/roles")]);
  const rolPorId = indexar(roles);
  const dueno = usuarios.find(u => u.activo && PINES_PRUEBA[u.username] === pin);

  if (!dueno) {
    await auditar({ ...auditoria, resultado: "fallo", detalle: "PIN incorrecto" });
    throw errorApi(403, "PIN_INVALIDO", "El PIN es incorrecto.");
  }
  const rolDueno = rolPorId.get(String(dueno.rol_id))?.nombre;
  const sinAutoridad = !rolesPermitidos.includes(rolDueno) ||
                       (mismoUsuario && String(dueno.id) !== String(usuarioSimulado()?.id));
  if (sinAutoridad) {
    await auditar({ ...auditoria, resultado: "fallo", autorizado_por_id: dueno.id,
                    detalle: "PIN sin autoridad para esta operación" });
    const quien = mismoUsuario ? "el administrador que realiza la operación"
                               : rolesPermitidos.map(r => r === "administrador" ? "un administrador" : "un cajero").join(" o ");
    throw errorApi(403, "PIN_SIN_AUTORIDAD", `Esta operación requiere el PIN de ${quien}.`);
  }
  return { id: dueno.id, nombre_completo: dueno.nombre_completo };
}

/** Estado general de un pedido: el menos avanzado de sus productos no anulados (D-05). */
export function estadoPreparacion(detalles) {
  const orden = ["registrado", "en_preparacion", "listo", "entregado"];
  const activos = detalles.filter(d => d.estado !== "anulado");
  if (!activos.length) return "registrado";
  return orden[Math.min(...activos.map(d => orden.indexOf(d.estado)))];
}

/** Importes calculados de una cuenta (D-09, D-11). La propina no afecta el saldo. */
export function calcularCuenta(cuenta, detalles, pagos) {
  const subtotal = redondear(detalles.filter(d => d.estado !== "anulado")
    .reduce((s, d) => s + d.cantidad * d.precio_unitario, 0));
  const total = redondear(subtotal - (cuenta.descuento_monto || 0));
  const tasa = cuenta.tasa_impuesto ?? 18;
  const impuesto = redondear(total * tasa / (100 + tasa));
  const pagado = redondear(pagos.reduce((s, p) => s + p.monto, 0));
  return {
    subtotal_productos: subtotal,
    total,
    impuesto_incluido: impuesto,
    subtotal_sin_impuesto: redondear(total - impuesto),
    total_pagado: pagado,
    total_propinas: redondear(pagos.reduce((s, p) => s + (p.propina || 0), 0)),
    saldo: redondear(total - pagado),
  };
}
