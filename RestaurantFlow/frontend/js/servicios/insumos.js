/** Servicio de insumos (proceso 5) · E-28 GET /insumos · Administrador, Cocina/Almacén */
import { api } from "../api/cliente.js";
import { exigirRol } from "../simulacion/servidor.js";

export async function listar({ bajo_minimo, activo } = {}) {
  exigirRol("administrador", "cocina_almacen"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const insumos = await api.get("/insumos");
  return insumos
    // SIMULACIÓN: reemplazar en el Laboratorio 5. El backend calculará bajo_minimo (stock_actual < stock_minimo)
    .map(i => ({ ...i, bajo_minimo: i.stock_actual < i.stock_minimo }))
    .filter(i => bajo_minimo === undefined || i.bajo_minimo === bajo_minimo)
    .filter(i => activo === undefined || i.activo === activo)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
