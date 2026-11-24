/**
 * Pantalla de Usuarios · Solo Administrador
 * Endpoints: E-03 GET /roles · E-04 GET /usuarios · E-05 POST /usuarios · E-06 PATCH /usuarios/{id}
 */
import * as usuariosSrv from "../servicios/usuarios.js";
import * as rolesSrv from "../servicios/roles.js";
import {
  abrirModal, cerrarModal, conCarga, estadoCargando, estadoError, estadoVacio, fecha, h, icono, limpiarErrores,
  mostrarErrores, ROLES, toast,
} from "../ui/componentes.js";

const ROLES_CON_PIN = ["administrador", "cajero"];
let raiz = null;
let usuarios = [];
let roles = [];

export function render(el) {
  raiz = el;
  el.innerHTML = `
    <div class="toolbar"><button class="btn btn-primary" id="us-nuevo">${icono("plus")} Crear usuario</button></div>
    <div id="us-lista"></div>`;
  el.querySelector("#us-nuevo").addEventListener("click", () => abrirFormulario(null));
  el.querySelector("#us-lista").addEventListener("click", async e => {
    const editar = e.target.closest("[data-editar]");
    const estado = e.target.closest("[data-activo]");
    if (editar) abrirFormulario(usuarios.find(u => String(u.id) === editar.dataset.editar));
    if (estado) {
      try {
        const u = await conCarga(estado, "…", () => usuariosSrv.modificar(estado.dataset.id, { activo: estado.dataset.activo === "1" }));
        toast(`${u.nombre_completo} ${u.activo ? "activado" : "desactivado"}`, "success");
        cargar();
      } catch (error) { toast(error.message, "error"); }
    }
  });
  cargar();
}

async function cargar() {
  const lista = raiz.querySelector("#us-lista");
  estadoCargando(lista, "Cargando usuarios…");
  try {
    [usuarios, roles] = await Promise.all([usuariosSrv.listar(), rolesSrv.listar()]);
    if (!usuarios.length) return estadoVacio(lista, { titulo: "Sin usuarios", texto: "Cree el primer usuario." });
    lista.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>PIN</th><th>Estado</th><th>Creado</th><th></th></tr></thead>
      <tbody>${usuarios.map(u => `<tr>
        <td class="font-semibold">${h(u.nombre_completo)}</td>
        <td>${h(u.username)}</td>
        <td>${h(ROLES[u.rol_nombre])}</td>
        <td>${ROLES_CON_PIN.includes(u.rol_nombre) ? (u.tiene_pin ? `<span class="badge badge-listo">Configurado</span>` : `<span class="badge badge-error">Falta</span>`) : "—"}</td>
        <td><span class="badge ${u.activo ? "badge-listo" : "badge-error"}">${u.activo ? "Activo" : "Inactivo"}</span></td>
        <td class="tabular">${fecha(u.creado_en)}</td>
        <td class="td-actions">
          <button class="btn btn-sm btn-ghost" data-editar="${h(u.id)}">Editar</button>
          <button class="btn btn-sm btn-ghost" data-id="${h(u.id)}" data-activo="${u.activo ? "0" : "1"}">${u.activo ? "Desactivar" : "Activar"}</button>
        </td></tr>`).join("")}</tbody></table></div>`;
  } catch (error) {
    estadoError(lista, error, cargar);
  }
}

function abrirFormulario(u) {
  const nuevo = !u;
  const cuerpo = abrirModal({
    titulo: nuevo ? "Crear usuario" : `Editar ${u.nombre_completo}`,
    cuerpo: `<form id="uf-form" novalidate>
      <div class="form-group"><label class="form-label" for="uf-nombre">Nombre completo</label>
        <input class="input" id="uf-nombre" maxlength="100" value="${h(u?.nombre_completo || "")}" placeholder="Nombre y apellido" data-campo="nombre_completo"></div>
      <div class="form-group"><label class="form-label" for="uf-username">Nombre de usuario</label>
        <input class="input" id="uf-username" maxlength="30" value="${h(u?.username || "")}" ${nuevo ? "" : "disabled"} placeholder="usuario" data-campo="username" autocomplete="off">
        ${nuevo ? `<span class="form-hint">Minúsculas, números, punto o guion bajo.</span>` : ""}</div>
      <div class="form-group"><label class="form-label" for="uf-rol">Rol</label>
        <select class="select" id="uf-rol" data-campo="rol_id"><option value="">Seleccione</option>
          ${roles.map(r => `<option value="${h(r.id)}" data-nombre="${h(r.nombre)}" ${String(r.id) === String(u?.rol_id) ? "selected" : ""}>${h(ROLES[r.nombre])}</option>`).join("")}</select></div>
      <div class="form-group"><label class="form-label" for="uf-pass">${nuevo ? "Contraseña temporal" : "Nueva contraseña (opcional)"}</label>
        <input class="input" id="uf-pass" type="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres" data-campo="password"></div>
      <div class="form-group hidden" id="uf-pin-grupo"><label class="form-label" for="uf-pin">PIN de autorización ${nuevo || !u?.tiene_pin ? "" : "(opcional, para cambiarlo)"}</label>
        <input class="input" id="uf-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="4 a 6 dígitos" data-campo="pin">
        <span class="form-hint">Obligatorio para administrador y cajero.</span></div>
      <p class="form-hint">La contraseña y el PIN no se guardan en la API simulada. En el Laboratorio 5 el backend los guardará como hash.</p>
    </form>`,
    pie: `<button class="btn btn-ghost" data-cerrar-modal>Cancelar</button><button class="btn btn-primary" id="uf-guardar">${nuevo ? "Crear usuario" : "Guardar cambios"}</button>`,
  });
  const form = cuerpo.querySelector("#uf-form");
  const rolSel = form.querySelector("#uf-rol");
  const actualizarPin = () => {
    const nombre = rolSel.selectedOptions[0]?.dataset.nombre;
    form.querySelector("#uf-pin-grupo").classList.toggle("hidden", !ROLES_CON_PIN.includes(nombre));
  };
  rolSel.addEventListener("change", actualizarPin);
  actualizarPin();

  document.getElementById("uf-guardar").addEventListener("click", async ev => {
    const rolNombre = rolSel.selectedOptions[0]?.dataset.nombre;
    const datos = {
      nombre_completo: form.querySelector("#uf-nombre").value.trim(),
      username: form.querySelector("#uf-username").value.trim(),
      rol_id: rolSel.value,
      password: form.querySelector("#uf-pass").value,
      pin: ROLES_CON_PIN.includes(rolNombre) ? form.querySelector("#uf-pin").value.trim() : "",
    };
    // Validación en el frontend (API_CONTRATO §5)
    const errores = [];
    if (datos.nombre_completo.length < 3) errores.push({ campo: "nombre_completo", mensaje: "Ingrese de 3 a 100 caracteres" });
    if (nuevo && !/^[a-z0-9._]{3,30}$/.test(datos.username)) errores.push({ campo: "username", mensaje: "De 3 a 30 caracteres: minúsculas, números, punto o guion bajo" });
    if (!datos.rol_id) errores.push({ campo: "rol_id", mensaje: "Seleccione un rol" });
    if ((nuevo || datos.password) && datos.password.length < 8) errores.push({ campo: "password", mensaje: "Mínimo 8 caracteres" });
    const pinObligatorio = ROLES_CON_PIN.includes(rolNombre) && (nuevo || !u.tiene_pin);
    if ((pinObligatorio || datos.pin) && !/^[0-9]{4,6}$/.test(datos.pin)) errores.push({ campo: "pin", mensaje: "El PIN tiene de 4 a 6 dígitos" });
    if (errores.length) return mostrarErrores(form, { message: "Revise los campos marcados.", detalles: errores });
    limpiarErrores(form);
    try {
      if (nuevo) {
        const creado = await conCarga(ev.currentTarget, "Creando…", () => usuariosSrv.crear(datos));
        toast(`Usuario ${creado.username} creado`, "success");
      } else {
        const cambios = { nombre_completo: datos.nombre_completo, rol_id: datos.rol_id };
        if (datos.password) cambios.password = datos.password;
        if (datos.pin) cambios.pin = datos.pin;
        await conCarga(ev.currentTarget, "Guardando…", () => usuariosSrv.modificar(u.id, cambios));
        toast("Usuario actualizado", "success");
      }
      cerrarModal();
      cargar();
    } catch (error) { mostrarErrores(form, error); }
  });
}
