/**
 * Pantalla de Reservas (proceso 8) · Administrador, Mesero
 * Endpoints: E-41 GET /reservas · E-42 POST /reservas · E-43 a E-46 PATCH /reservas/{id} · E-07 GET /mesas
 */
import * as reservasSrv from "../servicios/reservas.js";
import * as mesasSrv from "../servicios/mesas.js";
import {
  abrirModal, badge, cerrarModal, conCarga, estadoCargando, estadoError, estadoVacio, fecha, h, hoyLima, icono,
  limpiarErrores, mostrarErrores, toast,
} from "../ui/componentes.js";

let raiz = null;
let vista = "todas";

export function render(el) {
  raiz = el;
  el.innerHTML = `
    <div class="toolbar">
      <div class="filter-chips" id="rs-filtros">
        ${[["hoy", "Hoy"], ["proximas", "Hoy y próximas"], ["todas", "Todas"]]
          .map(([v, t]) => `<button class="chip ${v === vista ? "active" : ""}" data-filtro="${v}">${t}</button>`).join("")}
      </div>
      <button class="btn btn-primary" id="rs-nueva">${icono("plus")} Nueva reserva</button>
    </div>
    <div id="rs-lista"></div>`;
  el.querySelector("#rs-filtros").addEventListener("click", e => {
    const chip = e.target.closest("[data-filtro]");
    if (!chip) return;
    vista = chip.dataset.filtro;
    el.querySelectorAll("#rs-filtros .chip").forEach(c => c.classList.toggle("active", c === chip));
    cargar();
  });
  el.querySelector("#rs-nueva").addEventListener("click", abrirNueva);
  el.querySelector("#rs-lista").addEventListener("click", alHacerClic);
  cargar();
}

async function cargar() {
  const lista = raiz.querySelector("#rs-lista");
  estadoCargando(lista, "Cargando reservas…");
  try {
    const hoy = hoyLima();
    const filtros = vista === "hoy" ? { fecha: hoy } : vista === "proximas" ? { desde: hoy } : {};
    const reservas = await reservasSrv.listar(filtros);
    if (!reservas.length) {
      return estadoVacio(lista, { titulo: "Sin reservas", texto: vista === "todas" ? "No hay reservas registradas." : "No hay reservas para hoy ni próximas. Pruebe «Todas» o registre una nueva." });
    }
    lista.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Cliente</th><th>Teléfono</th><th>Personas</th><th>Fecha</th><th>Hora</th><th>Mesa</th><th>Estado</th><th></th></tr></thead>
      <tbody>${reservas.map(r => `<tr>
        <td class="font-semibold">${h(r.nombre_cliente)}</td>
        <td class="tabular">${h(r.telefono_cliente)}</td>
        <td class="tabular">${r.numero_personas}</td>
        <td class="tabular">${fecha(r.fecha)}</td>
        <td class="tabular">${h(r.hora)}</td>
        <td>${r.mesa_numero ? `Mesa ${r.mesa_numero}` : "—"}</td>
        <td>${badge(r.estado)}</td>
        <td class="td-actions">${r.estado === "confirmada" ? `
          <button class="btn btn-sm btn-primary" data-accion="checkin" data-id="${h(r.id)}">Check-in</button>
          <button class="btn btn-sm btn-ghost" data-accion="mesa" data-id="${h(r.id)}">${r.mesa_id ? "Cambiar mesa" : "Asignar mesa"}</button>
          <button class="btn btn-sm btn-ghost" data-accion="noshow" data-id="${h(r.id)}">No Show</button>
          <button class="btn btn-sm btn-ghost" data-accion="cancelar" data-id="${h(r.id)}" style="color:var(--error)">Cancelar</button>` : ""}
        </td></tr>`).join("")}</tbody></table></div>`;
    lista._reservas = reservas;
  } catch (error) {
    estadoError(lista, error, cargar);
  }
}

async function alHacerClic(e) {
  const b = e.target.closest("[data-accion]");
  if (!b) return;
  const reserva = raiz.querySelector("#rs-lista")._reservas.find(r => String(r.id) === b.dataset.id);
  try {
    switch (b.dataset.accion) {
      case "checkin":
        await conCarga(b, "…", () => reservasSrv.checkin(reserva.id));
        toast(`Check-in de ${reserva.nombre_cliente}. Mesa ${reserva.mesa_numero} ocupada.`, "success");
        break;
      case "noshow":
        await conCarga(b, "…", () => reservasSrv.marcarNoShow(reserva.id));
        toast(`Reserva de ${reserva.nombre_cliente} marcada como No Show`, "success");
        break;
      case "cancelar":
        return confirmarCancelacion(reserva);
      case "mesa":
        return abrirAsignarMesa(reserva);
    }
    cargar();
  } catch (error) {
    toast(error.message, "error");
  }
}

function confirmarCancelacion(r) {
  abrirModal({
    titulo: "Cancelar reserva",
    cuerpo: `<div id="cr-cont"><p class="text-sm">¿El cliente <strong>${h(r.nombre_cliente)}</strong> avisó que no vendrá el ${fecha(r.fecha)} a las ${h(r.hora)}? La mesa quedará libre.</p></div>`,
    pie: `<button class="btn btn-ghost" data-cerrar-modal>Volver</button><button class="btn btn-danger" id="cr-ok">Cancelar reserva</button>`,
  });
  document.getElementById("cr-ok").addEventListener("click", async ev => {
    try {
      await conCarga(ev.currentTarget, "Cancelando…", () => reservasSrv.cancelar(r.id));
      cerrarModal();
      toast("Reserva cancelada", "success");
      cargar();
    } catch (error) { mostrarErrores(document.getElementById("cr-cont"), error); }
  });
}

function campoMesa(mesas, seleccionada, personas) {
  return `<select class="select" id="rs-mesa" data-campo="mesa_id">
    <option value="">Sin mesa (asignar después)</option>
    ${mesas.map(m => `<option value="${h(m.id)}" ${String(m.id) === String(seleccionada) ? "selected" : ""}>Mesa ${m.numero} · ${m.capacidad} pers.${personas && m.capacidad < personas ? " (capacidad insuficiente)" : ""}</option>`).join("")}
  </select>`;
}

async function abrirAsignarMesa(r) {
  const cuerpo = abrirModal({ titulo: `Mesa para ${r.nombre_cliente}`, cuerpo: `<div id="am-cont"></div>`,
    pie: `<button class="btn btn-ghost" data-cerrar-modal>Cancelar</button><button class="btn btn-primary" id="am-ok">Guardar</button>` });
  const cont = cuerpo.querySelector("#am-cont");
  estadoCargando(cont);
  try {
    const mesas = await mesasSrv.listarSimulado(); // SIMULACIÓN: mesas de JSON Server (D3)
    cont.innerHTML = `<form id="am-form" novalidate><p class="text-sm mb-4">${fecha(r.fecha)} · ${h(r.hora)} · ${r.numero_personas} personas</p>
      <div class="form-group"><label class="form-label" for="rs-mesa">Mesa</label>${campoMesa(mesas, r.mesa_id, r.numero_personas)}</div></form>`;
  } catch (error) { return estadoError(cont, error, () => abrirAsignarMesa(r)); }
  document.getElementById("am-ok").addEventListener("click", async ev => {
    const form = cont.querySelector("#am-form");
    const mesa_id = form.querySelector("#rs-mesa").value;
    if (!mesa_id) return mostrarErrores(form, { message: "Seleccione una mesa.", detalles: [{ campo: "mesa_id", mensaje: "Obligatorio" }] });
    try {
      const actualizada = await conCarga(ev.currentTarget, "Guardando…", () => reservasSrv.asignarMesa(r.id, mesa_id));
      cerrarModal();
      toast(`Mesa ${actualizada.mesa_numero} asignada a la reserva`, "success");
      cargar();
    } catch (error) { mostrarErrores(form, error); }
  });
}

async function abrirNueva() {
  const cuerpo = abrirModal({ titulo: "Nueva reserva", cuerpo: `<div id="rn-cont"></div>`,
    pie: `<button class="btn btn-ghost" data-cerrar-modal>Cancelar</button><button class="btn btn-primary" id="rsn-ok">Registrar reserva</button>` });
  const cont = cuerpo.querySelector("#rn-cont");
  estadoCargando(cont);
  let mesas;
  try { mesas = await mesasSrv.listarSimulado(); /* SIMULACIÓN: mesas de JSON Server (D3) */ } catch (error) { return estadoError(cont, error, abrirNueva); }
  cont.innerHTML = `<form id="rsn-form" novalidate>
    <div class="form-group"><label class="form-label" for="rs-nombre">Nombre del cliente</label>
      <input class="input" id="rs-nombre" maxlength="100" placeholder="Nombre completo" data-campo="nombre_cliente"></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label" for="rs-tel">Teléfono</label>
        <input class="input" id="rs-tel" type="tel" maxlength="15" placeholder="999-000-000" data-campo="telefono_cliente"></div>
      <div class="form-group"><label class="form-label" for="rs-personas">N.º de personas</label>
        <input class="input" id="rs-personas" type="number" min="1" value="2" data-campo="numero_personas"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label" for="rs-fecha">Fecha</label>
        <input class="input" id="rs-fecha" type="date" min="${hoyLima()}" value="${hoyLima()}" data-campo="fecha"></div>
      <div class="form-group"><label class="form-label" for="rs-hora">Hora</label>
        <input class="input" id="rs-hora" type="time" value="19:00" data-campo="hora"></div>
    </div>
    <div class="form-group"><label class="form-label" for="rs-mesa">Mesa (opcional)</label>${campoMesa(mesas, null, null)}</div>
  </form>`;
  document.getElementById("rsn-ok").addEventListener("click", async ev => {
    const form = cont.querySelector("#rsn-form");
    const datos = {
      nombre_cliente: form.querySelector("#rs-nombre").value.trim(),
      telefono_cliente: form.querySelector("#rs-tel").value.trim(),
      numero_personas: Number(form.querySelector("#rs-personas").value),
      fecha: form.querySelector("#rs-fecha").value,
      hora: form.querySelector("#rs-hora").value,
      mesa_id: form.querySelector("#rs-mesa").value || null,
    };
    // Validación en el frontend: si falla, no se envía la petición (escenario 4)
    const errores = [];
    if (datos.nombre_cliente.length < 3) errores.push({ campo: "nombre_cliente", mensaje: "Ingrese el nombre (3 a 100 caracteres)" });
    if (!/^[0-9 -]{7,15}$/.test(datos.telefono_cliente)) errores.push({ campo: "telefono_cliente", mensaje: "De 7 a 15 caracteres: dígitos, espacios o guiones" });
    if (!(Number.isInteger(datos.numero_personas) && datos.numero_personas >= 1)) errores.push({ campo: "numero_personas", mensaje: "Ingrese 1 o más personas" });
    if (!datos.fecha) errores.push({ campo: "fecha", mensaje: "Ingrese la fecha" });
    else if (datos.fecha < hoyLima()) errores.push({ campo: "fecha", mensaje: "La fecha no puede ser anterior a hoy" });
    if (!datos.hora) errores.push({ campo: "hora", mensaje: "Ingrese la hora" });
    if (errores.length) return mostrarErrores(form, { message: "Complete los campos obligatorios.", detalles: errores });
    limpiarErrores(form);
    try {
      const r = await conCarga(ev.currentTarget, "Registrando…", () => reservasSrv.crear(datos));
      cerrarModal();
      toast(`Reserva confirmada para ${r.nombre_cliente} el ${fecha(r.fecha)} a las ${r.hora}`, "success");
      cargar();
    } catch (error) { mostrarErrores(form, error); }
  });
}
