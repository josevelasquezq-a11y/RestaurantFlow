/**
 * Punto de entrada del frontend: sesión, menú por rol, navegación entre pantallas,
 * modal genérico y modal de PIN. Las pantallas viven en js/vistas y solo usan js/servicios.
 */
import { alCerrarSesionPorServidor } from "./api/cliente.js";
import { obtenerSesion, rolActual, usuarioActual } from "./api/sesion.js";
import { cerrarSesion } from "./servicios/auth.js";
import { prepararUsuarioSimulado } from "./simulacion/servidor.js";
import { cerrarModal, h, icono, ROLES, toast } from "./ui/componentes.js";
import { iniciarPin } from "./ui/pin.js";
import { MENU_POR_ROL, PANTALLAS, puedeVer, registrarNavegador } from "./ui/rutas.js";
import * as login from "./vistas/login.js";
import * as dashboard from "./vistas/dashboard.js";
import * as pedidos from "./vistas/pedidos.js";
import * as mesas from "./vistas/mesas.js";
import * as cocina from "./vistas/cocina.js";
import * as cuentas from "./vistas/cuentas.js";
import * as inventario from "./vistas/inventario.js";
import * as compras from "./vistas/compras.js";
import * as caja from "./vistas/caja.js";
import * as reservas from "./vistas/reservas.js";
import * as auditoria from "./vistas/auditoria.js";
import * as usuarios from "./vistas/usuarios.js";

const VISTAS = { dashboard, pedidos, mesas, cocina, cuentas, inventario, compras, caja, reservas, auditoria, usuarios };

let vistaActual = null;
let idActual = "dashboard";
let cerrandoSesion = false;

const $ = id => document.getElementById(id);

function mostrarLogin(mensaje = "") {
  vistaActual?.destruir?.();
  vistaActual = null;
  cerrarModal();
  $("app-shell").classList.add("hidden");
  $("login-screen").classList.remove("hidden");
  login.render({ alEntrar: mostrarApp, mensaje });
}

async function mostrarApp() {
  $("login-screen").classList.add("hidden");
  $("app-shell").classList.remove("hidden");
  dibujarUsuario();
  dibujarMenu();
  // SIMULACIÓN: reemplazar en el Laboratorio 5. Resuelve el usuario de JSON Server con el mismo username
  // para los procesos que siguen simulados; si JSON Server no responde, esos procesos mostrarán su error.
  await prepararUsuarioSimulado();
  navegar("dashboard");
}

/** 401 del backend real: el cliente ya borró la sesión local; se vuelve al inicio con el mensaje del servidor. */
function alExpirarSesion(mensaje) {
  if (cerrandoSesion || $("app-shell").classList.contains("hidden")) return;
  mostrarLogin(mensaje);
}

function dibujarUsuario() {
  const u = usuarioActual();
  const iniciales = u.nombre_completo.split(" ").map(p => p[0]).join("").slice(0, 2);
  $("user-chip").innerHTML = `
    <div class="user-avatar">${h(iniciales)}</div>
    <div class="user-info">
      <div class="user-name">${h(u.nombre_completo)}</div>
      <div class="user-role">${h(ROLES[u.rol.nombre])}</div>
    </div>`;
}

function dibujarMenu() {
  const visibles = PANTALLAS.filter(p => (MENU_POR_ROL[rolActual()] || []).includes(p.id));
  const boton = (p, clase) => `
    <button class="${clase} ${p.id === idActual ? "active" : ""}" data-view="${p.id}">
      ${icono(p.icono)}<span>${h(p.titulo)}</span>
    </button>`;
  $("sidebar-nav").innerHTML = visibles.map(p => boton(p, "nav-item")).join("");
  $("bottom-nav").innerHTML = visibles.slice(0, 4).map(p => boton(p, "bottom-nav-item")).join("");
}

function navegar(id, parametros = {}) {
  if (!obtenerSesion()) return mostrarLogin();
  if (!puedeVer(rolActual(), id)) {
    toast("Su rol no tiene acceso a esa pantalla.", "error");
    id = "dashboard";
  }
  vistaActual?.destruir?.();
  idActual = id;
  cerrarModal();
  document.querySelectorAll(".nav-item, .bottom-nav-item").forEach(el => el.classList.toggle("active", el.dataset.view === id));
  $("topbar-title").textContent = PANTALLAS.find(p => p.id === id).titulo;
  const contenedor = $("content");
  contenedor.innerHTML = "";
  vistaActual = VISTAS[id];
  vistaActual.render(contenedor, parametros);
  document.querySelector(".sidebar").classList.remove("open");
  document.querySelector(".sidebar-overlay").classList.remove("open");
}

function enlazarEventosGlobales() {
  document.addEventListener("click", e => {
    const vista = e.target.closest("[data-view]");
    if (vista) navegar(vista.dataset.view);
    if (e.target.closest("[data-cerrar-modal]")) cerrarModal();
  });
  $("generic-modal").addEventListener("click", e => { if (e.target.id === "generic-modal") cerrarModal(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !$("pin-modal").classList.contains("open")) cerrarModal();
  });
  $("menu-toggle").addEventListener("click", () => {
    document.querySelector(".sidebar").classList.add("open");
    document.querySelector(".sidebar-overlay").classList.add("open");
  });
  document.querySelector(".sidebar-overlay").addEventListener("click", () => {
    document.querySelector(".sidebar").classList.remove("open");
    document.querySelector(".sidebar-overlay").classList.remove("open");
  });
  $("btn-logout").addEventListener("click", async () => {
    vistaActual?.destruir?.();
    vistaActual = null;
    cerrandoSesion = true;
    try {
      await cerrarSesion(); // E-02; la sesión local se limpia aunque la llamada falle
    } finally {
      cerrandoSesion = false;
    }
    toast("Sesión cerrada", "success");
    mostrarLogin();
  });
}

function reloj() {
  const actualizar = () => {
    $("live-clock").textContent = new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", timeZone: "America/Lima" });
  };
  actualizar();
  setInterval(actualizar, 30000);
}

registrarNavegador(navegar);
alCerrarSesionPorServidor(alExpirarSesion);
iniciarPin();
enlazarEventosGlobales();
reloj();
if (obtenerSesion()) mostrarApp();
else mostrarLogin();
