/**
 * Servicio de pedidos (proceso 1)
 * Backend real: E-11 GET /pedidos · E-12 GET /pedidos/{id} · E-13 POST /pedidos
 *               E-14 POST /pedidos/{id}/detalles · E-18 POST /pedidos/{id}/envios-cocina
 * Pendientes (simulados, sin uso desde la interfaz): E-19 trasladar y E-20 anular (PATCH /pedidos/{id}).
 *
 * El backend valida los datos, aplica las reglas de negocio y filtra los pedidos del mesero
 * con el usuario del token (API_CONTRATO §1.7); aquí no se repiten.
 */
import { api, apiBackend } from "../api/cliente.js";
import { rolActual } from "../api/sesion.js";
import {
  auditar, calcularCuenta, errorApi, estadoPreparacion, exigirRol, indexar, usuarioSimulado, validar, verificarPin,
} from "../simulacion/servidor.js";

/** E-11: lista de pedidos (sin detalles). estado puede ser un valor o una lista. */
export async function listar({ estado, mesa_id } = {}) {
  return apiBackend.get("/pedidos", { estado, mesa_id });
}

/** E-12: el pedido con su cuenta_id y sus detalles. */
export async function obtener(id) {
  return apiBackend.get(`/pedidos/${encodeURIComponent(id)}`);
}

/** E-13: registra el pedido, crea su cuenta y ocupa la mesa en una sola transacción (D-03). */
export async function crear({ mesa_id, detalles }) {
  return apiBackend.post("/pedidos", {
    mesa_id,
    detalles: detalles.map(({ producto_id, cantidad, observacion }) => ({
      producto_id, cantidad, observacion: observacion?.trim() ? observacion.trim() : null,
    })),
  });
}

/** E-14: agrega un producto; no requiere PIN aunque el pedido ya se haya enviado (D-19). */
export async function agregarProducto(pedidoId, { producto_id, cantidad, observacion }) {
  return apiBackend.post(`/pedidos/${encodeURIComponent(pedidoId)}/detalles`, {
    producto_id, cantidad, observacion: observacion?.trim() ? observacion.trim() : null,
  });
}

/** E-18: envía a cocina todos los productos en estado registrado. */
export async function enviarCocina(pedidoId) {
  return apiBackend.post(`/pedidos/${encodeURIComponent(pedidoId)}/envios-cocina`);
}

/* --------------------------------------------------------------------------------------------
 * SIMULACIÓN: reemplazar en el Laboratorio 5. E-19 y E-20 aún no existen en el backend; su
 * lógica simulada se conserva para la próxima iteración, pero la interfaz deshabilita sus botones
 * para no mezclar ids reales con los de JSON Server.
 * ------------------------------------------------------------------------------------------ */
async function contextoSimulado() {
  const [mesas, usuarios, productos] = await Promise.all([
    api.get("/mesas"), api.get("/usuarios"), api.get("/productos"),
  ]);
  return { mesas: indexar(mesas), usuarios: indexar(usuarios), productos: indexar(productos) };
}

async function obtenerSimulado(id) {
  const [pedido, detalles, ctx] = await Promise.all([
    api.get(`/pedidos/${id}`), api.get("/detalles-pedido", { pedido_id: id }), contextoSimulado(),
  ]);
  return {
    ...pedido,
    mesa_numero: ctx.mesas.get(String(pedido.mesa_id))?.numero,
    mesero_nombre: ctx.usuarios.get(String(pedido.mesero_id))?.nombre_completo,
    estado_preparacion: estadoPreparacion(detalles),
    total: calcularCuenta({ descuento_monto: 0 }, detalles, []).subtotal_productos,
    detalles: detalles.map(d => ({ ...d, producto_nombre: ctx.productos.get(String(d.producto_id))?.nombre })),
  };
}

function exigirPropioSimulado(pedido) {
  if (rolActual() === "mesero" && String(pedido.mesero_id) !== String(usuarioSimulado().id)) {
    throw errorApi(403, "ACCESO_DENEGADO", "Solo puede gestionar sus propios pedidos.");
  }
}

function exigirAbiertoSimulado(pedido) {
  if (pedido.estado !== "abierto") {
    throw errorApi(409, "PEDIDO_NO_ABIERTO", `El pedido ${pedido.id} está ${pedido.estado}.`);
  }
}

/** E-19: traslada el pedido completo a una mesa libre (RF-06). SIMULACIÓN: reemplazar en el Laboratorio 5. */
export async function trasladar(pedidoId, mesaDestinoId) {
  exigirRol("administrador", "mesero");
  const pedido = await api.get(`/pedidos/${pedidoId}`);
  exigirPropioSimulado(pedido);
  exigirAbiertoSimulado(pedido);
  validar([
    !mesaDestinoId && { campo: "mesa_id", mensaje: "Seleccione la mesa de destino" },
    String(mesaDestinoId) === String(pedido.mesa_id) && { campo: "mesa_id", mensaje: "Elija una mesa distinta de la actual" },
  ]);
  const [origen, destino] = await Promise.all([api.get(`/mesas/${pedido.mesa_id}`), api.get(`/mesas/${mesaDestinoId}`)]);
  if (destino.estado === "reservada") {
    throw errorApi(409, "MESA_RESERVADA", `La mesa ${destino.numero} está reservada.`);
  }
  if (destino.estado !== "libre") {
    throw errorApi(409, "MESA_NO_DISPONIBLE", `La mesa ${destino.numero} ya no está libre.`);
  }
  await api.patch(`/pedidos/${pedidoId}`, { mesa_id: mesaDestinoId });
  await api.patch(`/mesas/${origen.id}`, { estado: "libre" });
  await api.patch(`/mesas/${destino.id}`, { estado: "ocupada" });
  await auditar({ operacion: "trasladar_pedido", entidad: "pedido", registro_id: pedidoId,
                  detalle: `Mesa ${origen.numero} → mesa ${destino.numero}` });
  return obtenerSimulado(pedidoId);
}

/** E-20: anula el pedido; con productos enviados exige PIN (D-26). SIMULACIÓN: reemplazar en el Laboratorio 5. */
export async function anular(pedidoId, { motivo, pin }) {
  exigirRol("administrador", "cajero", "mesero");
  const [pedido, detalles, cuentas] = await Promise.all([
    api.get(`/pedidos/${pedidoId}`), api.get("/detalles-pedido", { pedido_id: pedidoId }),
    api.get("/cuentas", { pedido_id: pedidoId }),
  ]);
  exigirPropioSimulado(pedido);
  exigirAbiertoSimulado(pedido);
  const enviados = detalles.some(d => ["en_preparacion", "listo"].includes(d.estado));
  validar([
    (motivo || "").trim().length < 3 && { campo: "motivo", mensaje: "Indique el motivo (3 a 200 caracteres)" },
    enviados && !pin && { campo: "pin", mensaje: "Se requiere PIN de administrador o cajero" },
  ]);
  const pagos = cuentas[0] ? await api.get("/pagos", { cuenta_id: cuentas[0].id }) : [];
  if (detalles.some(d => d.estado === "entregado") || pagos.length) {
    throw errorApi(409, "PEDIDO_CON_ENTREGAS", "No se puede anular: el pedido tiene productos entregados o pagos registrados.");
  }
  if (!enviados && rolActual() === "cajero") {
    throw errorApi(403, "ACCESO_DENEGADO", "El cajero solo anula pedidos ya enviados a cocina, con PIN.");
  }
  let autorizador = null;
  if (enviados) {
    autorizador = await verificarPin(pin, {
      rolesPermitidos: ["administrador", "cajero"],
      auditoria: { operacion: "anular_pedido", entidad: "pedido", registro_id: pedidoId },
    });
  }

  for (const d of detalles.filter(x => x.estado !== "anulado")) {
    await api.patch(`/detalles-pedido/${d.id}`, { estado: "anulado" });
  }
  await api.patch(`/pedidos/${pedidoId}`, { estado: "anulado" });
  if (cuentas[0]) await api.patch(`/cuentas/${cuentas[0].id}`, { estado: "anulada" });
  await api.patch(`/mesas/${pedido.mesa_id}`, { estado: "libre" });
  await auditar({ operacion: "anular_pedido", entidad: "pedido", registro_id: pedidoId,
                  autorizado_por_id: autorizador?.id ?? null, detalle: motivo.trim() });
  return obtenerSimulado(pedidoId);
}
