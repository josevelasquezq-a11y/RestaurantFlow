/**
 * Servicio de sesión · E-01 POST /auth/login · E-02 POST /auth/logout (backend real)
 * El servidor registra la auditoría de ambos (API_CONTRATO §6).
 */
import { apiBackend } from "../api/cliente.js";
import { guardarSesion, cerrarSesionLocal } from "../api/sesion.js";

/** E-01: guarda el token y los datos públicos del usuario; la contraseña no se guarda. */
export async function iniciarSesion({ username, password }) {
  const respuesta = await apiBackend.post("/auth/login", { username, password });
  guardarSesion(respuesta);
  return respuesta.usuario;
}

/** E-02: invalida el token en el servidor y limpia la sesión local aunque la llamada falle. */
export async function cerrarSesion() {
  try {
    await apiBackend.post("/auth/logout");
  } catch {
    // Sin conexión o token ya vencido: la sesión local se limpia igual.
  } finally {
    cerrarSesionLocal();
  }
}
