/**
 * Servicio de auditoría · E-47 GET /auditoria · Solo Administrador
 * Devuelve { datos, total } con la paginación del contrato (pagina, limite).
 */
import { api } from "../api/cliente.js";
import { exigirRol, indexar } from "../simulacion/servidor.js";

export async function listar({ desde, hasta, usuario_id, operacion, resultado, pagina = 1, limite = 50 } = {}) {
  exigirRol("administrador"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const [eventos, usuarios, roles] = await Promise.all([
    api.get("/auditoria", { usuario_id, operacion, resultado }), api.get("/usuarios"), api.get("/roles"),
  ]);
  const usu = indexar(usuarios), rol = indexar(roles);
  // SIMULACIÓN: reemplazar en el Laboratorio 5. El backend filtrará por fechas y paginará con el encabezado X-Total-Count.
  const filtrados = eventos
    .filter(a => (!desde || a.fecha_hora.slice(0, 10) >= desde) && (!hasta || a.fecha_hora.slice(0, 10) <= hasta))
    .sort((a, b) => b.fecha_hora.localeCompare(a.fecha_hora))
    .map(a => ({
      ...a,
      usuario_nombre: usu.get(String(a.usuario_id))?.nombre_completo ?? null,
      rol_nombre: rol.get(String(a.rol_id))?.nombre ?? null,
      autorizado_por_nombre: usu.get(String(a.autorizado_por_id))?.nombre_completo ?? null,
    }));
  const inicio = (pagina - 1) * limite;
  return { datos: filtrados.slice(inicio, inicio + limite), total: filtrados.length };
}
