/**
 * Servicio de cuentas (proceso 4)
 * E-24 GET /cuentas · E-25 GET /cuentas/{id} · E-26 PATCH /cuentas/{id} (descuento)
 * El mesero solo consulta las cuentas de sus pedidos (D-04, D-28).
 */
import { api } from "../api/cliente.js";
import { rolActual } from "../api/sesion.js";
import { auditar, calcularCuenta, errorApi, exigirRol, indexar, validar, verificarPin, usuarioSimulado } from "../simulacion/servidor.js";

// SIMULACIÓN: reemplazar en el Laboratorio 5 (el servidor calcula los importes, D-09).
async function armar(cuenta, ctx) {
  const pedido = ctx.pedidos.get(String(cuenta.pedido_id));
  const detalles = ctx.detalles.filter(d => String(d.pedido_id) === String(cuenta.pedido_id));
  const pagos = ctx.pagos.filter(p => String(p.cuenta_id) === String(cuenta.id));
  const pagoPorDetalle = new Map();
  pagos.forEach(p => (p.detalle_pedido_ids || []).forEach(d => pagoPorDetalle.set(String(d), p.id)));
  return {
    ...cuenta,
    mesa_numero: ctx.mesas.get(String(pedido?.mesa_id))?.numero,
    mesero_id: pedido?.mesero_id,
    descuento_autorizado_por_nombre: ctx.usuarios.get(String(cuenta.descuento_autorizado_por_id))?.nombre_completo ?? null,
    ...calcularCuenta(cuenta, detalles, pagos),
    detalles: detalles.map(d => ({
      id: d.id, producto_nombre: ctx.productos.get(String(d.producto_id))?.nombre,
      cantidad: d.cantidad, precio_unitario: d.precio_unitario,
      importe: Math.round(d.cantidad * d.precio_unitario * 100) / 100,
      estado: d.estado, pago_id: pagoPorDetalle.get(String(d.id)) ?? null,
    })),
    pagos: pagos.map(p => {
      const turno = ctx.turnos.get(String(p.turno_caja_id));
      return { ...p, cajero_nombre: ctx.usuarios.get(String(turno?.cajero_id))?.nombre_completo };
    }).sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora)),
  };
}

async function contexto() {
  const [pedidos, detalles, pagos, mesas, usuarios, productos, turnos] = await Promise.all([
    api.get("/pedidos"), api.get("/detalles-pedido"), api.get("/pagos"), api.get("/mesas"),
    api.get("/usuarios"), api.get("/productos"), api.get("/turnos-caja"),
  ]);
  return { pedidos: indexar(pedidos), detalles, pagos, mesas: indexar(mesas), usuarios: indexar(usuarios),
           productos: indexar(productos), turnos: indexar(turnos) };
}

// SIMULACIÓN: reemplazar en el Laboratorio 5. El mesero solo ve las cuentas de sus pedidos.
function visible(cuenta) {
  return rolActual() !== "mesero" || String(cuenta.mesero_id) === String(usuarioSimulado().id); // SIMULACIÓN: usuario de JSON Server (D2)
}

export async function listar({ estado } = {}) {
  exigirRol("administrador", "cajero", "mesero"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const [cuentas, ctx] = await Promise.all([api.get("/cuentas", { estado }), contexto()]);
  const armadas = await Promise.all(cuentas.map(c => armar(c, ctx)));
  return armadas.filter(visible).sort((a, b) => (b.estado === "abierta") - (a.estado === "abierta"));
}

export async function obtener(id) {
  exigirRol("administrador", "cajero", "mesero"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const [cuenta, ctx] = await Promise.all([api.get(`/cuentas/${id}`), contexto()]);
  const armada = await armar(cuenta, ctx);
  if (!visible(armada)) throw errorApi(403, "ACCESO_DENEGADO", "Solo puede consultar las cuentas de sus pedidos.");
  return armada;
}

/** E-26: el cajero o el administrador aplica un descuento con PIN de administrador (RF-11, D-27). */
export async function aplicarDescuento(id, { descuento_monto, descuento_motivo, pin }) {
  exigirRol("administrador", "cajero"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  validar([
    !(descuento_monto > 0) && { campo: "descuento_monto", mensaje: "Ingrese un monto mayor que cero" },
    (descuento_motivo || "").trim().length < 3 && { campo: "descuento_motivo", mensaje: "Indique el motivo (3 a 200 caracteres)" },
    !pin && { campo: "pin", mensaje: "Se requiere PIN de administrador" },
  ]);
  const actual = await obtener(id);
  if (actual.estado !== "abierta") throw errorApi(409, "CUENTA_NO_ABIERTA", "La cuenta ya está pagada o anulada.");
  const saldoSinDescuento = actual.saldo + (actual.descuento_monto || 0);
  if (descuento_monto > saldoSinDescuento) {
    throw errorApi(409, "DESCUENTO_EXCEDE_SALDO", `El descuento no puede superar el saldo pendiente (S/ ${saldoSinDescuento.toFixed(2)}).`,
                   [{ campo: "descuento_monto", mensaje: "Supera el saldo" }]);
  }
  const autorizador = await verificarPin(pin, {
    rolesPermitidos: ["administrador"],
    auditoria: { operacion: "aplicar_descuento", entidad: "cuenta", registro_id: id },
  });
  await api.patch(`/cuentas/${id}`, {
    descuento_monto: Math.round(descuento_monto * 100) / 100,
    descuento_motivo: descuento_motivo.trim(),
    descuento_autorizado_por_id: autorizador.id,
  });
  await auditar({ operacion: "aplicar_descuento", entidad: "cuenta", registro_id: id, autorizado_por_id: autorizador.id,
                  detalle: `Descuento S/ ${Number(descuento_monto).toFixed(2)} – ${descuento_motivo.trim()}` });
  return obtener(id);
}
