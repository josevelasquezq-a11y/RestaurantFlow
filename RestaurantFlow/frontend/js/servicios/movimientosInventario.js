/** Servicio de historial de inventario (proceso 5) · E-29 GET /movimientos-inventario · Administrador, Cocina/Almacén */
import { api } from "../api/cliente.js";
import { exigirRol, indexar } from "../simulacion/servidor.js";

export async function listar({ insumo_id, tipo, desde, hasta } = {}) {
  exigirRol("administrador", "cocina_almacen"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const [movimientos, insumos, usuarios] = await Promise.all([
    api.get("/movimientos-inventario", { insumo_id, tipo }), api.get("/insumos"), api.get("/usuarios"),
  ]);
  const ins = indexar(insumos), usu = indexar(usuarios);
  return movimientos
    .filter(m => (!desde || m.fecha_hora.slice(0, 10) >= desde) && (!hasta || m.fecha_hora.slice(0, 10) <= hasta))
    .map(m => ({
      ...m,
      insumo_nombre: ins.get(String(m.insumo_id))?.nombre,
      unidad_medida: ins.get(String(m.insumo_id))?.unidad_medida,
      usuario_nombre: usu.get(String(m.usuario_id))?.nombre_completo,
      autorizado_por_nombre: usu.get(String(m.autorizado_por_id))?.nombre_completo ?? null,
    }))
    .sort((a, b) => b.fecha_hora.localeCompare(a.fecha_hora));
}
