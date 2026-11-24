/**
 * Sesión del usuario en el navegador.
 * Guarda el token y los datos públicos del usuario en sessionStorage
 * (nunca en localStorage ni en el código), como indica API_CONTRATO §1.6.
 */
const CLAVE = "rf_sesion";

/** Guarda solo el token y los datos públicos del usuario de E-01 (nunca la contraseña). */
export function guardarSesion({ token, expira_en, usuario }) {
  const { id, nombre_completo, username, rol } = usuario;
  sessionStorage.setItem(CLAVE, JSON.stringify({
    token,
    expira_en,
    usuario: { id, nombre_completo, username, rol: { id: rol.id, nombre: rol.nombre } },
  }));
}

export function obtenerSesion() {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE));
  } catch {
    return null;
  }
}

export function usuarioActual() {
  return obtenerSesion()?.usuario || null;
}

export function rolActual() {
  return usuarioActual()?.rol?.nombre || null;
}

export function token() {
  return obtenerSesion()?.token || null;
}

export function cerrarSesionLocal() {
  sessionStorage.removeItem(CLAVE);
}
