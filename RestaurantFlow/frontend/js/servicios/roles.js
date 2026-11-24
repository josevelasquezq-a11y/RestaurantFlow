/** Servicio de roles · E-03 GET /roles (Administrador) */
import { api } from "../api/cliente.js";
import { exigirRol } from "../simulacion/servidor.js";

export async function listar() {
  exigirRol("administrador"); // SIMULACIÓN: reemplazar en el Laboratorio 5 (autorización en el servidor)
  return api.get("/roles");
}
