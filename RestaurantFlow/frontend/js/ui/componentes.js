/**
 * Componentes de interfaz compartidos: iconos, formatos, etiquetas, toasts,
 * modal genérico y estados de carga, lista vacía, éxito y error.
 * No llama a la API: las pantallas usan los servicios.
 */
import { CONFIG } from "../config.js";

/* ---------------------------------------------------------------- Iconos */
const ICONOS = {
    home: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
    "clipboard-list": `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/></svg>`,
    "layout-grid": `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>`,
    "chef-hat": `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z"/><path d="M6 17h12"/></svg>`,
    receipt: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/></svg>`,
    package: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`,
    truck: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`,
    wallet: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>`,
    calendar: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>`,
    shield: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg>`,
    users: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    search: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    plus: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>`,
    check: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
    x: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
    "log-out": `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>`,
    menu: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>`,
    clock: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    alert: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
  refresh: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>`,
  wifi: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h.01"/><path d="M8.5 16.43a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><path d="m2 2 20 20"/></svg>`,
};

export function icono(nombre) {
  return ICONOS[nombre] || "";
}

/* ---------------------------------------------------------------- Seguridad */
/** Escapa texto antes de insertarlo como HTML (evita inyección de código). */
export function h(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ---------------------------------------------------------------- Formatos */
export function dinero(n) {
  return new Intl.NumberFormat(CONFIG.LOCALE, { style: "currency", currency: CONFIG.MONEDA }).format(Number(n) || 0);
}

export function hora(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString(CONFIG.LOCALE, { hour: "2-digit", minute: "2-digit", timeZone: "America/Lima" });
}

export function fechaHora(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(CONFIG.LOCALE, { day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZone: "America/Lima" });
}

export function fecha(iso) {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export function haceMinutos(iso) {
  if (!iso) return "—";
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h ${min % 60} min`;
  return `${Math.floor(min / 1440)} d`;
}

export function cantidad(n, unidad) {
  const v = Number(n);
  return `${Number.isInteger(v) ? v : v.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")} ${unidad || ""}`.trim();
}

/* ---------------------------------------------------------------- Etiquetas */
export const ETIQUETAS = {
  registrado: "Registrado", en_preparacion: "En preparación", listo: "Listo", entregado: "Entregado", anulado: "Anulado",
  libre: "Libre", ocupada: "Ocupada", reservada: "Reservada",
  abierto: "Abierto", cerrado: "Cerrado",
  abierta: "Abierta", pagada: "Pagada", anulada: "Anulada",
  confirmada: "Confirmada", atendida: "Atendida", no_show: "No Show", cancelada: "Cancelada",
  cuadrado: "Cuadrada", observado: "Observada", conciliado: "Conciliada",
  exito: "Éxito", fallo: "Fallo",
  entrada: "Entrada", salida: "Salida", ajuste: "Ajuste",
  merma: "Merma", desperdicio: "Desperdicio", correccion: "Corrección",
  factura: "Factura", remision: "Remisión",
};

export const ROLES = { administrador: "Administrador", cajero: "Cajero", mesero: "Mesero", cocina_almacen: "Cocina/Almacén" };
export const METODOS = { efectivo: "Efectivo", tarjeta: "Tarjeta", transferencia_qr: "Transferencia / QR" };
export const TURNOS = { manana: "Mañana", tarde: "Tarde", noche: "Noche" };
export const CATEGORIAS = { entradas: "Entradas", fondos: "Fondos", bebidas: "Bebidas", postres: "Postres" };

export const OPERACIONES = {
  iniciar_sesion: "Iniciar sesión", cerrar_sesion: "Cerrar sesión", crear_pedido: "Crear pedido",
  modificar_pedido: "Modificar pedido", anular_pedido: "Anular pedido", enviar_cocina: "Enviar a cocina",
  marcar_listo: "Marcar listo", marcar_entregado: "Marcar entregado", asignar_mesa: "Asignar mesa",
  trasladar_pedido: "Trasladar pedido", liberar_mesa: "Liberar mesa", registrar_pago: "Registrar pago",
  aplicar_descuento: "Aplicar descuento", ajustar_inventario: "Ajustar inventario", registrar_recepcion: "Registrar recepción",
  abrir_caja: "Abrir caja", cerrar_caja: "Cerrar caja", conciliar_caja: "Conciliar caja", crear_reserva: "Crear reserva",
  checkin_reserva: "Check-in de reserva", no_show_reserva: "No Show", cancelar_reserva: "Cancelar reserva",
  crear_usuario: "Crear usuario", modificar_usuario: "Modificar usuario",
};

const CLASE_BADGE = {
  registrado: "badge-registrado", en_preparacion: "badge-preparacion", listo: "badge-listo", entregado: "badge-entregado",
  anulado: "badge-neutral", libre: "badge-libre", ocupada: "badge-ocupada", reservada: "badge-reservada",
  abierto: "badge-preparacion", cerrado: "badge-entregado", abierta: "badge-preparacion", pagada: "badge-listo",
  anulada: "badge-neutral", confirmada: "badge-listo", atendida: "badge-entregado", no_show: "badge-error",
  cancelada: "badge-neutral", cuadrado: "badge-listo", observado: "badge-aji", conciliado: "badge-entregado",
  exito: "badge-listo", fallo: "badge-error", entrada: "badge-listo", salida: "badge-preparacion", ajuste: "badge-aji",
};

export function etiqueta(codigo) {
  return ETIQUETAS[codigo] || codigo || "—";
}

export function badge(codigo) {
  return `<span class="badge ${CLASE_BADGE[codigo] || "badge-neutral"}">${h(etiqueta(codigo))}</span>`;
}

export function claseFranja(estado) {
  return { registrado: "registrado", en_preparacion: "preparacion", listo: "listo", entregado: "entregado" }[estado] || "registrado";
}

/* ---------------------------------------------------------------- Toasts */
export function toast(mensaje, tipo = "success") {
  const contenedor = document.getElementById("toast-container");
  const t = document.createElement("div");
  t.className = `toast ${tipo}`;
  t.setAttribute("role", tipo === "error" ? "alert" : "status");
  t.innerHTML = `<span>${h(mensaje)}</span>`;
  contenedor.appendChild(t);
  setTimeout(() => {
    t.style.opacity = "0";
    t.style.transform = "translateX(20px)";
    setTimeout(() => t.remove(), 250);
  }, tipo === "error" ? 5000 : 3200);
}

/* ---------------------------------------------------------------- Modal genérico */
const modal = () => document.getElementById("generic-modal");

/**
 * Abre el modal y devuelve su cuerpo.
 * @param titulo  texto del encabezado
 * @param cuerpo  HTML del contenido
 * @param pie     HTML de los botones
 * @param grande  true para formularios con varias columnas
 */
export function abrirModal({ titulo, cuerpo, pie = "", grande = false }) {
  document.getElementById("generic-modal-title").textContent = titulo;
  document.getElementById("generic-modal-body").innerHTML = cuerpo;
  document.getElementById("generic-modal-footer").innerHTML = pie;
  document.getElementById("generic-modal-box").classList.toggle("modal-lg", grande);
  modal().classList.add("open");
  const primerCampo = modal().querySelector(".modal-body input, .modal-body select, .modal-body textarea");
  setTimeout(() => primerCampo?.focus(), 50);
  return document.getElementById("generic-modal-body");
}

export function cerrarModal() {
  modal().classList.remove("open");
}

export function modalAbierto() {
  return modal().classList.contains("open");
}

/* ---------------------------------------------------------------- Estados */
export function estadoCargando(el, texto = "Cargando…") {
  el.innerHTML = `<div class="loading-state" role="status"><span class="spinner" aria-hidden="true"></span>${h(texto)}</div>`;
}

export function estadoVacio(el, { titulo, texto, accion = "" }) {
  el.innerHTML = `<div class="empty-state"><h3>${h(titulo)}</h3><p>${h(texto)}</p>${accion}</div>`;
}

/** Muestra un error de la API en una pantalla o sección, con opción de reintentar. */
export function estadoError(el, error, reintentar) {
  const sinConexion = error?.codigo === "SIN_CONEXION";
  el.innerHTML = `
    <div class="error-state" role="alert">
      ${icono(sinConexion ? "wifi" : "alert")}
      <div>
        <strong>${sinConexion ? "Sin conexión con la API" : "No se pudo completar la operación"}</strong>
        ${h(error?.message || "Error desconocido.")}
        ${sinConexion ? `<div class="text-xs" style="margin-top:4px">${error.origen === "simulacion"
          ? "Verifique que JSON Server esté en ejecución: <code>npx json-server db.json</code> (carpeta mock-api)"
          : "Verifique que el backend esté en ejecución: <code>npm run dev</code> (carpeta backend)"}</div>` : ""}
        ${reintentar ? `<div><button class="btn btn-sm btn-secondary" data-reintentar>${icono("refresh")} Reintentar</button></div>` : ""}
      </div>
    </div>`;
  if (reintentar) el.querySelector("[data-reintentar]").addEventListener("click", reintentar);
}

/* ---------------------------------------------------------------- Acciones pendientes */
export const AVISO_PROXIMA_ITERACION = "Disponible en una próxima iteración";

/**
 * Botón deshabilitado para una acción que el backend aún no implementa.
 * Muestra el aviso como texto visible y como descripción accesible.
 */
export function botonProximamente(texto, clase = "btn btn-sm btn-ghost") {
  return `<span class="flex flex-col" style="gap:2px">
    <button type="button" class="${h(clase)}" disabled aria-disabled="true" title="${h(AVISO_PROXIMA_ITERACION)}">${h(texto)}</button>
    <span class="form-hint text-xs">${h(AVISO_PROXIMA_ITERACION)}</span>
  </span>`;
}

/* ---------------------------------------------------------------- Formularios */
export function limpiarErrores(contenedor) {
  contenedor.querySelectorAll(".form-error[data-generado]").forEach(e => e.remove());
  contenedor.querySelectorAll(".error").forEach(e => e.classList.remove("error"));
  contenedor.querySelectorAll(".form-alert[data-generado]").forEach(e => e.remove());
}

/**
 * Muestra un error con el formato del contrato:
 * - cada elemento de detalles debajo del campo con data-campo igual;
 * - el mensaje general en un aviso al inicio del formulario.
 */
export function mostrarErrores(contenedor, error) {
  limpiarErrores(contenedor);
  const sinUbicar = [];
  (error.detalles || []).forEach(d => {
    const campo = contenedor.querySelector(`[data-campo="${CSS.escape(d.campo)}"]`);
    if (!campo) { sinUbicar.push(d); return; }
    campo.classList.add("error");
    const msg = document.createElement("span");
    msg.className = "form-error";
    msg.dataset.generado = "1";
    msg.textContent = d.mensaje;
    (campo.closest(".form-group") || campo.parentElement).appendChild(msg);
  });
  const aviso = document.createElement("div");
  aviso.className = "form-alert";
  aviso.dataset.generado = "1";
  aviso.setAttribute("role", "alert");
  aviso.innerHTML = `<strong>${h(error.message)}</strong>` +
    sinUbicar.map(d => `<div class="text-xs">${h(d.campo)}: ${h(d.mensaje)}</div>`).join("");
  contenedor.prepend(aviso);
  aviso.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/** Desactiva el botón mientras se espera la respuesta (estado de carga). */
export async function conCarga(boton, textoCargando, fn) {
  const original = boton.innerHTML;
  boton.disabled = true;
  boton.innerHTML = `<span class="spinner" style="width:16px;height:16px;border-width:2px" aria-hidden="true"></span> ${h(textoCargando)}`;
  try {
    return await fn();
  } finally {
    boton.disabled = false;
    boton.innerHTML = original;
  }
}

export function numero(valor) {
  if (valor === "" || valor === null || valor === undefined) return NaN;
  return Number(String(valor).replace(",", "."));
}

export function opciones(lista, { valor = "id", texto, seleccionado = null, vacio = null }) {
  return (vacio !== null ? `<option value="">${h(vacio)}</option>` : "") +
    lista.map(x => {
      const v = typeof valor === "function" ? valor(x) : x[valor];
      return `<option value="${h(v)}" ${String(v) === String(seleccionado) ? "selected" : ""}>${h(texto(x))}</option>`;
    }).join("");
}

/** Fecha de hoy en Lima (AAAA-MM-DD), para filtros de pantalla. */
export function hoyLima() {
  return new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
}
