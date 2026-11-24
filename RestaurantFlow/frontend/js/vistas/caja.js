/**
 * Pantalla de Caja (proceso 7) · Cajero y Administrador
 * Endpoints: E-36 GET /turnos-caja · E-37 GET /turnos-caja/{id} · E-38 POST /turnos-caja
 *            E-39 POST /turnos-caja/{id}/arqueos (cierre ciego) · E-40 PATCH /turnos-caja/{id} (conciliar)
 */
import { rolActual } from "../api/sesion.js";
import { usuarioSimulado } from "../simulacion/servidor.js"; // SIMULACIÓN: usuario de JSON Server (D2)
import * as turnosSrv from "../servicios/turnosCaja.js";
import {
  abrirModal, badge, cerrarModal, conCarga, dinero, estadoCargando, estadoError, estadoVacio, fecha, fechaHora, h, hora,
  limpiarErrores, METODOS, mostrarErrores, numero, toast, TURNOS,
} from "../ui/componentes.js";

const esAdmin = () => rolActual() === "administrador";
let raiz = null;
let filtroEstado = "";

export function render(el) {
  raiz = el;
  el.innerHTML = `<div id="cj-actual" class="mb-6"></div>
    <div class="toolbar">
      <h3 class="card-title" style="margin-right:auto">${esAdmin() ? "Turnos de todos los cajeros" : "Mis turnos"}</h3>
      <div class="filter-chips" id="cj-filtros">
        ${[["", "Todos"], ["observado", "Observados"], ["cuadrado", "Cuadrados"], ["conciliado", "Conciliados"]]
          .map(([v, t]) => `<button class="chip ${v === filtroEstado ? "active" : ""}" data-filtro="${v}">${t}</button>`).join("")}
      </div>
    </div>
    <div id="cj-historial"></div>`;
  el.querySelector("#cj-filtros").addEventListener("click", e => {
    const chip = e.target.closest("[data-filtro]");
    if (!chip) return;
    filtroEstado = chip.dataset.filtro;
    el.querySelectorAll("#cj-filtros .chip").forEach(c => c.classList.toggle("active", c === chip));
    cargarHistorial();
  });
  el.querySelector("#cj-historial").addEventListener("click", e => {
    const ver = e.target.closest("[data-ver]");
    const conc = e.target.closest("[data-conciliar]");
    if (ver) verTurno(ver.dataset.ver);
    if (conc) abrirConciliacion(conc.dataset.conciliar);
  });
  cargarActual();
  cargarHistorial();
}

/* ------------------------------------------------------------ Turno propio: apertura o cierre */
async function cargarActual() {
  const cont = raiz.querySelector("#cj-actual");
  estadoCargando(cont, "Buscando su turno abierto…");
  try {
    const abiertos = await turnosSrv.listar({ estado: "abierto", cajero_id: usuarioSimulado().id }); // SIMULACIÓN: usuario de JSON Server (D2)
    const propio = abiertos.find(t => String(t.cajero_id) === String(usuarioSimulado().id)); // SIMULACIÓN: usuario de JSON Server (D2)
    if (propio) dibujarCierre(cont, await turnosSrv.obtener(propio.id));
    else dibujarApertura(cont);
  } catch (error) {
    estadoError(cont, error, cargarActual);
  }
}

function dibujarApertura(cont) {
  cont.innerHTML = `<form class="card" id="ap-form" novalidate>
    <div class="card-header"><span class="card-title">Apertura de caja</span><span class="badge badge-neutral">Sin turno abierto</span></div>
    <p class="text-sm mb-4" style="color:var(--registrado)">Para registrar pagos debe abrir su turno con el efectivo inicial de la caja.</p>
    <div class="form-row">
      <div class="form-group"><label class="form-label" for="ap-turno">Turno</label>
        <select class="select" id="ap-turno" data-campo="turno"><option value="">Seleccione</option>
          ${Object.entries(TURNOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></div>
      <div class="form-group"><label class="form-label" for="ap-fondo">Fondo inicial en efectivo (S/)</label>
        <input class="input tabular" id="ap-fondo" type="number" step="0.01" min="0" placeholder="200.00" data-campo="fondo_inicial"></div>
    </div>
    <button class="btn btn-primary" type="submit">Abrir caja</button>
  </form>`;
  cont.querySelector("#ap-form").addEventListener("submit", async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const turno = form.querySelector("#ap-turno").value;
    const fondo_inicial = numero(form.querySelector("#ap-fondo").value);
    const errores = [];
    if (!turno) errores.push({ campo: "turno", mensaje: "Seleccione el turno" });
    if (!(fondo_inicial >= 0)) errores.push({ campo: "fondo_inicial", mensaje: "Ingrese el fondo (0 o más)" });
    if (errores.length) return mostrarErrores(form, { message: "Complete los campos obligatorios.", detalles: errores });
    limpiarErrores(form);
    try {
      await conCarga(form.querySelector("button[type=submit]"), "Abriendo…", () => turnosSrv.abrir({ turno, fondo_inicial }));
      toast("Caja abierta. Ya puede registrar pagos.", "success");
      cargarActual();
      cargarHistorial();
    } catch (error) { mostrarErrores(form, error); }
  });
}

function dibujarCierre(cont, t) {
  cont.innerHTML = `<div class="card">
    <div class="card-header"><span class="card-title">Turno ${h(TURNOS[t.turno].toLowerCase())} del ${fecha(t.fecha)}</span><span class="badge badge-aji">Abierto</span></div>
    <p class="text-sm mb-4">Abierto a las ${hora(t.abierto_en)} · fondo inicial ${dinero(t.fondo_inicial)} · ${t.pagos.length} pago(s) registrados</p>
    ${t.pagos.length ? `<div class="table-wrap mb-4"><table><thead><tr><th>Hora</th><th>Cuenta</th><th>Método</th><th>Monto</th><th>Propina</th></tr></thead>
      <tbody>${t.pagos.map(p => `<tr><td>${hora(p.fecha_hora)}</td><td>${h(p.cuenta_id)}</td><td>${h(METODOS[p.metodo])}</td>
        <td class="tabular">${dinero(p.monto)}</td><td class="tabular">${dinero(p.propina)}</td></tr>`).join("")}</tbody></table></div>` : ""}
    <form id="ci-form" novalidate>
      <div class="card-header" style="padding:0;border:none"><span class="card-title">Cierre de caja</span><span class="badge badge-aji">Ciego</span></div>
      <p class="text-sm mb-4" style="color:var(--registrado)">Cuente el dinero y declare los montos <strong>sin ver el valor esperado del sistema</strong>. Si hay diferencia, la caja quedará «Observada».</p>
      <div class="form-row">
        ${Object.entries(METODOS).map(([v, t]) => `<div class="form-group"><label class="form-label" for="ci-${v}">${t} (S/)</label>
          <input class="input tabular" id="ci-${v}" type="number" step="0.01" min="0" placeholder="0.00" data-campo="${v}"></div>`).join("")}
      </div>
      <button class="btn btn-primary" type="submit">Cerrar caja</button>
    </form>
  </div>`;
  cont.querySelector("#ci-form").addEventListener("submit", async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const arqueos = Object.keys(METODOS).map(m => ({ metodo_pago: m, monto_declarado: numero(form.querySelector(`#ci-${m}`).value) }));
    const errores = arqueos.filter(a => !(a.monto_declarado >= 0)).map(a => ({ campo: a.metodo_pago, mensaje: "Ingrese el monto contado (0 si no hubo)" }));
    if (errores.length) return mostrarErrores(form, { message: "Declare los tres montos.", detalles: errores });
    limpiarErrores(form);
    try {
      const r = await conCarga(form.querySelector("button[type=submit]"), "Cerrando…", () => turnosSrv.cerrar(t.id, arqueos));
      toast(r.mensaje, r.estado === "cuadrado" ? "success" : "warning");
      mostrarResultado(r);
      cargarActual();
      cargarHistorial();
    } catch (error) { mostrarErrores(form, error); }
  });
}

function tablaArqueos(t) {
  return `<div class="table-wrap mb-4"><table><thead><tr><th>Método</th><th>Declarado</th>${esAdmin() ? "<th>Esperado</th>" : ""}<th>Diferencia</th></tr></thead>
    <tbody>${t.arqueos.map(a => `<tr><td>${h(METODOS[a.metodo_pago])}</td><td class="tabular">${dinero(a.monto_declarado)}</td>
      ${esAdmin() ? `<td class="tabular">${dinero(a.monto_esperado)}</td>` : ""}
      <td class="tabular font-semibold" style="color:${a.diferencia === 0 ? "var(--listo)" : "var(--error)"}">${a.diferencia > 0 ? "+" : ""}${dinero(a.diferencia)}</td></tr>`).join("")}</tbody></table></div>`;
}

function mostrarResultado(t) {
  abrirModal({
    titulo: t.estado === "cuadrado" ? "Caja cuadrada" : "Caja observada",
    cuerpo: `<p class="text-sm mb-4">${badge(t.estado)} ${h(t.mensaje || "")}</p>${tablaArqueos(t)}
      <p class="form-hint">Diferencia positiva: sobrante. Negativa: faltante.</p>`,
    pie: `<button class="btn btn-primary" data-cerrar-modal>Entendido</button>`,
  });
}

/* ------------------------------------------------------------ Historial, detalle y conciliación */
async function cargarHistorial() {
  const cont = raiz.querySelector("#cj-historial");
  estadoCargando(cont, "Cargando turnos…");
  try {
    const turnos = (await turnosSrv.listar({ estado: filtroEstado || undefined })).filter(t => t.estado !== "abierto" || esAdmin());
    if (!turnos.length) return estadoVacio(cont, { titulo: "Sin turnos", texto: "No hay turnos con este filtro." });
    cont.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Fecha</th><th>Turno</th>${esAdmin() ? "<th>Cajero</th>" : ""}<th>Cierre</th><th>Resultado</th><th></th></tr></thead>
      <tbody>${turnos.map(t => `<tr>
        <td class="tabular">${fecha(t.fecha)}</td><td>${h(TURNOS[t.turno])}</td>
        ${esAdmin() ? `<td>${h(t.cajero_nombre)}</td>` : ""}
        <td class="tabular">${t.cerrado_en ? fechaHora(t.cerrado_en) : "—"}</td>
        <td>${t.estado === "abierto" ? `<span class="badge badge-aji">Abierto</span>` : badge(t.estado)}</td>
        <td class="td-actions">
          <button class="btn btn-sm btn-ghost" data-ver="${h(t.id)}">Ver</button>
          ${esAdmin() && t.estado === "observado" ? `<button class="btn btn-sm btn-primary" data-conciliar="${h(t.id)}">Conciliar</button>` : ""}
        </td></tr>`).join("")}</tbody></table></div>`;
  } catch (error) {
    estadoError(cont, error, cargarHistorial);
  }
}

async function verTurno(id) {
  const cuerpo = abrirModal({ titulo: "Turno de caja", grande: true, cuerpo: `<div id="tv-cont"></div>`,
                              pie: `<button class="btn btn-ghost" data-cerrar-modal>Cerrar</button>` });
  const cont = cuerpo.querySelector("#tv-cont");
  estadoCargando(cont);
  try {
    const t = await turnosSrv.obtener(id);
    document.getElementById("generic-modal-title").textContent = `Turno ${TURNOS[t.turno].toLowerCase()} del ${fecha(t.fecha)} · ${t.cajero_nombre}`;
    cont.innerHTML = `
      <p class="text-sm mb-4">${t.estado === "abierto" ? `<span class="badge badge-aji">Abierto</span>` : badge(t.estado)} · fondo inicial ${dinero(t.fondo_inicial)}</p>
      ${t.resumen_por_metodo ? `<h3 class="card-title mb-4">Pagos por método (incluye propinas)</h3>
        <div class="stats-grid">${t.resumen_por_metodo.map(r => `<div class="stat-card"><div class="stat-label">${h(METODOS[r.metodo_pago])}</div>
          <div class="stat-value text-lg">${dinero(r.total)}</div><div class="stat-meta">${r.cantidad_pagos} pago(s)</div></div>`).join("")}</div>`
        : `<div class="form-alert info mb-4">Los totales por método se muestran después de cerrar el turno (cierre ciego).</div>`}
      ${t.arqueos.length ? `<h3 class="card-title mb-4">Arqueo</h3>${tablaArqueos(t)}` : ""}
      ${t.estado === "conciliado" ? `<p class="text-sm">Conciliado por ${h(t.conciliado_por_nombre)}: ${h(t.observacion_conciliacion)}</p>` : ""}`;
    if (esAdmin() && t.estado === "observado") {
      document.getElementById("generic-modal-footer").insertAdjacentHTML("beforeend", `<button class="btn btn-primary" id="tv-conciliar">Conciliar</button>`);
      document.getElementById("tv-conciliar").addEventListener("click", () => abrirConciliacion(id));
    }
  } catch (error) {
    estadoError(cont, error, () => verTurno(id));
  }
}

function abrirConciliacion(id) {
  const cuerpo = abrirModal({
    titulo: "Conciliar turno observado",
    cuerpo: `<form id="co-form" novalidate>
      <p class="text-sm mb-4">Explique cómo se resolvió la diferencia: repuesta por el cajero, error de digitación, etc.</p>
      <div class="form-group"><label class="form-label" for="co-obs">Observación</label>
        <textarea class="textarea" id="co-obs" maxlength="300" data-campo="observacion_conciliacion"></textarea></div></form>`,
    pie: `<button class="btn btn-ghost" data-cerrar-modal>Cancelar</button><button class="btn btn-primary" id="co-guardar">Conciliar</button>`,
  });
  document.getElementById("co-guardar").addEventListener("click", async ev => {
    const form = cuerpo.querySelector("#co-form");
    const obs = form.querySelector("#co-obs").value.trim();
    if (obs.length < 5) return mostrarErrores(form, { message: "Escriba la observación.", detalles: [{ campo: "observacion_conciliacion", mensaje: "De 5 a 300 caracteres" }] });
    try {
      await conCarga(ev.currentTarget, "Guardando…", () => turnosSrv.conciliar(id, { observacion_conciliacion: obs }));
      cerrarModal();
      toast("Turno conciliado", "success");
      cargarHistorial();
    } catch (error) { mostrarErrores(form, error); }
  });
}
