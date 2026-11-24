/**
 * Pantalla de Compras y recepción (proceso 6) · Administrador, Cocina/Almacén
 * Endpoints: E-31 GET /proveedores · E-32 POST /proveedores · E-33 GET /recepciones
 *            E-34 GET /recepciones/{id} · E-35 POST /recepciones · E-28 GET /insumos
 */
import * as recepcionesSrv from "../servicios/recepciones.js";
import * as proveedoresSrv from "../servicios/proveedores.js";
import * as insumosSrv from "../servicios/insumos.js";
import {
  abrirModal, cantidad, cerrarModal, conCarga, dinero, estadoCargando, estadoError, estadoVacio, etiqueta, fecha,
  h, hoyLima, icono, limpiarErrores, mostrarErrores, numero, toast,
} from "../ui/componentes.js";

let raiz = null;
let proveedores = [];
let filtroProveedor = "";
let filtroDocumento = "";

export function render(el) {
  raiz = el;
  el.innerHTML = `
    <div class="toolbar">
      <div class="search">${icono("search")}
        <input class="input" type="search" id="rc-doc" placeholder="Buscar por n.º de documento…" aria-label="Buscar documento"></div>
      <select class="select" id="rc-prov" style="width:auto;min-width:200px" aria-label="Filtrar por proveedor"><option value="">Todos los proveedores</option></select>
      <button class="btn btn-primary" id="rc-nueva">${icono("plus")} Registrar recepción</button>
    </div>
    <div id="rc-lista"></div>`;
  el.querySelector("#rc-doc").addEventListener("input", e => { filtroDocumento = e.target.value.trim(); cargar(); });
  el.querySelector("#rc-prov").addEventListener("change", e => { filtroProveedor = e.target.value; cargar(); });
  el.querySelector("#rc-nueva").addEventListener("click", abrirNueva);
  el.querySelector("#rc-lista").addEventListener("click", e => {
    const b = e.target.closest("[data-ver]");
    if (b) verRecepcion(b.dataset.ver);
  });
  cargarProveedores();
  cargar();
}

async function cargarProveedores() {
  try {
    proveedores = await proveedoresSrv.listar();
    raiz.querySelector("#rc-prov").innerHTML = `<option value="">Todos los proveedores</option>` +
      proveedores.map(p => `<option value="${h(p.id)}" ${String(p.id) === filtroProveedor ? "selected" : ""}>${h(p.nombre)}</option>`).join("");
  } catch { /* el error se muestra en la lista */ }
}

async function cargar() {
  const lista = raiz.querySelector("#rc-lista");
  estadoCargando(lista, "Cargando recepciones…");
  try {
    const recepciones = await recepcionesSrv.listar({ proveedor_id: filtroProveedor || undefined, numero_documento: filtroDocumento || undefined });
    if (!recepciones.length) return estadoVacio(lista, { titulo: "Sin recepciones", texto: "No hay recepciones con este filtro. Registre una con «Registrar recepción»." });
    lista.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Fecha</th><th>Proveedor</th><th>Documento</th><th>Insumos</th><th>Total</th><th>Registró</th><th></th></tr></thead>
      <tbody>${recepciones.map(r => `<tr>
        <td class="tabular">${fecha(r.fecha_recepcion)}</td>
        <td class="font-semibold">${h(r.proveedor_nombre)}</td>
        <td>${h(etiqueta(r.tipo_documento))} ${h(r.numero_documento)}</td>
        <td class="tabular">${r.detalles.length}</td>
        <td class="tabular">${dinero(r.total)}</td>
        <td>${h(r.usuario_nombre)}</td>
        <td class="td-actions"><button class="btn btn-sm btn-ghost" data-ver="${h(r.id)}">Ver</button></td>
      </tr>`).join("")}</tbody></table></div>`;
  } catch (error) {
    estadoError(lista, error, cargar);
  }
}

async function verRecepcion(id) {
  const cuerpo = abrirModal({ titulo: "Recepción", grande: true, cuerpo: `<div id="rv-cont"></div>`,
                              pie: `<button class="btn btn-ghost" data-cerrar-modal>Cerrar</button>` });
  const cont = cuerpo.querySelector("#rv-cont");
  estadoCargando(cont);
  try {
    const r = await recepcionesSrv.obtener(id);
    document.getElementById("generic-modal-title").textContent = `${etiqueta(r.tipo_documento)} ${r.numero_documento}`;
    cont.innerHTML = `<p class="text-sm mb-4"><strong>${h(r.proveedor_nombre)}</strong> · ${fecha(r.fecha_recepcion)} · registró ${h(r.usuario_nombre)}</p>
      <div class="table-wrap mb-4"><table><thead><tr><th>Insumo</th><th>Cantidad</th><th>Costo unit.</th><th>Importe</th></tr></thead>
      <tbody>${r.detalles.map(d => `<tr><td>${h(d.insumo_nombre)}</td><td class="tabular">${h(cantidad(d.cantidad, d.unidad_medida))}</td>
        <td class="tabular">${dinero(d.costo_unitario)}</td><td class="tabular">${dinero(d.importe)}</td></tr>`).join("")}</tbody></table></div>
      <div class="flex justify-between font-semibold"><span>Total</span><span class="tabular">${dinero(r.total)}</span></div>`;
  } catch (error) {
    estadoError(cont, error, () => verRecepcion(id));
  }
}

async function abrirNueva() {
  const cuerpo = abrirModal({ titulo: "Registrar recepción", grande: true, cuerpo: `<div id="rn-cont"></div>`, pie: "" });
  const cont = cuerpo.querySelector("#rn-cont");
  estadoCargando(cont, "Cargando proveedores e insumos…");
  let insumos;
  try {
    [insumos] = await Promise.all([insumosSrv.listar({ activo: true }), cargarProveedores()]);
  } catch (error) {
    return estadoError(cont, error, abrirNueva);
  }
  const lineas = [{ insumo_id: "", cantidad: "", costo_unitario: "" }];
  cont.innerHTML = `<form id="rn-form" novalidate>
    <div class="form-group"><label class="form-label" for="rn-prov">Proveedor</label>
      <input class="input" id="rn-prov" list="rn-prov-lista" maxlength="120" placeholder="Escriba o elija un proveedor" data-campo="proveedor" autocomplete="off">
      <datalist id="rn-prov-lista">${proveedores.map(p => `<option value="${h(p.nombre)}"></option>`).join("")}</datalist>
      <span class="form-hint">Si el proveedor no existe, se creará al guardar.</span></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label" for="rn-tipo">Tipo de documento</label>
        <select class="select" id="rn-tipo" data-campo="tipo_documento"><option value="factura">Factura</option><option value="remision">Remisión</option></select></div>
      <div class="form-group"><label class="form-label" for="rn-num">N.º de documento</label>
        <input class="input" id="rn-num" maxlength="30" placeholder="F001-000123" data-campo="numero_documento"></div>
      <div class="form-group"><label class="form-label" for="rn-fecha">Fecha de recepción</label>
        <input class="input" id="rn-fecha" type="date" max="${hoyLima()}" value="${hoyLima()}" data-campo="fecha_recepcion"></div>
    </div>
    <div class="form-group" data-campo="detalles"><span class="form-label">Insumos recibidos</span>
      <div class="line-list" id="rn-lineas"></div>
      <button type="button" class="btn btn-sm btn-secondary mt-2" id="rn-agregar">${icono("plus")} Agregar insumo</button></div>
  </form>`;
  document.getElementById("generic-modal-footer").innerHTML = `
    <span class="text-sm font-semibold tabular" id="rn-total" style="margin-right:auto"></span>
    <button class="btn btn-ghost" data-cerrar-modal>Cancelar</button>
    <button class="btn btn-primary" id="rn-guardar">Guardar recepción</button>`;

  const form = cont.querySelector("#rn-form");
  const dibujar = () => {
    form.querySelector("#rn-lineas").innerHTML = lineas.map((l, i) => `
      <div class="line-item" style="grid-template-columns:2fr 1fr 1fr auto">
        <select class="select" data-l="${i}" data-k="insumo_id" data-campo="detalles[${i}].insumo_id" aria-label="Insumo">
          <option value="">Insumo</option>${insumos.map(x => `<option value="${h(x.id)}" ${String(x.id) === String(l.insumo_id) ? "selected" : ""}>${h(x.nombre)} (${h(x.unidad_medida)})</option>`).join("")}</select>
        <input class="input tabular" type="number" step="0.001" min="0" placeholder="Cantidad" value="${h(l.cantidad)}" data-l="${i}" data-k="cantidad" data-campo="detalles[${i}].cantidad" aria-label="Cantidad">
        <input class="input tabular" type="number" step="0.0001" min="0" placeholder="Costo unit." value="${h(l.costo_unitario)}" data-l="${i}" data-k="costo_unitario" data-campo="detalles[${i}].costo_unitario" aria-label="Costo unitario">
        <button type="button" class="btn btn-ghost btn-icon btn-sm" data-quitar="${i}" aria-label="Quitar línea" ${lineas.length === 1 ? "disabled" : ""}>${icono("x")}</button>
      </div>`).join("");
    const total = lineas.reduce((s, l) => s + (numero(l.cantidad) || 0) * (numero(l.costo_unitario) || 0), 0);
    document.getElementById("rn-total").textContent = `Total ${dinero(total)}`;
  };
  form.addEventListener("input", e => {
    const i = e.target.dataset.l;
    if (i === undefined) return;
    lineas[i][e.target.dataset.k] = e.target.value;
    const total = lineas.reduce((s, l) => s + (numero(l.cantidad) || 0) * (numero(l.costo_unitario) || 0), 0);
    document.getElementById("rn-total").textContent = `Total ${dinero(total)}`;
  });
  form.addEventListener("click", e => {
    if (e.target.closest("#rn-agregar")) { lineas.push({ insumo_id: "", cantidad: "", costo_unitario: "" }); dibujar(); }
    const q = e.target.closest("[data-quitar]");
    if (q) { lineas.splice(Number(q.dataset.quitar), 1); dibujar(); }
  });
  dibujar();

  document.getElementById("rn-guardar").addEventListener("click", async ev => {
    const nombreProv = form.querySelector("#rn-prov").value.trim();
    const datos = {
      tipo_documento: form.querySelector("#rn-tipo").value,
      numero_documento: form.querySelector("#rn-num").value.trim(),
      fecha_recepcion: form.querySelector("#rn-fecha").value,
      detalles: lineas.map(l => ({ insumo_id: l.insumo_id, cantidad: numero(l.cantidad), costo_unitario: numero(l.costo_unitario) })),
    };
    // Validación en el frontend
    const errores = [];
    if (nombreProv.length < 3) errores.push({ campo: "proveedor", mensaje: "Escriba o elija el proveedor" });
    if (!datos.numero_documento) errores.push({ campo: "numero_documento", mensaje: "Ingrese el número" });
    if (!datos.fecha_recepcion) errores.push({ campo: "fecha_recepcion", mensaje: "Ingrese la fecha" });
    else if (datos.fecha_recepcion > hoyLima()) errores.push({ campo: "fecha_recepcion", mensaje: "No puede ser futura" });
    datos.detalles.forEach((d, i) => {
      if (!d.insumo_id) errores.push({ campo: `detalles[${i}].insumo_id`, mensaje: "Elija el insumo" });
      if (!(d.cantidad > 0)) errores.push({ campo: `detalles[${i}].cantidad`, mensaje: "Mayor que 0" });
      if (!(d.costo_unitario >= 0)) errores.push({ campo: `detalles[${i}].costo_unitario`, mensaje: "0 o más" });
    });
    const ids = datos.detalles.map(d => d.insumo_id).filter(Boolean);
    if (new Set(ids).size !== ids.length) errores.push({ campo: "detalles", mensaje: "Un insumo aparece más de una vez" });
    if (errores.length) return mostrarErrores(form, { message: "Revise los campos marcados.", detalles: errores });
    limpiarErrores(form);

    try {
      const r = await conCarga(ev.currentTarget, "Guardando…", async () => {
        let proveedor = proveedores.find(p => p.nombre.toLowerCase() === nombreProv.toLowerCase());
        if (!proveedor) proveedor = await proveedoresSrv.crear({ nombre: nombreProv }); // E-32
        return recepcionesSrv.registrar({ ...datos, proveedor_id: proveedor.id });      // E-35
      });
      cerrarModal();
      toast(`Recepción ${r.numero_documento} registrada. Inventario actualizado.`, "success");
      cargarProveedores();
      cargar();
    } catch (error) { mostrarErrores(form, error); }
  });
}
