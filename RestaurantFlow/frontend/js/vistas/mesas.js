/**
 * Pantalla de Mesas (proceso 2) · Administrador, Mesero
 * Backend real: E-07 GET /mesas.
 * Deshabilitados hasta una próxima iteración: E-08 asignar, E-09 liberar, E-19 trasladar
 * y E-44 check-in (para no mezclar ids reales con la simulación).
 */
import * as mesasSrv from "../servicios/mesas.js";
import {
  abrirModal, badge, botonProximamente, cerrarModal, estadoCargando, estadoError, estadoVacio, fecha, h,
} from "../ui/componentes.js";
import { navegar } from "../ui/rutas.js";

let raiz = null;
let filtro = "";
let mesas = [];

export function render(el) {
  raiz = el;
  el.innerHTML = `
    <div class="toolbar">
      <div class="filter-chips" id="mesa-filtros">
        ${[["", "Todas"], ["libre", "Libres"], ["ocupada", "Ocupadas"], ["reservada", "Reservadas"]]
          .map(([v, t]) => `<button class="chip ${v === filtro ? "active" : ""}" data-filtro="${v}">${t}</button>`).join("")}
      </div>
    </div>
    <div id="mesa-grid"></div>`;
  el.querySelector("#mesa-filtros").addEventListener("click", e => {
    const chip = e.target.closest("[data-filtro]");
    if (!chip) return;
    filtro = chip.dataset.filtro;
    el.querySelectorAll("#mesa-filtros .chip").forEach(c => c.classList.toggle("active", c === chip));
    cargar();
  });
  el.querySelector("#mesa-grid").addEventListener("click", e => {
    const card = e.target.closest("[data-mesa]");
    if (card) abrirAcciones(mesas.find(m => String(m.id) === card.dataset.mesa));
  });
  cargar();
}

async function cargar() {
  const grid = raiz.querySelector("#mesa-grid");
  estadoCargando(grid, "Cargando mesas…");
  try {
    mesas = await mesasSrv.listar({ estado: filtro || undefined });
    if (!mesas.length) return estadoVacio(grid, { titulo: "Sin mesas", texto: "No hay mesas con este estado." });
    grid.innerHTML = `<div class="mesa-grid">${mesas.map(m => `
      <button class="mesa-card ${h(m.estado)}" data-mesa="${h(m.id)}" aria-label="Mesa ${h(m.numero)}, ${h(m.estado)}">
        <div class="mesa-number">${h(m.numero)}</div>
        ${badge(m.estado)}
        <div class="mesa-capacity">${h(m.capacidad)} personas</div>
        ${m.pedido_abierto_id ? `<div class="text-xs" style="color:var(--registrado)">Pedido ${h(m.pedido_abierto_id)}</div>` : ""}
        ${m.estado === "reservada" && m.reserva_proxima ? `<div class="text-xs" style="color:var(--registrado)">${h(m.reserva_proxima.hora)} · ${h(m.reserva_proxima.nombre_cliente)}</div>` : ""}
      </button>`).join("")}</div>`;
  } catch (error) {
    estadoError(grid, error, cargar);
  }
}

function abrirAcciones(m) {
  const acciones = [];
  const proximamente = texto => botonProximamente(texto, "btn btn-secondary w-full");
  if (m.estado === "libre") acciones.push(proximamente("Asignar a un grupo")); // E-08
  if (m.estado === "ocupada" && m.pedido_abierto_id) {
    acciones.push(`<button class="btn btn-primary w-full" data-accion="pedido">Ver pedido ${h(m.pedido_abierto_id)}</button>`);
    acciones.push(proximamente("Trasladar pedido a otra mesa")); // E-19
  }
  if (m.estado === "ocupada" && !m.pedido_abierto_id) acciones.push(proximamente("Liberar mesa (sin consumo)")); // E-09
  if (m.estado === "reservada" && m.reserva_proxima) acciones.push(proximamente(`Check-in de ${m.reserva_proxima.nombre_cliente}`)); // E-44

  // E-07 devuelve la hora de la próxima reserva (sin fecha)
  const r = m.reserva_proxima;
  const cuerpo = abrirModal({
    titulo: `Mesa ${m.numero}`,
    cuerpo: `<div id="ma-form">
      <p class="text-sm mb-4">Estado: ${badge(m.estado)} · ${h(m.capacidad)} personas</p>
      ${r ? `<p class="text-sm mb-4">Próxima reserva: ${r.fecha ? `${h(fecha(r.fecha))} ` : ""}${h(r.hora)} · ${h(r.nombre_cliente)}</p>` : ""}
      ${m.estado === "ocupada" && m.pedido_abierto_id ? `<p class="form-hint mb-4">Esta mesa se libera sola cuando su cuenta queda pagada.</p>` : ""}
      <div class="flex flex-col gap-2">${acciones.join("")}</div></div>`,
    pie: `<button class="btn btn-ghost" data-cerrar-modal>Cerrar</button>`,
  });
  cuerpo.addEventListener("click", e => {
    const b = e.target.closest("[data-accion]");
    if (b?.dataset.accion === "pedido") {
      cerrarModal();
      navegar("pedidos");
    }
  });
}
