/**
 * Servicio de pagos (proceso 4) · E-27 POST /pagos · Administrador, Cajero
 * Pago por monto o por productos (división de cuenta). Cuando el saldo llega a 0
 * se cierran la cuenta, el pedido y la mesa (D-03).
 */
import { api } from "../api/cliente.js";
import { ahoraISO, auditar, errorApi, exigirRol, redondear, validar, usuarioSimulado } from "../simulacion/servidor.js";
import { obtener as obtenerCuenta } from "./cuentas.js";

const METODOS = ["efectivo", "tarjeta", "transferencia_qr"];

export async function registrar({ cuenta_id, metodo, monto, propina = 0, referencia = null, detalle_pedido_ids = [] }) {
  exigirRol("administrador", "cajero"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const ref = referencia?.trim() || null;

  // SIMULACIÓN: reemplazar en el Laboratorio 5 (validaciones y reglas D-18, D-23 a D-25, D-32, D-33)
  validar([
    !METODOS.includes(metodo) && { campo: "metodo", mensaje: "Seleccione el método de pago" },
    !(monto > 0) && { campo: "monto", mensaje: "Ingrese un monto mayor que cero" },
    propina < 0 && { campo: "propina", mensaje: "La propina no puede ser negativa" },
    metodo !== "efectivo" && !ref && { campo: "referencia", mensaje: "Obligatoria en tarjeta y transferencia/QR" },
    ref && ref.length > 50 && { campo: "referencia", mensaje: "Máximo 50 caracteres" },
  ]);

  const yo = usuarioSimulado(); // SIMULACIÓN: usuario de JSON Server (D2)
  const turnos = await api.get("/turnos-caja", { cajero_id: yo.id, estado: "abierto" });
  if (!turnos.length) {
    throw errorApi(409, "TURNO_NO_ABIERTO", "Para registrar pagos primero abra su turno en Cierre de caja.");
  }
  const cuenta = await obtenerCuenta(cuenta_id);
  if (cuenta.estado !== "abierta") throw errorApi(409, "CUENTA_NO_ABIERTA", "La cuenta ya está pagada o anulada.");

  if (ref) {
    // Se compara en el cliente: JSON Server 1.0 convierte a número los filtros numéricos (p. ej. "778812").
    const delMetodo = await api.get("/pagos", { metodo });
    if (delMetodo.some(p => (p.referencia || "").toLowerCase() === ref.toLowerCase())) {
      throw errorApi(409, "PAGO_DUPLICADO", `La referencia ${ref} ya fue registrada en otro pago con el mismo método.`,
                     [{ campo: "referencia", mensaje: "Referencia ya registrada" }]);
    }
  }

  let montoFinal = redondear(monto);
  if (detalle_pedido_ids.length) {
    const lineas = detalle_pedido_ids.map(id => cuenta.detalles.find(d => String(d.id) === String(id)));
    if (lineas.some(l => !l || l.estado === "anulado" || l.pago_id)) {
      throw errorApi(409, "LINEA_NO_PAGABLE", "Uno de los productos ya fue pagado, está anulado o no pertenece a esta cuenta.");
    }
    const esperado = redondear(Math.min(lineas.reduce((s, l) => s + l.importe, 0), cuenta.saldo));
    if (Math.abs(esperado - montoFinal) > 0.009) {
      throw errorApi(409, "MONTO_NO_COINCIDE", `El monto de los productos seleccionados es S/ ${esperado.toFixed(2)}.`,
                     [{ campo: "monto", mensaje: `Debe ser S/ ${esperado.toFixed(2)}` }]);
    }
  }
  if (montoFinal > cuenta.saldo + 0.009) {
    throw errorApi(409, "MONTO_EXCEDE_SALDO", `El monto supera el saldo pendiente (S/ ${cuenta.saldo.toFixed(2)}).`,
                   [{ campo: "monto", mensaje: "Supera el saldo" }]);
  }
  const cierraCuenta = Math.abs(cuenta.saldo - montoFinal) < 0.01;
  if (cierraCuenta && cuenta.detalles.some(d => !["entregado", "anulado"].includes(d.estado))) {
    throw errorApi(409, "PRODUCTOS_PENDIENTES",
      "No se puede cerrar la cuenta: hay productos que aún no se entregan. Registre un pago parcial o espere la entrega.");
  }

  const ahora = ahoraISO();
  const pago = await api.post("/pagos", {
    cuenta_id, turno_caja_id: turnos[0].id, metodo, monto: montoFinal, propina: redondear(propina),
    referencia: ref, fecha_hora: ahora, detalle_pedido_ids,
  });

  let mesa = null;
  if (cierraCuenta) {
    const pedido = await api.get(`/pedidos/${cuenta.pedido_id}`);
    await api.patch(`/cuentas/${cuenta_id}`, { estado: "pagada", pagada_en: ahora });
    await api.patch(`/pedidos/${pedido.id}`, { estado: "cerrado", cerrado_en: ahora });
    mesa = await api.patch(`/mesas/${pedido.mesa_id}`, { estado: "libre" });
    await auditar({ operacion: "liberar_mesa", entidad: "mesa", registro_id: pedido.mesa_id, detalle: "Automática al pagar la cuenta" });
  }
  await auditar({ operacion: "registrar_pago", entidad: "pago", registro_id: pago.id,
                  detalle: `${metodo} S/ ${montoFinal.toFixed(2)}${detalle_pedido_ids.length ? " (división por productos)" : ""}` });

  const cuentaFinal = await obtenerCuenta(cuenta_id);
  return {
    pago,
    cuenta: { id: cuentaFinal.id, estado: cuentaFinal.estado, total: cuentaFinal.total,
              total_pagado: cuentaFinal.total_pagado, saldo: cuentaFinal.saldo },
    mesa: mesa ? { id: mesa.id, numero: mesa.numero, estado: mesa.estado } : null,
  };
}
