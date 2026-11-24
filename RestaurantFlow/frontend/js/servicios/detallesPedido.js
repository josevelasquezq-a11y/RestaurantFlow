/**
 * Servicio de productos de un pedido (procesos 1 y 3)
 * E-21 GET /detalles-pedido (pantalla de cocina)
 * PATCH /detalles-pedido/{id}: E-15/E-16 modificar · E-17 anular · E-22 listo · E-23 entregado
 *
 * Backend real: E-15 (modificar cantidad y observación de un producto en registrado, sin PIN).
 * Simulados: E-21 y E-22 (pantalla de Cocina), E-16, E-17 y E-23 (deshabilitados en Pedidos).
 */
import { api, apiBackend } from "../api/cliente.js";
import { rolActual } from "../api/sesion.js";
import {
  ahoraISO, auditar, errorApi, exigirRol, indexar, redondear3, usuarioSimulado, validar, verificarPin,
} from "../simulacion/servidor.js";

async function cargar(id) {
  const detalle = await api.get(`/detalles-pedido/${id}`);
  const pedido = await api.get(`/pedidos/${detalle.pedido_id}`);
  return { detalle, pedido };
}

// SIMULACIÓN: reemplazar en el Laboratorio 5. El mesero solo gestiona sus pedidos (RF-02).
function exigirPropio(pedido) {
  if (rolActual() === "mesero" && String(pedido.mesero_id) !== String(usuarioSimulado().id)) { // SIMULACIÓN: usuario de JSON Server (D2)
    throw errorApi(403, "ACCESO_DENEGADO", "Solo puede gestionar productos de sus propios pedidos.");
  }
}

function exigirAbierto(pedido) {
  if (pedido.estado !== "abierto") throw errorApi(409, "PEDIDO_NO_ABIERTO", `El pedido ${pedido.id} está ${pedido.estado}.`);
}

/** E-21: productos en preparación o listos, del más antiguo al más reciente. */
export async function listarCocina() {
  exigirRol("administrador", "mesero", "cocina_almacen"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const [detalles, pedidos, mesas, productos, usuarios] = await Promise.all([
    api.get("/detalles-pedido"), api.get("/pedidos", { estado: "abierto" }),
    api.get("/mesas"), api.get("/productos"), api.get("/usuarios"),
  ]);
  const ped = indexar(pedidos), mes = indexar(mesas), pro = indexar(productos), usu = indexar(usuarios);
  const yo = usuarioSimulado(); // SIMULACIÓN: usuario de JSON Server (D2)
  return detalles
    .filter(d => ["en_preparacion", "listo"].includes(d.estado) && ped.has(String(d.pedido_id)))
    .filter(d => rolActual() !== "mesero" || String(ped.get(String(d.pedido_id)).mesero_id) === String(yo.id))
    .map(d => {
      const p = ped.get(String(d.pedido_id));
      return {
        ...d,
        mesa_numero: mes.get(String(p.mesa_id))?.numero,
        mesero_nombre: usu.get(String(p.mesero_id))?.nombre_completo,
        producto_nombre: pro.get(String(d.producto_id))?.nombre,
      };
    })
    .sort((a, b) => (a.enviado_en || "").localeCompare(b.enviado_en || ""));
}

/**
 * E-15: modifica la cantidad o la observación de un producto en estado registrado (sin PIN).
 * cambios = { cantidad, observacion }. El servidor valida el estado del producto y del pedido.
 * E-16 (producto ya enviado, con PIN) aún no está disponible en el backend.
 */
export async function modificar(id, { cantidad, observacion }) {
  const cuerpo = {};
  if (cantidad !== undefined) cuerpo.cantidad = cantidad;
  if (observacion !== undefined) cuerpo.observacion = observacion?.trim() ? observacion.trim() : null;
  return apiBackend.patch(`/detalles-pedido/${encodeURIComponent(id)}`, cuerpo);
}

/** E-17: anula un producto; si ya fue enviado exige PIN (D-26). */
export async function anular(id, { pin } = {}) {
  exigirRol("administrador", "cajero", "mesero"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const { detalle, pedido } = await cargar(id);
  exigirPropio(pedido);
  exigirAbierto(pedido);
  if (["entregado", "anulado"].includes(detalle.estado)) {
    throw errorApi(409, "TRANSICION_INVALIDA", "Un producto entregado o ya anulado no se puede anular.");
  }
  const enviado = detalle.estado !== "registrado";
  if (!enviado && rolActual() === "cajero") {
    throw errorApi(403, "ACCESO_DENEGADO", "El cajero solo anula productos ya enviados, con PIN.");
  }
  let autorizador = null;
  if (enviado) {
    validar([!pin && { campo: "pin", mensaje: "El producto ya fue enviado: se requiere PIN" }]);
    autorizador = await verificarPin(pin, {
      rolesPermitidos: ["administrador", "cajero"],
      auditoria: { operacion: "anular_pedido", entidad: "detalle_pedido", registro_id: id },
    });
  }
  const actualizado = await api.patch(`/detalles-pedido/${id}`, { estado: "anulado" });
  await auditar({ operacion: "anular_pedido", entidad: "detalle_pedido", registro_id: id,
                  autorizado_por_id: autorizador?.id ?? null });
  return actualizado;
}

/** E-22: cocina marca el producto como listo (RF-09). */
export async function marcarListo(id) {
  exigirRol("administrador", "cocina_almacen"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const { detalle } = await cargar(id);
  if (detalle.estado !== "en_preparacion") {
    throw errorApi(409, "TRANSICION_INVALIDA", "Solo se marca como listo un producto en preparación.");
  }
  const actualizado = await api.patch(`/detalles-pedido/${id}`, { estado: "listo", listo_en: ahoraISO() });
  await auditar({ operacion: "marcar_listo", entidad: "detalle_pedido", registro_id: id });
  return actualizado;
}

/**
 * E-23: el mesero entrega el producto y se descuenta el inventario (RF-10, RF-16, D-15).
 * SIMULACIÓN: reemplazar en el Laboratorio 5. El backend hará el descuento PEPS por capas
 * en una sola transacción; aquí se descuenta el stock por receta y se registra una salida por insumo.
 */
export async function marcarEntregado(id) {
  exigirRol("administrador", "mesero"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const { detalle, pedido } = await cargar(id);
  exigirPropio(pedido);
  if (detalle.estado !== "listo") {
    throw errorApi(409, "TRANSICION_INVALIDA", "Solo se entrega un producto que cocina marcó como listo.");
  }
  const [recetas, insumos, producto] = await Promise.all([
    api.get("/recetas", { producto_id: detalle.producto_id }), api.get("/insumos"),
    api.get(`/productos/${detalle.producto_id}`),
  ]);
  const porId = indexar(insumos);
  const consumo = recetas.map(r => ({
    insumo: porId.get(String(r.insumo_id)),
    cantidad: redondear3(r.cantidad * detalle.cantidad),
  }));
  const faltantes = consumo.filter(c => c.insumo.stock_actual < c.cantidad);
  if (faltantes.length) {
    await auditar({ operacion: "marcar_entregado", entidad: "detalle_pedido", registro_id: id, resultado: "fallo",
                    detalle: "Stock insuficiente: " + faltantes.map(f => f.insumo.nombre).join(", ") });
    throw errorApi(409, "STOCK_INSUFICIENTE",
      `No hay stock suficiente para entregar '${producto.nombre}'. Solicite un ajuste de inventario al administrador.`,
      faltantes.map(f => ({ campo: f.insumo.nombre,
        mensaje: `Requerido ${f.cantidad} ${f.insumo.unidad_medida}, disponible ${f.insumo.stock_actual} ${f.insumo.unidad_medida}` })));
  }

  const ahora = ahoraISO();
  const actualizado = await api.patch(`/detalles-pedido/${id}`, { estado: "entregado", entregado_en: ahora });
  for (const c of consumo) {
    await api.patch(`/insumos/${c.insumo.id}`, { stock_actual: redondear3(c.insumo.stock_actual - c.cantidad) });
    await api.post("/movimientos-inventario", {
      insumo_id: c.insumo.id, tipo: "salida", motivo: null, cantidad: -c.cantidad, costo_unitario: null,
      detalle_recepcion_id: null, detalle_pedido_id: id, usuario_id: usuarioSimulado().id, /* SIMULACIÓN: usuario de JSON Server (D2) */
      autorizado_por_id: null, observacion: null, fecha_hora: ahora,
    });
  }
  await auditar({ operacion: "marcar_entregado", entidad: "detalle_pedido", registro_id: id });
  return actualizado;
}
