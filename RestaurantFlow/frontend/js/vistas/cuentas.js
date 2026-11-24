/**
 * Pantalla de Cuentas y pagos (proceso 4)
 * Endpoints: E-24 GET /cuentas · E-25 GET /cuentas/{id} · E-26 PATCH /cuentas/{id} · E-27 POST /pagos
 * El mesero solo consulta (D-04, D-28). Cobrar y descontar: cajero y administrador.
 */
import { rolActual } from "../api/sesion.js";
import * as cuentasSrv from "../servicios/cuentas.js";
import * as pagosSrv from "../servicios/pagos.js";
import {
  abrirModal, badge, cerrarModal, conCarga, dinero, estadoCargando, estadoError, estadoVacio, h, hora, icono,
  limpiarErrores, METODOS, mostrarErrores, numero, toast,
} from "../ui/componentes.js";
import { solicitarPin } from "../ui/pin.js";

const cobra = () => ["administrador", "cajero"].includes(rolActual());

let raiz = null;
let filtro = "abierta";
let busqueda = "";

export function render(el) {
  raiz = el;
  el.innerHTML = `
    ${!cobra() ? `<div class="form-alert info">Vista de solo lectura: el cobro lo registra el cajero.</div>` : ""}
    <div class="toolbar">
      <div class="search">${icono("search")}
        <input class="input" type="search" id="cta-busqueda" placeholder="Buscar por mesa o pedido…" aria-label="Buscar cuenta"></div>
      <div class="filter-chips" id="cta-filtros">
        ${[["abierta", "Abiertas"], ["pagada", "Pagadas"], ["", "Todas"]]
          .map(([v, t]) => `<button class="chip ${v === filtro ? "active" : ""}" data-filtro="${v}">${t}</button>`).join("")}
      </div>
    </div>
    <div id="cta-lista"></div>`;
  el.querySelector("#cta-filtros").addEventListener("click", e => {
    const chip = e.target.closest("[data-filtro]");
    if (!chip) return;
    filtro = chip.dataset.filtro;
    el.querySelectorAll("#cta-filtros .chip").forEach(c => c.classList.toggle("active", c === chip));
    cargar();
  });
  el.querySelector("#cta-busqueda").addEventListener("input", e => { busqueda = e.target.value.trim().toLowerCase(); cargar(); });
  el.querySelector("#cta-lista").addEventListener("click", e => {
    const b = e.target.closest("[data-cuenta]");
    if (b) abrirCuenta(b.dataset.cuenta);
  });
  cargar();
}

async function cargar() {
  const lista = raiz.querySelector("#cta-lista");
  estadoCargando(lista, "Cargando cuentas…");
  try {
    let cuentas = await cuentasSrv.listar({ estado: filtro || undefined });
    if (busqueda) cuentas = cuentas.filter(c => String(c.pedido_id).toLowerCase().includes(busqueda) || String(c.mesa_numero) === busqueda || `mesa ${c.mesa_numero}`.includes(busqueda));
    if (!cuentas.length) return estadoVacio(lista, { titulo: "Sin cuentas", texto: "No hay cuentas con este filtro." });
    lista.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Pedido</th><th>Mesa</th><th>Total</th><th>Pagado</th><th>Saldo</th><th>Estado</th><th></th></tr></thead>
      <tbody>${cuentas.map(c => `<tr>
        <td class="font-semibold">${h(c.pedido_id)}</td>
        <td>Mesa ${h(c.mesa_numero)}</td>
        <td class="tabular">${dinero(c.total)}</td>
        <td class="tabular">${dinero(c.total_pagado)}</td>
        <td class="tabular font-semibold" style="color:${c.saldo > 0 ? "var(--error)" : "var(--listo)"}">${dinero(c.saldo)}</td>
        <td>${badge(c.estado)}</td>
        <td class="td-actions"><button class="btn btn-sm ${cobra() && c.estado === "abierta" ? "btn-primary" : "btn-ghost"}" data-cuenta="${h(c.id)}">
          ${cobra() && c.estado === "abierta" ? "Cobrar" : "Ver"}</button></td>
      </tr>`).join("")}</tbody></table></div>`;
  } catch (error) {
    estadoError(lista, error, cargar);
  }
}

/* ------------------------------------------------------------ Detalle de la cuenta (E-25) */
async function abrirCuenta(id) {
  const cuerpo = abrirModal({ titulo: "Cuenta", grande: true, cuerpo: `<div id="cd-cont"></div>`,
                              pie: `<button class="btn btn-ghost" data-cerrar-modal>Cerrar</button>` });
  const cont = cuerpo.querySelector("#cd-cont");
  estadoCargando(cont);
  let c;
  try { c = await cuentasSrv.obtener(id); } catch (error) { return estadoError(cont, error, () => abrirCuenta(id)); }
  document.getElementById("generic-modal-title").textContent = `Cuenta del pedido ${c.pedido_id} · Mesa ${c.mesa_numero}`;
  const abierta = c.estado === "abierta";

  cont.innerHTML = `
    <p class="text-sm mb-4">${badge(c.estado)}</p>
    <div class="table-wrap mb-4"><table>
      <thead><tr><th>Producto</th><th>Cant.</th><th>P. unit.</th><th>Importe</th><th>Estado</th></tr></thead>
      <tbody>${c.detalles.map(d => `<tr style="${d.estado === "anulado" ? "text-decoration:line-through;color:var(--registrado)" : ""}">
        <td>${h(d.producto_nombre)}${d.pago_id ? ` <span class="badge badge-listo">Pagado</span>` : ""}</td>
        <td class="tabular">${d.cantidad}</td><td class="tabular">${dinero(d.precio_unitario)}</td>
        <td class="tabular">${dinero(d.importe)}</td><td>${badge(d.estado)}</td></tr>`).join("")}</tbody>
    </table></div>
    <div class="totals mb-4">
      <div><span>Productos</span><span>${dinero(c.subtotal_productos)}</span></div>
      ${c.descuento_monto > 0 ? `<div style="color:var(--error)"><span>Descuento (${h(c.descuento_motivo)}; autorizó ${h(c.descuento_autorizado_por_nombre)})</span><span>− ${dinero(c.descuento_monto)}</span></div>` : ""}
      <div class="total-final"><span>Total</span><span>${dinero(c.total)}</span></div>
      <div style="color:var(--registrado)"><span>Valor de venta</span><span>${dinero(c.subtotal_sin_impuesto)}</span></div>
      <div style="color:var(--registrado)"><span>IGV incluido (${c.tasa_impuesto}%)</span><span>${dinero(c.impuesto_incluido)}</span></div>
      <div><span>Pagado</span><span>${dinero(c.total_pagado)}</span></div>
      ${c.total_propinas > 0 ? `<div style="color:var(--registrado)"><span>Propinas (aparte del saldo)</span><span>${dinero(c.total_propinas)}</span></div>` : ""}
      <div class="total-final" style="color:${c.saldo > 0 ? "var(--error)" : "var(--listo)"}"><span>Saldo pendiente</span><span>${dinero(c.saldo)}</span></div>
    </div>
    ${c.pagos.length ? `<h3 class="card-title mb-4">Pagos registrados</h3>
      <div class="table-wrap mb-4"><table><thead><tr><th>Hora</th><th>Método</th><th>Monto</th><th>Propina</th><th>Referencia</th><th>Cajero</th></tr></thead>
      <tbody>${c.pagos.map(p => `<tr><td>${hora(p.fecha_hora)}</td><td>${h(METODOS[p.metodo])}${p.detalle_pedido_ids?.length ? ` <span class="badge badge-neutral">Por productos</span>` : ""}</td>
        <td class="tabular">${dinero(p.monto)}</td><td class="tabular">${dinero(p.propina)}</td><td>${h(p.referencia || "—")}</td><td>${h(p.cajero_nombre || "—")}</td></tr>`).join("")}</tbody></table></div>` : ""}
    ${abierta && cobra() ? `<div class="flex gap-2" style="flex-wrap:wrap">
      <button class="btn btn-primary" id="cd-pagar">Registrar pago</button>
      <button class="btn btn-secondary" id="cd-descuento">Aplicar descuento (PIN de administrador)</button></div>` : ""}`;

  cont.querySelector("#cd-pagar")?.addEventListener("click", () => abrirPago(c));
  cont.querySelector("#cd-descuento")?.addEventListener("click", () => abrirDescuento(c));
}

/* ------------------------------------------------------------ Registrar pago (E-27) */
function abrirPago(c) {
  const pagables = c.detalles.filter(d => d.estado !== "anulado" && !d.pago_id);
  const cuerpo = abrirModal({
    titulo: `Registrar pago · Saldo ${dinero(c.saldo)}`, grande: true,
    cuerpo: `<form id="pg-form" novalidate>
      <div class="form-group"><span class="form-label">Forma de división</span>
        <div class="filter-chips" id="pg-modo">
          <button type="button" class="chip active" data-modo="monto">Por monto</button>
          <button type="button" class="chip" data-modo="productos" ${pagables.length ? "" : "disabled"}>Por productos</button>
        </div></div>
      <div class="form-group hidden" id="pg-productos" data-campo="detalle_pedido_ids">
        <span class="form-label">Productos que paga esta persona</span>
        <div class="line-list">${pagables.map(d => `<label class="line-item line-check">
          <input type="checkbox" value="${h(d.id)}" data-importe="${d.importe}">
          <span style="flex:1">${d.cantidad}× ${h(d.producto_nombre)}</span><span class="tabular">${dinero(d.importe)}</span></label>`).join("")}</div>
        <span class="form-hint">Se pagan platos completos. Para repartir un plato entre varias personas use «Por monto».</span>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label" for="pg-monto">Monto a pagar (S/)</label>
          <input class="input tabular" id="pg-monto" type="number" step="0.01" min="0.01" value="${c.saldo.toFixed(2)}" data-campo="monto"></div>
        <div class="form-group"><label class="form-label" for="pg-propina">Propina (S/)</label>
          <input class="input tabular" id="pg-propina" type="number" step="0.01" min="0" value="0.00" data-campo="propina"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label" for="pg-metodo">Método</label>
          <select class="select" id="pg-metodo" data-campo="metodo">
            ${Object.entries(METODOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></div>
        <div class="form-group"><label class="form-label" for="pg-ref">N.º de referencia (POS / operación)</label>
          <input class="input" id="pg-ref" maxlength="50" placeholder="Opcional en efectivo" data-campo="referencia"></div>
      </div>
    </form>`,
    pie: `<button class="btn btn-ghost" data-volver>Volver</button><button class="btn btn-primary" id="pg-guardar">Registrar pago</button>`,
  });
  const form = cuerpo.querySelector("#pg-form");
  let modo = "monto";
  const monto = form.querySelector("#pg-monto");
  const recalcular = () => {
    if (modo !== "productos") return;
    const suma = [...form.querySelectorAll("#pg-productos input:checked")].reduce((s, i) => s + Number(i.dataset.importe), 0);
    monto.value = Math.min(suma, c.saldo).toFixed(2);
  };
  form.querySelector("#pg-modo").addEventListener("click", e => {
    const chip = e.target.closest("[data-modo]");
    if (!chip || chip.disabled) return;
    modo = chip.dataset.modo;
    form.querySelectorAll("#pg-modo .chip").forEach(x => x.classList.toggle("active", x === chip));
    form.querySelector("#pg-productos").classList.toggle("hidden", modo !== "productos");
    monto.readOnly = modo === "productos";
    if (modo === "productos") recalcular(); else monto.value = c.saldo.toFixed(2);
  });
  form.addEventListener("change", e => { if (e.target.type === "checkbox") recalcular(); });
  form.querySelector("#pg-metodo").addEventListener("change", e => {
    form.querySelector("#pg-ref").placeholder = e.target.value === "efectivo" ? "Opcional en efectivo" : "Obligatorio";
  });
  document.querySelector("[data-volver]").addEventListener("click", () => abrirCuenta(c.id));

  document.getElementById("pg-guardar").addEventListener("click", async ev => {
    const datos = {
      cuenta_id: c.id,
      metodo: form.querySelector("#pg-metodo").value,
      monto: numero(monto.value),
      propina: numero(form.querySelector("#pg-propina").value || 0),
      referencia: form.querySelector("#pg-ref").value.trim() || null,
      detalle_pedido_ids: modo === "productos" ? [...form.querySelectorAll("#pg-productos input:checked")].map(i => i.value) : [],
    };
    // Validación en el frontend (API_CONTRATO §5)
    const errores = [];
    if (!(datos.monto > 0)) errores.push({ campo: "monto", mensaje: "Ingrese un monto mayor que cero" });
    if (datos.monto > c.saldo + 0.009) errores.push({ campo: "monto", mensaje: `No puede superar el saldo (${dinero(c.saldo)})` });
    if (!(datos.propina >= 0)) errores.push({ campo: "propina", mensaje: "La propina no puede ser negativa" });
    if (datos.metodo !== "efectivo" && !datos.referencia) errores.push({ campo: "referencia", mensaje: "Obligatoria en tarjeta y transferencia/QR" });
    if (modo === "productos" && !datos.detalle_pedido_ids.length) errores.push({ campo: "detalle_pedido_ids", mensaje: "Marque al menos un producto" });
    if (errores.length) return mostrarErrores(form, { message: "Revise los campos marcados.", detalles: errores });
    limpiarErrores(form);
    try {
      const r = await conCarga(ev.currentTarget, "Registrando…", () => pagosSrv.registrar(datos));
      if (r.mesa) {
        cerrarModal();
        toast(`Cuenta pagada. Mesa ${r.mesa.numero} liberada.`, "success");
      } else {
        toast(`Pago registrado. Saldo pendiente ${dinero(r.cuenta.saldo)}`, "success");
        abrirCuenta(c.id);
      }
      cargar();
    } catch (error) { mostrarErrores(form, error); }
  });
}

/* ------------------------------------------------------------ Descuento con PIN (E-26) */
function abrirDescuento(c) {
  const cuerpo = abrirModal({
    titulo: "Aplicar descuento",
    cuerpo: `<form id="ds-form" novalidate>
      <div class="form-alert info">Requiere el PIN de un administrador (RF-11). El PIN de cajero no autoriza descuentos.</div>
      <div class="form-group"><label class="form-label" for="ds-monto">Monto del descuento (S/)</label>
        <input class="input tabular" id="ds-monto" type="number" step="0.01" min="0.01" data-campo="descuento_monto"></div>
      <div class="form-group"><label class="form-label" for="ds-motivo">Motivo</label>
        <input class="input" id="ds-motivo" maxlength="200" placeholder="Ej.: cliente frecuente, demora en el servicio" data-campo="descuento_motivo"></div>
    </form>`,
    pie: `<button class="btn btn-ghost" data-volver>Volver</button><button class="btn btn-primary" id="ds-guardar">Continuar con PIN</button>`,
  });
  document.querySelector("[data-volver]").addEventListener("click", () => abrirCuenta(c.id));
  document.getElementById("ds-guardar").addEventListener("click", async () => {
    const form = cuerpo.querySelector("#ds-form");
    const descuento_monto = numero(form.querySelector("#ds-monto").value);
    const descuento_motivo = form.querySelector("#ds-motivo").value.trim();
    const errores = [];
    if (!(descuento_monto > 0)) errores.push({ campo: "descuento_monto", mensaje: "Ingrese un monto mayor que cero" });
    if (descuento_motivo.length < 3) errores.push({ campo: "descuento_motivo", mensaje: "Indique el motivo" });
    if (errores.length) return mostrarErrores(form, { message: "Revise los campos marcados.", detalles: errores });
    try {
      const r = await solicitarPin({ mensaje: "Ingrese el PIN de un administrador para autorizar el descuento." },
                                   pin => cuentasSrv.aplicarDescuento(c.id, { descuento_monto, descuento_motivo, pin }));
      if (!r.ok) return;
      toast(`Descuento aplicado. Autorizó: ${r.resultado.descuento_autorizado_por_nombre}`, "success");
      abrirCuenta(c.id);
      cargar();
    } catch (error) { mostrarErrores(form, error); }
  });
}
