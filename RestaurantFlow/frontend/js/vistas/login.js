/**
 * Pantalla de inicio de sesión · E-01 POST /auth/login (usuario y contraseña).
 * La contraseña solo viaja en la petición: no se guarda ni se escribe en consola.
 */
import { iniciarSesion } from "../servicios/auth.js";
import { conCarga, fechaHora, ROLES, toast } from "../ui/componentes.js";

let enlazado = false;
let alEntrarCallback = null;

const $ = id => document.getElementById(id);

function mostrarError(texto) {
  const caja = $("login-error");
  caja.textContent = texto || "";
  caja.classList.toggle("visible", Boolean(texto));
}

function mensajeDeError(error) {
  if (error.codigo === "CUENTA_BLOQUEADA") {
    const hasta = error.detalles?.find(d => d.campo === "bloqueado_hasta")?.mensaje;
    return hasta ? `${error.message} Podrá intentar de nuevo después de ${fechaHora(hasta)}.` : error.message;
  }
  return error.message;
}

/**
 * @param alEntrar  se llama después de iniciar sesión
 * @param mensaje   aviso opcional, por ejemplo cuando el servidor cerró la sesión (401)
 */
export function render({ alEntrar, mensaje = "" }) {
  alEntrarCallback = alEntrar;
  mostrarError(mensaje);
  $("login-password").value = "";
  setTimeout(() => ($("login-usuario").value ? $("login-password") : $("login-usuario")).focus(), 50);
  if (enlazado) return;
  enlazado = true;
  $("login-form").addEventListener("submit", async e => {
    e.preventDefault();
    const campoUsuario = $("login-usuario");
    const campoPassword = $("login-password");
    const username = campoUsuario.value.trim();
    const password = campoPassword.value;

    // Validación de comodidad: el servidor vuelve a validar (API_CONTRATO §5)
    campoUsuario.classList.toggle("error", !username);
    campoPassword.classList.toggle("error", !password);
    if (!username || !password) {
      mostrarError("Ingrese su usuario y su contraseña.");
      return;
    }

    try {
      const usuario = await conCarga($("login-submit"), "Entrando…", () => iniciarSesion({ username, password }));
      mostrarError("");
      toast(`Sesión iniciada como ${ROLES[usuario.rol.nombre]}`, "success");
      alEntrarCallback();
    } catch (error) {
      mostrarError(mensajeDeError(error));
    } finally {
      campoPassword.value = "";
    }
  });
}
