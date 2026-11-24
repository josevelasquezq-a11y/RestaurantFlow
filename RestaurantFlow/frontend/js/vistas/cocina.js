/**
 * Pantalla de Cocina (KDS, proceso 3) · Cocina/Almacén y Administrador
 * Endpoints: E-21 GET /detalles-pedido · E-22 PATCH /detalles-pedido/{id} (listo)
 * "Entregar" se hace desde Pedidos (D-02). Se actualiza sola cada 10 s (RNF-03).
 */
import { CONFIG } from "../config.js";
import * as detallesSrv from "../servicios/detallesPedido.js";
import { conCarga, estadoCargando, estadoError, estadoVacio, h, haceMinutos, icono, toast } from "../ui/componentes.js";

let raiz = null;
let filtro = "";
let temporizador = null;
let primeraCarga = true;

export function render(el) {
  raiz = el;
  primeraCarga = true;
  el.innerHTML = `
    <div class="toolbar">
      <div class="filter-chips" id="kds-filtros">
        ${[["", "Todos"], ["en_preparacion", "En preparación"], ["listo", "Listos"]]
          .map(([v, t]) => `<button class="chip ${v === filtro ? "active" : ""}" data-filtro="${v}">${t}</button>`).join("")}
      </div>
      <span class="text-sm" id="kds-resumen" style="color:var(--registrado)"></span>
    </div>
    <div id="kds-tablero"></div>`;
  el.querySelector("#kds-filtros").addEventListener("click", e => {
    const chip = e.target.closest("[data-filtro]");
    if (!chip) return;
    filtro = chip.dataset.filtro;
    el.querySelectorAll("#kds-filtros .chip").forEach(c => c.classList.toggle("active", c === chip));
    cargar();
  });
  el.querySelector("#kds-tablero").addEventListener("click", async e => {
    const b = e.target.closest("[data-listo]");
    if (!b) return;
    try {
      await conCarga(b, "…", () => detallesSrv.marcarListo(b.dataset.listo));
      toast("Producto listo. El mesero ya puede entregarlo.", "success");
      cargar();
    } catch (error) {
      toast(error.message, "error");
      cargar();
    }
  });
  cargar();
  temporizador = setInterval(cargar, CONFIG.INTERVALO_COCINA_MS);
}

export function destruir() {
  clearInterval(temporizador);
  temporizador = null;
}

async function cargar() {
  const tablero = raiz?.querySelector("#kds-tablero");
  if (!tablero) return;
  if (primeraCarga) estadoCargando(tablero, "Cargando comandas de cocina…");
  try {
    const items = await detallesSrv.listarCocina();
    primeraCarga = false;
    const visibles = items.filter(i => !filtro || i.estado === filtro);
    raiz.querySelector("#kds-resumen").textContent =
      `${items.filter(i => i.estado === "en_preparacion").length} en preparación · ${items.filter(i => i.estado === "listo").length} listos`;
    if (!visibles.length) {
      return estadoVacio(tablero, { titulo: "Cocina en calma", texto: "No hay productos pendientes con este filtro." });
    }
    // Agrupa por pedido para mantener el ticket como unidad visual
    const grupos = new Map();
    visibles.forEach(i => { if (!grupos.has(i.pedido_id)) grupos.set(i.pedido_id, []); grupos.get(i.pedido_id).push(i); });
    tablero.innerHTML = `<div class="kds-board">${[...grupos.entries()].map(([pedidoId, lista]) => {
      const preparando = lista.some(i => i.estado === "en_preparacion");
      return `<div class="ticket">
        <div class="ticket-stripe ${preparando ? "preparacion" : "listo"}"></div>
        <div class="ticket-body">
          <div class="ticket-header">
            <div class="ticket-number">${h(pedidoId)}</div>
            <div class="ticket-meta"><span style="font-weight:600">Mesa ${h(lista[0].mesa_numero)}</span>
              <span class="ticket-timer">${icono("clock")} ${haceMinutos(lista[0].enviado_en)}</span></div>
          </div>
          <div class="ticket-items">${lista.map(i => `
            <div class="ticket-item">
              <span class="ticket-item-qty">${i.cantidad}×</span>
              <span class="ticket-item-name">${h(i.producto_nombre)}${i.observacion ? ` <em>(${h(i.observacion)})</em>` : ""}</span>
              ${i.estado === "en_preparacion"
                ? `<button class="btn btn-sm btn-primary" data-listo="${h(i.id)}">Listo</button>`
                : `<span class="badge badge-listo">Listo</span>`}
            </div>`).join("")}</div>
        </div>
      </div>`;
    }).join("")}</div>`;
  } catch (error) {
    estadoError(tablero, error, cargar);
  }
}
