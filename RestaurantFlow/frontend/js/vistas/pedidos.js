/**
 * Pantalla de Pedidos (proceso 1).
 * Backend real: E-10, E-11, E-12, E-13, E-14, E-15, E-18 y E-07 (mesas).
 * Deshabilitados hasta una próxima iteración: E-16, E-17, E-20 y E-23.
 *
 * E-11 no devuelve los productos de cada pedido: la lista muestra la cabecera y el detalle
 * (E-12) muestra los productos. Los ids se usan tal como llegan del servidor (sin convertirlos).
 */
import { rolActual } from "../api/sesion.js";
import * as pedidosSrv from "../servicios/pedidos.js";
import * as detallesSrv from "../servicios/detallesPedido.js";
import * as productosSrv from "../servicios/productos.js";
import * as mesasSrv from "../servicios/mesas.js";
import {
  abrirModal, badge, botonProximamente, CATEGORIAS, cerrarModal, claseFranja, conCarga, dinero, estadoCargando,
  estadoError, estadoVacio, h, haceMinutos, hora, icono, limpiarErrores, mostrarErrores, toast,
} from "../ui/componentes.js";

// Administrador y mesero registran y modifican pedidos (E-13, E-14, E-15, E-18).
const gestiona = () => ["administrador", "mesero"].includes(rolActual());
// Acciones con PIN (E-16, E-17, E-20): también el cajero; aún no disponibles en el backend.
const actuaConPin = () => ["administrador", "cajero", "mesero"].includes(rolActual());

let raiz = null;
let filtro = "abiertos";
let busqueda = "";

const FILTROS = [
  ["abiertos", "Abiertos"], ["registrado", "Registrado"], ["en_preparacion", "En preparación"],
  ["listo", "Listo"], ["entregado", "Entregado"], ["cerrado", "Cerrados"],
];

const mismoId = (a, b) => String(a) === String(b);

export function render(el) {
  raiz = el;
  el.innerHTML = `
    <div class="toolbar">
      <div class="search">${icono("search")}
        <input class="input" type="search" placeholder="Buscar por pedido o mesa…" id="pedido-busqueda" aria-label="Buscar pedido">
      </div>
      <div class="filter-chips" id="pedido-filtros">
        ${FILTROS.map(([v, t]) => `<button class="chip ${v === filtro ? "active" : ""}" data-filtro="${v}">${t}</button>`).join("")}
      </div>
      ${gestiona() ? `<button class="btn btn-primary" id="btn-nueva-comanda">${icono("plus")} Nueva comanda</button>` : ""}
    </div>
    <div id="pedidos-lista" class="flex flex-col gap-4"></div>`;

  el.querySelector("#pedido-filtros").addEventListener("click", e => {
    const chip = e.target.closest("[data-filtro]");
    if (!chip) return;
    filtro = chip.dataset.filtro;
    el.querySelectorAll("#pedido-filtros .chip").forEach(c => c.classList.toggle("active", c === chip));
    cargar();
  });
  el.querySelector("#pedido-busqueda").addEventListener("input", e => { busqueda = e.target.value.trim().toLowerCase(); cargar(); });
  el.querySelector("#btn-nueva-comanda")?.addEventListener("click", abrirNuevaComanda);
  el.querySelector("#pedidos-lista").addEventListener("click", alHacerClic);
  cargar();
}

async function cargar() {
  const lista = raiz.querySelector("#pedidos-lista");
  estadoCargando(lista, "Cargando pedidos…");
  try {
    // El backend devuelve solo los pedidos propios al mesero (API_CONTRATO §1.7)
    const estado = filtro === "cerrado" ? "cerrado" : "abierto";
    let pedidos = await pedidosSrv.listar({ estado });
    if (!["abiertos", "cerrado"].includes(filtro)) pedidos = pedidos.filter(p => p.estado_preparacion === filtro);
    if (busqueda) {
      pedidos = pedidos.filter(p => String(p.id).toLowerCase().includes(busqueda) ||
        `mesa ${p.mesa_numero}`.includes(busqueda) || String(p.mesa_numero) === busqueda);
    }
    if (!pedidos.length) {
      return estadoVacio(lista, {
        titulo: "Sin pedidos",
        texto: filtro === "abiertos" ? "No hay comandas abiertas. Registre una con «Nueva comanda»." : "No hay comandas con este filtro.",
      });
    }
    lista.innerHTML = pedidos.map(ticket).join("");
  } catch (error) {
    estadoError(lista, error, cargar);
  }
}

function ticket(p) {
  const abierto = p.estado === "abierto";
  // estado_preparacion es el estado menos avanzado (D-05): "registrado" indica que hay productos por enviar
  const hayRegistrados = p.estado_preparacion === "registrado";
  return `<div class="ticket">
    <div class="ticket-stripe ${claseFranja(p.estado_preparacion)}"></div>
    <div class="ticket-body">
      <div class="ticket-header">
        <div>
          <div class="ticket-number">${h(p.id)}</div>
          <div class="text-xs" style="color:var(--registrado);margin-top:2px">Mesa ${h(p.mesa_numero)} · ${h(p.mesero_nombre)} · ${h(hora(p.creado_en))}</div>
        </div>
        <div class="ticket-meta">
          ${abierto ? badge(p.estado_preparacion) : badge(p.estado)}
          ${abierto ? `<span class="ticket-timer">${icono("clock")} ${h(haceMinutos(p.creado_en))}</span>` : ""}
        </div>
      </div>
      <div class="text-xs" style="color:var(--registrado)">
        ${p.enviado_en ? `Enviado a cocina a las ${h(hora(p.enviado_en))}` : "Aún no se envía a cocina"}
      </div>
      <div class="ticket-actions">
        <span class="text-sm font-semibold tabular" style="margin-right:auto">${h(dinero(p.total))}</span>
        ${abierto && gestiona() && hayRegistrados ? `<button class="btn btn-sm btn-primary" data-enviar="${h(p.id)}">Enviar a cocina</button>` : ""}
        <button class="btn btn-sm btn-ghost" data-detalle="${h(p.id)}">${abierto && gestiona() ? "Ver y modificar" : "Ver detalle"}</button>
      </div>
    </div>
  </div>`;
}

async function alHacerClic(e) {
  const enviar = e.target.closest("[data-enviar]");
  const detalle = e.target.closest("[data-detalle]");
  try {
    if (enviar) {
      const r = await conCarga(enviar, "Enviando…", () => pedidosSrv.enviarCocina(enviar.dataset.enviar));
      toast(`${r.detalles_enviados.length} producto(s) enviados a cocina`, "success");
      cargar();
    } else if (detalle) {
      abrirDetalle(detalle.dataset.detalle);
    }
  } catch (error) {
    toast(error.message, "error");
    cargar();
  }
}

/* ------------------------------------------------------------ Nueva comanda (E-13) */
async function abrirNuevaComanda() {
  const cuerpo = abrirModal({ titulo: "Nueva comanda", grande: true, cuerpo: `<div id="nc-contenido"></div>`, pie: "" });
  const contenido = cuerpo.querySelector("#nc-contenido");
  estadoCargando(contenido, "Cargando mesas y carta…");
  let mesas, productos;
  try {
    [mesas, productos] = await Promise.all([mesasSrv.listar(), productosSrv.listar({ activo: true })]);
  } catch (error) {
    return estadoError(contenido, error, abrirNuevaComanda);
  }
  const seleccion = new Map(); // String(producto.id) → { cantidad, observacion }
  const etiquetaMesa = m => `Mesa ${m.numero} (${m.capacidad} pers.) · ${m.pedido_abierto_id ? "con pedido abierto" : m.estado}`;
  const categorias = Object.keys(CATEGORIAS);

  contenido.innerHTML = `
    <form id="nc-form" novalidate>
      <div class="form-group">
        <label class="form-label" for="nc-mesa">Mesa</label>
        <select class="select" id="nc-mesa" data-campo="mesa_id">
          <option value="">Seleccione una mesa</option>
          ${mesas.map(m => `<option value="${h(m.id)}">${h(etiquetaMesa(m))}</option>`).join("")}
        </select>
      </div>
      <div class="form-group">
        <span class="form-label">Carta</span>
        ${categorias.map(c => {
          const lista = productos.filter(p => p.categoria === c);
          return lista.length ? `<div class="text-xs font-semibold" style="color:var(--registrado);margin:8px 0 4px">${h(CATEGORIAS[c])}</div>
            <div class="product-grid">${lista.map(p => `<button type="button" class="product-card" data-producto="${h(p.id)}">
              <div class="product-name">${h(p.nombre)}</div><div class="product-price">${h(dinero(p.precio))}</div></button>`).join("")}</div>` : "";
        }).join("")}
      </div>
      <div class="form-group" data-campo="detalles">
        <span class="form-label">Productos de la comanda</span>
        <div id="nc-lineas" class="line-list"></div>
      </div>
    </form>`;
  document.getElementById("generic-modal-footer").innerHTML = `
    <span class="text-sm font-semibold tabular" id="nc-total" style="margin-right:auto"></span>
    <button class="btn btn-ghost" data-cerrar-modal>Cancelar</button>
    <button class="btn btn-primary" id="nc-guardar">Registrar pedido</button>`;

  const porId = new Map(productos.map(p => [String(p.id), p]));
  const dibujarLineas = () => {
    const cont = contenido.querySelector("#nc-lineas");
    contenido.querySelectorAll("[data-producto]").forEach(c => c.classList.toggle("selected", seleccion.has(c.dataset.producto)));
    if (!seleccion.size) {
      cont.innerHTML = `<p class="form-hint">Toque un producto de la carta para agregarlo.</p>`;
    } else {
      cont.innerHTML = [...seleccion.entries()].map(([id, l], i) => `
        <div class="line-item">
          <div><div class="font-semibold text-sm">${h(porId.get(id).nombre)}</div>
            <div class="text-xs tabular" style="color:var(--registrado)">${h(dinero(porId.get(id).precio))} c/u</div></div>
          <div class="qty-control" data-campo="detalles.${i}.cantidad">
            <button type="button" data-menos="${h(id)}" aria-label="Quitar uno">−</button>
            <span>${h(l.cantidad)}</span>
            <button type="button" data-mas="${h(id)}" aria-label="Agregar uno">+</button>
          </div>
          <input class="input line-item-full" data-obs="${h(id)}" data-campo="detalles.${i}.observacion" maxlength="200"
                 placeholder="Observación para cocina (opcional): sin cebolla, término medio…" value="${h(l.observacion)}">
        </div>`).join("");
    }
    // Total estimado para el usuario; el importe oficial lo calcula el servidor
    const total = [...seleccion.entries()].reduce((s, [id, l]) => s + porId.get(id).precio * l.cantidad, 0);
    document.getElementById("nc-total").textContent = seleccion.size ? `Total ${dinero(total)}` : "";
  };
  contenido.addEventListener("click", e => {
    const prod = e.target.closest("[data-producto]");
    const mas = e.target.closest("[data-mas]");
    const menos = e.target.closest("[data-menos]");
    if (prod) {
      const id = prod.dataset.producto;
      if (seleccion.has(id)) seleccion.delete(id); else seleccion.set(id, { cantidad: 1, observacion: "" });
    } else if (mas) {
      const l = seleccion.get(mas.dataset.mas); if (l.cantidad < 99) l.cantidad++;
    } else if (menos) {
      const l = seleccion.get(menos.dataset.menos);
      if (l.cantidad > 1) l.cantidad--; else seleccion.delete(menos.dataset.menos);
    } else return;
    dibujarLineas();
  });
  contenido.addEventListener("input", e => {
    if (e.target.dataset.obs) seleccion.get(e.target.dataset.obs).observacion = e.target.value;
  });
  dibujarLineas();

  document.getElementById("nc-guardar").addEventListener("click", async ev => {
    const form = contenido.querySelector("#nc-form");
    const valorMesa = form.querySelector("#nc-mesa").value;
    // El id se toma del objeto recibido (número en el backend), no del texto del <select>
    const mesa = mesas.find(m => mismoId(m.id, valorMesa));
    // Validación de comodidad: se muestra y no se envía la petición; el servidor vuelve a validar
    const errores = [];
    if (!mesa) errores.push({ campo: "mesa_id", mensaje: "Seleccione una mesa" });
    if (!seleccion.size) errores.push({ campo: "detalles", mensaje: "Agregue al menos un producto" });
    if (errores.length) return mostrarErrores(form, { message: "Complete los campos obligatorios.", detalles: errores });
    limpiarErrores(form);
    try {
      const pedido = await conCarga(ev.currentTarget, "Registrando…", () => pedidosSrv.crear({
        mesa_id: mesa.id,
        detalles: [...seleccion.entries()].map(([id, l]) => ({
          producto_id: porId.get(id).id, cantidad: l.cantidad, observacion: l.observacion,
        })),
      }));
      cerrarModal();
      toast(`Pedido ${pedido.id} registrado para la mesa ${pedido.mesa_numero}`, "success");
      filtro = "abiertos";
      render(raiz);
    } catch (error) {
      mostrarErrores(form, error);
    }
  });
}

/* ------------------------------------------------------------ Detalle y modificaciones */
async function abrirDetalle(id) {
  const cuerpo = abrirModal({ titulo: `Pedido ${id}`, grande: true, cuerpo: `<div id="pd-contenido"></div>`,
                              pie: `<button class="btn btn-ghost" data-cerrar-modal>Cerrar</button>` });
  const cont = cuerpo.querySelector("#pd-contenido");
  estadoCargando(cont);
  let pedido, productos = [];
  try {
    pedido = await pedidosSrv.obtener(id);
    // Solo administrador y mesero pueden consultar la carta (E-10); el cajero no la pide
    if (gestiona() && pedido.estado === "abierto") productos = await productosSrv.listar({ activo: true });
  } catch (error) {
    return estadoError(cont, error, () => abrirDetalle(id));
  }
  const abierto = pedido.estado === "abierto";
  const enviado = d => ["en_preparacion", "listo"].includes(d.estado);

  const acciones = d => {
    if (!abierto) return "";
    const botones = [];
    if (d.estado === "registrado" && gestiona()) {
      botones.push(`<button class="btn btn-sm btn-ghost" data-mod="${h(d.id)}">Modificar</button>`);
      botones.push(botonProximamente("Anular")); // E-17
    }
    if (enviado(d) && actuaConPin()) {
      botones.push(botonProximamente("Modificar (PIN)")); // E-16
      botones.push(botonProximamente("Anular (PIN)")); // E-17
    }
    if (d.estado === "listo" && gestiona()) botones.push(botonProximamente("Entregar", "btn btn-sm btn-secondary")); // E-23
    return botones.join("");
  };

  cont.innerHTML = `
    <p class="text-sm mb-4">Mesa ${h(pedido.mesa_numero)} · ${h(pedido.mesero_nombre)} · ${badge(pedido.estado)} ${abierto ? badge(pedido.estado_preparacion) : ""}</p>
    <div class="table-wrap mb-4"><table>
      <thead><tr><th>Producto</th><th>Cant.</th><th>Importe</th><th>Estado</th><th></th></tr></thead>
      <tbody>${pedido.detalles.map(d => `<tr>
        <td><span class="font-semibold">${h(d.producto_nombre)}</span>${d.observacion ? `<div class="text-xs" style="color:var(--registrado)">${h(d.observacion)}</div>` : ""}</td>
        <td class="tabular">${h(d.cantidad)}</td>
        <td class="tabular">${h(dinero(d.cantidad * d.precio_unitario))}</td>
        <td>${badge(d.estado)}</td>
        <td class="td-actions"><div class="flex gap-2" style="flex-wrap:wrap;justify-content:flex-end">${acciones(d)}</div></td></tr>`).join("")}</tbody>
    </table></div>
    <div class="flex justify-between font-semibold mb-4"><span>Total</span><span class="tabular">${h(dinero(pedido.total))}</span></div>
    ${abierto && gestiona() ? `
      <form id="pd-agregar" class="card mb-4" novalidate>
        <div class="card-header"><span class="card-title">Agregar producto</span><span class="badge badge-neutral">Sin PIN</span></div>
        <div class="form-row">
          <div class="form-group"><label class="form-label" for="pd-prod">Producto</label>
            <select class="select" id="pd-prod" data-campo="producto_id"><option value="">Seleccione</option>
              ${productos.map(p => `<option value="${h(p.id)}">${h(p.nombre)} · ${h(dinero(p.precio))}</option>`).join("")}</select></div>
          <div class="form-group"><label class="form-label" for="pd-cant">Cantidad</label>
            <input class="input" id="pd-cant" type="number" min="1" max="99" value="1" data-campo="cantidad"></div>
        </div>
        <div class="form-group"><label class="form-label" for="pd-obs">Observación</label>
          <input class="input" id="pd-obs" maxlength="200" placeholder="Opcional" data-campo="observacion"></div>
        <button class="btn btn-secondary" type="submit">${icono("plus")} Agregar</button>
        <p class="form-hint mt-2">El producto entra como «Registrado». Luego use «Enviar a cocina».</p>
      </form>` : ""}
    ${abierto && actuaConPin() ? botonProximamente("Anular pedido", "btn btn-danger btn-sm") : ""}`;

  cont.querySelector("#pd-agregar")?.addEventListener("submit", async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const producto = productos.find(p => mismoId(p.id, form.querySelector("#pd-prod").value));
    const cantidad = Number(form.querySelector("#pd-cant").value);
    if (!producto) return mostrarErrores(form, { message: "Seleccione un producto.", detalles: [{ campo: "producto_id", mensaje: "Obligatorio" }] });
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 99) {
      return mostrarErrores(form, { message: "Revise la cantidad.", detalles: [{ campo: "cantidad", mensaje: "Debe estar entre 1 y 99" }] });
    }
    try {
      await conCarga(form.querySelector("button[type=submit]"), "Agregando…", () =>
        pedidosSrv.agregarProducto(pedido.id, { producto_id: producto.id, cantidad, observacion: form.querySelector("#pd-obs").value }));
      toast("Producto agregado al pedido", "success");
      abrirDetalle(pedido.id);
      cargar();
    } catch (error) { mostrarErrores(form, error); }
  });

  cont.addEventListener("click", e => {
    const mod = e.target.closest("[data-mod]");
    if (mod) abrirModificarLinea(pedido, pedido.detalles.find(d => mismoId(d.id, mod.dataset.mod)));
  });
}

/** E-15: cantidad y observación de un producto en registrado (sin PIN). */
function abrirModificarLinea(pedido, d) {
  const cuerpo = abrirModal({
    titulo: `Modificar ${d.producto_nombre}`,
    cuerpo: `<form id="ml-form" novalidate>
      <div class="form-group"><span class="form-label">Cantidad</span>
        <div class="qty-control" data-campo="cantidad"><button type="button" data-q="-1" aria-label="Quitar uno">−</button>
          <span id="ml-cant">${h(d.cantidad)}</span><button type="button" data-q="1" aria-label="Agregar uno">+</button></div></div>
      <div class="form-group"><label class="form-label" for="ml-obs">Observación</label>
        <input class="input" id="ml-obs" maxlength="200" value="${h(d.observacion || "")}" data-campo="observacion"></div>
    </form>`,
    pie: `<button class="btn btn-ghost" data-volver>Volver</button><button class="btn btn-primary" id="ml-guardar">Guardar cambios</button>`,
  });
  let cant = d.cantidad;
  cuerpo.addEventListener("click", e => {
    const q = e.target.closest("[data-q]");
    if (q) { cant = Math.min(99, Math.max(1, cant + Number(q.dataset.q))); cuerpo.querySelector("#ml-cant").textContent = cant; }
  });
  document.querySelector("[data-volver]").addEventListener("click", () => abrirDetalle(pedido.id));
  document.getElementById("ml-guardar").addEventListener("click", async ev => {
    const form = cuerpo.querySelector("#ml-form");
    try {
      await conCarga(ev.currentTarget, "Guardando…", () =>
        detallesSrv.modificar(d.id, { cantidad: cant, observacion: form.querySelector("#ml-obs").value }));
      toast("Producto modificado", "success");
      abrirDetalle(pedido.id);
      cargar();
    } catch (error) { mostrarErrores(form, error); }
  });
}
