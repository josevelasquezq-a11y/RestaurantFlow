/** Servicio de productos (carta) · E-10 GET /productos · Administrador, Mesero (backend real) */
import { apiBackend } from "../api/cliente.js";

/** E-10: categoria (entradas, fondos, bebidas, postres) y activo (true/false) son filtros del servidor. */
export async function listar({ categoria, activo } = {}) {
  return apiBackend.get("/productos", { categoria, activo: activo === undefined ? undefined : String(activo) });
}
