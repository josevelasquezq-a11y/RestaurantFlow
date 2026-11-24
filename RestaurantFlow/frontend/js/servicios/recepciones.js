/**
 * Servicio de recepciones de mercancía (proceso 6)
 * E-33 GET /recepciones · E-34 GET /recepciones/{id} · E-35 POST /recepciones
 * Roles: Administrador, Cocina/Almacén.
 */
import { api } from "../api/cliente.js";
import { ahoraISO, auditar, errorApi, exigirRol, hoyISO, indexar, redondear, redondear3, validar, usuarioSimulado } from "../simulacion/servidor.js";

async function contexto() {
  const [proveedores, insumos, usuarios] = await Promise.all([api.get("/proveedores"), api.get("/insumos"), api.get("/usuarios")]);
  return { proveedores: indexar(proveedores), insumos: indexar(insumos), usuarios: indexar(usuarios) };
}

function armar(r, ctx) {
  const detalles = (r.detalles || []).map(d => {
    const ins = ctx.insumos.get(String(d.insumo_id));
    return { ...d, insumo_nombre: ins?.nombre, unidad_medida: ins?.unidad_medida, importe: redondear(d.cantidad * d.costo_unitario) };
  });
  return {
    ...r,
    proveedor_nombre: ctx.proveedores.get(String(r.proveedor_id))?.nombre,
    usuario_nombre: ctx.usuarios.get(String(r.usuario_id))?.nombre_completo,
    total: redondear(detalles.reduce((s, d) => s + d.importe, 0)),
    detalles,
  };
}

export async function listar({ proveedor_id, numero_documento, desde, hasta } = {}) {
  exigirRol("administrador", "cocina_almacen"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const [recepciones, ctx] = await Promise.all([api.get("/recepciones", { proveedor_id }), contexto()]);
  return recepciones
    .filter(r => !numero_documento || r.numero_documento.toLowerCase().includes(numero_documento.toLowerCase()))
    .filter(r => (!desde || r.fecha_recepcion >= desde) && (!hasta || r.fecha_recepcion <= hasta))
    .map(r => armar(r, ctx))
    .sort((a, b) => (b.fecha_recepcion + b.creado_en).localeCompare(a.fecha_recepcion + a.creado_en));
}

export async function obtener(id) {
  exigirRol("administrador", "cocina_almacen"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const [r, ctx] = await Promise.all([api.get(`/recepciones/${id}`), contexto()]);
  return armar(r, ctx);
}

/** E-35: registra la recepción, sus líneas, las entradas de inventario y el nuevo stock (RF-19). */
export async function registrar({ proveedor_id, tipo_documento, numero_documento, fecha_recepcion, detalles }) {
  exigirRol("administrador", "cocina_almacen"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const num = (numero_documento || "").trim();
  const insumosRepetidos = (detalles || []).map(d => String(d.insumo_id)).filter((x, i, a) => x && a.indexOf(x) !== i);

  // SIMULACIÓN: reemplazar en el Laboratorio 5 (validaciones del servidor)
  validar([
    !proveedor_id && { campo: "proveedor", mensaje: "Seleccione o cree el proveedor" },
    !["factura", "remision"].includes(tipo_documento) && { campo: "tipo_documento", mensaje: "Seleccione el tipo" },
    (!num || num.length > 30) && { campo: "numero_documento", mensaje: "Ingrese el número (máximo 30 caracteres)" },
    !fecha_recepcion && { campo: "fecha_recepcion", mensaje: "Ingrese la fecha" },
    fecha_recepcion > hoyISO() && { campo: "fecha_recepcion", mensaje: "La fecha no puede ser futura (RF-20)" },
    !detalles?.length && { campo: "detalles", mensaje: "Agregue al menos un insumo" },
    insumosRepetidos.length && { campo: "detalles", mensaje: "Un insumo aparece más de una vez" },
    ...(detalles || []).flatMap((d, i) => [
      !d.insumo_id && { campo: `detalles[${i}].insumo_id`, mensaje: "Seleccione el insumo" },
      !(d.cantidad > 0) && { campo: `detalles[${i}].cantidad`, mensaje: "Cantidad mayor que cero" },
      !(d.costo_unitario >= 0) && { campo: `detalles[${i}].costo_unitario`, mensaje: "Costo mayor o igual a cero" },
    ]),
  ]);
  const existentes = await api.get("/recepciones", { proveedor_id, tipo_documento });
  if (existentes.some(r => r.numero_documento.toLowerCase() === num.toLowerCase())) {
    throw errorApi(409, "DOCUMENTO_DUPLICADO", `Este proveedor ya tiene registrada la ${tipo_documento} ${num}.`,
                   [{ campo: "numero_documento", mensaje: "Documento ya registrado" }]);
  }

  const yo = usuarioSimulado(); // SIMULACIÓN: usuario de JSON Server (D2)
  const ahora = ahoraISO();
  const recepcion = await api.post("/recepciones", {
    proveedor_id, tipo_documento, numero_documento: num, fecha_recepcion, usuario_id: yo.id, creado_en: ahora,
    detalles: detalles.map((d, i) => ({ id: `drec-n${Date.now()}-${i}`, insumo_id: d.insumo_id,
                                        cantidad: redondear3(d.cantidad), costo_unitario: d.costo_unitario })),
  });
  // SIMULACIÓN: reemplazar en el Laboratorio 5. El backend crea las capas PEPS en la misma transacción (D-06).
  for (const d of recepcion.detalles) {
    const insumo = await api.get(`/insumos/${d.insumo_id}`);
    await api.patch(`/insumos/${d.insumo_id}`, { stock_actual: redondear3(insumo.stock_actual + d.cantidad) });
    await api.post("/movimientos-inventario", {
      insumo_id: d.insumo_id, tipo: "entrada", motivo: null, cantidad: d.cantidad, costo_unitario: d.costo_unitario,
      detalle_recepcion_id: d.id, detalle_pedido_id: null, usuario_id: yo.id, autorizado_por_id: null,
      observacion: null, fecha_hora: ahora,
    });
  }
  await auditar({ operacion: "registrar_recepcion", entidad: "recepcion", registro_id: recepcion.id,
                  detalle: `${tipo_documento} ${num}, ${detalles.length} insumo(s)` });
  return obtener(recepcion.id);
}
