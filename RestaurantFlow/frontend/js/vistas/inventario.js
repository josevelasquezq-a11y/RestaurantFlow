/**
 * Pantalla de Inventario (proceso 5) · Administrador, Cocina/Almacén
 * Endpoints: E-28 GET /insumos · E-29 GET /movimientos-inventario · E-30 POST /ajustes-inventario (solo administrador)
 */
import { rolActual } from "../api/sesion.js";
import * as insumosSrv from "../servicios/insumos.js";
import * as movimientosSrv from "../servicios/movimientosInventario.js";
import * as ajustesSrv from "../servicios/ajustesInventario.js";
import {
  abrirModal, badge, cantidad, cerrarModal, estadoCargando, estadoError, estadoVacio, etiqueta, fechaHora, h, icono,
  mostrarErrores, numero, toast,
} from "../ui/componentes.js";
import { solicitarPin } from "../ui/pin.js";

let raiz = null;
let insumos = [];
let soloBajos = false;
let busqueda = "";
let insumoHistorial = "";

export function render(el) {
  raiz = el;
  el.innerHTML = `
    <div class="toolbar">
      <div class="search">${icono("search")}
        <input class="input" type="search" id="inv-busqueda" placeholder="Buscar insumo…" aria-label="Buscar insumo"></div>
      <div class="filter-chips" id="inv-filtros">
        <button class="chip ${!soloBajos ? "active" : ""}" data-bajos="0">Todos</button>
        <button class="chip ${soloBajos ? "active" : ""}" data-bajos="1">Bajo el mínimo</button>
      </div>
      ${rolActual() === "administrador" ? `<button class="btn btn-secondary" id="inv-ajuste">Ajuste de stock (PIN)</button>` : ""}
    </div>
    <div id="inv-tabla" class="mb-6"></div>
    <div class="toolbar">
      <h3 class="card-title" style="margin-right:auto">Historial de movimientos</h3>
      <select class="select" id="inv-hist-insumo" style="width:auto;min-width:220px" aria-label="Filtrar historial por insumo"></select>
    </div>
    <div id="inv-historial"></div>`;
  el.querySelector("#inv-busqueda").addEventListener("input", e => { busqueda = e.target.value.trim().toLowerCase(); dibujarTabla(); });
  el.querySelector("#inv-filtros").addEventListener("click", e => {
    const chip = e.target.closest("[data-bajos]");
    if (!chip) return;
    soloBajos = chip.dataset.bajos === "1";
    el.querySelectorAll("#inv-filtros .chip").forEach(c => c.classList.toggle("active", c === chip));
    dibujarTabla();
  });
  el.querySelector("#inv-hist-insumo").addEventListener("change", e => { insumoHistorial = e.target.value; cargarHistorial(); });
  el.querySelector("#inv-ajuste")?.addEventListener("click", abrirAjuste);
  el.querySelector("#inv-tabla").addEventListener("click", e => {
    const b = e.target.closest("[data-historial]");
    if (!b) return;
    insumoHistorial = b.dataset.historial;
    el.querySelector("#inv-hist-insumo").value = insumoHistorial;
    cargarHistorial();
    el.querySelector("#inv-historial").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  cargar();
}

async function cargar() {
  const tabla = raiz.querySelector("#inv-tabla");
  estadoCargando(tabla, "Cargando existencias…");
  try {
    insumos = await insumosSrv.listar();
    raiz.querySelector("#inv-hist-insumo").innerHTML = `<option value="">Todos los insumos</option>` +
      insumos.map(i => `<option value="${h(i.id)}" ${String(i.id) === insumoHistorial ? "selected" : ""}>${h(i.nombre)}</option>`).join("");
    dibujarTabla();
    cargarHistorial();
  } catch (error) {
    estadoError(tabla, error, cargar);
    raiz.querySelector("#inv-historial").innerHTML = "";
  }
}

function dibujarTabla() {
  const tabla = raiz.querySelector("#inv-tabla");
  const visibles = insumos.filter(i => (!soloBajos || i.bajo_minimo) && (!busqueda || i.nombre.toLowerCase().includes(busqueda)));
  if (!visibles.length) return estadoVacio(tabla, { titulo: "Sin insumos", texto: soloBajos ? "Ningún insumo está bajo el mínimo." : "No hay insumos que coincidan con la búsqueda." });
  tabla.innerHTML = `<div class="table-wrap"><table>
    <thead><tr><th>Insumo</th><th>Stock actual</th><th>Mínimo</th><th>Estado</th><th></th></tr></thead>
    <tbody>${visibles.map(i => `<tr>
      <td class="font-semibold">${h(i.nombre)}</td>
      <td class="tabular font-semibold">${h(cantidad(i.stock_actual, i.unidad_medida))}</td>
      <td class="tabular">${h(cantidad(i.stock_minimo, i.unidad_medida))}</td>
      <td>${i.bajo_minimo ? `<span class="badge badge-error">Bajo el mínimo</span>` : `<span class="badge badge-listo">Suficiente</span>`}</td>
      <td class="td-actions"><button class="btn btn-sm btn-ghost" data-historial="${h(i.id)}">Historial</button></td>
    </tr>`).join("")}</tbody></table></div>`;
}

async function cargarHistorial() {
  const cont = raiz.querySelector("#inv-historial");
  estadoCargando(cont, "Cargando movimientos…");
  try {
    const movimientos = (await movimientosSrv.listar({ insumo_id: insumoHistorial || undefined })).slice(0, 50);
    if (!movimientos.length) return estadoVacio(cont, { titulo: "Sin movimientos", texto: "Este insumo aún no tiene movimientos." });
    cont.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Fecha y hora</th><th>Insumo</th><th>Tipo</th><th>Cantidad</th><th>Responsable</th><th>Referencia</th></tr></thead>
      <tbody>${movimientos.map(m => `<tr>
        <td class="tabular">${fechaHora(m.fecha_hora)}</td>
        <td>${h(m.insumo_nombre)}</td>
        <td>${badge(m.tipo)}</td>
        <td class="tabular">${m.cantidad > 0 ? "+" : ""}${h(cantidad(m.cantidad, m.unidad_medida))}</td>
        <td>${h(m.usuario_nombre)}${m.autorizado_por_nombre ? `<div class="text-xs" style="color:var(--registrado)">Autorizó: ${h(m.autorizado_por_nombre)}</div>` : ""}</td>
        <td class="text-sm" style="color:var(--registrado)">${m.tipo === "salida" ? `Producto entregado ${h(m.detalle_pedido_id)}`
          : m.tipo === "entrada" ? "Recepción de mercancía" : `${h(etiqueta(m.motivo))}${m.observacion ? `: ${h(m.observacion)}` : ""}`}</td>
      </tr>`).join("")}</tbody></table></div>`;
  } catch (error) {
    estadoError(cont, error, cargarHistorial);
  }
}

function abrirAjuste() {
  const cuerpo = abrirModal({
    titulo: "Ajuste de stock",
    cuerpo: `<form id="aj-form" novalidate>
      <div class="form-alert info">Solo el administrador registra ajustes y los confirma con su propio PIN (RF-17).</div>
      <div class="form-group"><label class="form-label" for="aj-insumo">Insumo</label>
        <select class="select" id="aj-insumo" data-campo="insumo_id"><option value="">Seleccione</option>
          ${insumos.map(i => `<option value="${h(i.id)}">${h(i.nombre)} · stock ${h(cantidad(i.stock_actual, i.unidad_medida))}</option>`).join("")}</select></div>
      <div class="form-row">
        <div class="form-group"><label class="form-label" for="aj-motivo">Motivo</label>
          <select class="select" id="aj-motivo" data-campo="motivo"><option value="">Seleccione</option>
            <option value="merma">Merma</option><option value="desperdicio">Desperdicio</option><option value="correccion">Corrección</option></select></div>
        <div class="form-group"><label class="form-label" for="aj-cantidad">Cantidad</label>
          <input class="input tabular" id="aj-cantidad" type="number" step="0.001" placeholder="-0.500" data-campo="cantidad">
          <span class="form-hint">Negativa para restar, positiva para sumar.</span></div>
      </div>
      <div class="form-group"><label class="form-label" for="aj-obs">Observación</label>
        <input class="input" id="aj-obs" maxlength="200" placeholder="Opcional" data-campo="observacion"></div>
    </form>`,
    pie: `<button class="btn btn-ghost" data-cerrar-modal>Cancelar</button><button class="btn btn-primary" id="aj-guardar">Continuar con PIN</button>`,
  });
  document.getElementById("aj-guardar").addEventListener("click", async () => {
    const form = cuerpo.querySelector("#aj-form");
    const datos = {
      insumo_id: form.querySelector("#aj-insumo").value,
      motivo: form.querySelector("#aj-motivo").value,
      cantidad: numero(form.querySelector("#aj-cantidad").value),
      observacion: form.querySelector("#aj-obs").value.trim(),
    };
    const errores = [];
    if (!datos.insumo_id) errores.push({ campo: "insumo_id", mensaje: "Seleccione un insumo" });
    if (!datos.motivo) errores.push({ campo: "motivo", mensaje: "Seleccione el motivo" });
    if (!Number.isFinite(datos.cantidad) || datos.cantidad === 0) errores.push({ campo: "cantidad", mensaje: "Ingrese una cantidad distinta de cero" });
    if (errores.length) return mostrarErrores(form, { message: "Revise los campos marcados.", detalles: errores });
    try {
      const r = await solicitarPin({ mensaje: "Confirme el ajuste con su PIN de administrador." },
                                   pin => ajustesSrv.registrar({ ...datos, pin }));
      if (!r.ok) return;
      cerrarModal();
      toast(`Ajuste registrado. Nuevo stock de ${r.resultado.insumo.nombre}: ${r.resultado.insumo.stock_actual}`, "success");
      cargar();
    } catch (error) { mostrarErrores(form, error); }
  });
}
