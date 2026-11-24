/**
 * Servicio de ajustes de inventario (proceso 5) · E-30 POST /ajustes-inventario
 * Solo el administrador, confirmando con su propio PIN (RF-17, D-29).
 */
import { api } from "../api/cliente.js";
import { ahoraISO, auditar, errorApi, exigirRol, redondear3, validar, verificarPin, usuarioSimulado } from "../simulacion/servidor.js";

const MOTIVOS = ["merma", "desperdicio", "correccion"];

export async function registrar({ insumo_id, cantidad, motivo, observacion, pin }) {
  exigirRol("administrador"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  validar([
    !insumo_id && { campo: "insumo_id", mensaje: "Seleccione un insumo" },
    (!Number.isFinite(cantidad) || cantidad === 0) && { campo: "cantidad", mensaje: "Ingrese una cantidad distinta de cero" },
    !MOTIVOS.includes(motivo) && { campo: "motivo", mensaje: "Seleccione el motivo" },
    observacion && observacion.length > 200 && { campo: "observacion", mensaje: "Máximo 200 caracteres" },
    !pin && { campo: "pin", mensaje: "Confirme con su PIN" },
  ]);
  const insumo = await api.get(`/insumos/${insumo_id}`);
  const nuevoStock = redondear3(insumo.stock_actual + cantidad);
  if (nuevoStock < 0) {
    throw errorApi(409, "STOCK_INSUFICIENTE", `El ajuste dejaría el stock de ${insumo.nombre} en negativo.`,
      [{ campo: "cantidad", mensaje: `Disponible ${insumo.stock_actual} ${insumo.unidad_medida}` }]);
  }
  const autorizador = await verificarPin(pin, {
    rolesPermitidos: ["administrador"], mismoUsuario: true,
    auditoria: { operacion: "ajustar_inventario", entidad: "insumo", registro_id: insumo_id },
  });

  // SIMULACIÓN: reemplazar en el Laboratorio 5. El backend reparte el ajuste entre capas PEPS (D-21).
  const yo = usuarioSimulado(); // SIMULACIÓN: usuario de JSON Server (D2)
  const actualizado = await api.patch(`/insumos/${insumo_id}`, { stock_actual: nuevoStock });
  const movimiento = await api.post("/movimientos-inventario", {
    insumo_id, tipo: "ajuste", motivo, cantidad: redondear3(cantidad), costo_unitario: null,
    detalle_recepcion_id: null, detalle_pedido_id: null, usuario_id: yo.id,
    autorizado_por_id: autorizador.id, observacion: observacion?.trim() || null, fecha_hora: ahoraISO(),
  });
  await auditar({ operacion: "ajustar_inventario", entidad: "insumo", registro_id: insumo_id, autorizado_por_id: autorizador.id,
                  detalle: `${insumo.nombre} ${cantidad > 0 ? "+" : ""}${cantidad} ${insumo.unidad_medida} (${motivo})` });
  return {
    insumo: { id: actualizado.id, nombre: actualizado.nombre, stock_actual: actualizado.stock_actual,
              bajo_minimo: actualizado.stock_actual < actualizado.stock_minimo },
    movimientos: [movimiento],
    autorizado_por_id: autorizador.id,
    autorizado_por_nombre: autorizador.nombre_completo,
  };
}
