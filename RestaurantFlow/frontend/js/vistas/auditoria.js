/**
 * Pantalla de Auditoría · Solo Administrador · E-47 GET /auditoria (con filtros y paginación)
 */
import * as auditoriaSrv from "../servicios/auditoria.js";
import * as usuariosSrv from "../servicios/usuarios.js";
import { badge, estadoCargando, estadoError, estadoVacio, fechaHora, h, OPERACIONES, ROLES } from "../ui/componentes.js";

const LIMITE = 20;
let raiz = null;
let filtros = { desde: "", hasta: "", usuario_id: "", resultado: "", operacion: "" };
let pagina = 1;

export function render(el) {
  raiz = el;
  el.innerHTML = `
    <form class="toolbar" id="au-filtros" novalidate style="align-items:flex-end">
      <div class="form-group" style="margin:0"><label class="form-label" for="au-desde">Desde</label>
        <input class="input" type="date" id="au-desde" data-campo="desde" value="${h(filtros.desde)}"></div>
      <div class="form-group" style="margin:0"><label class="form-label" for="au-hasta">Hasta</label>
        <input class="input" type="date" id="au-hasta" data-campo="hasta" value="${h(filtros.hasta)}"></div>
      <div class="form-group" style="margin:0"><label class="form-label" for="au-usuario">Usuario</label>
        <select class="select" id="au-usuario"><option value="">Todos</option></select></div>
      <div class="form-group" style="margin:0"><label class="form-label" for="au-operacion">Operación</label>
        <select class="select" id="au-operacion"><option value="">Todas</option>
          ${Object.entries(OPERACIONES).map(([v, t]) => `<option value="${v}" ${v === filtros.operacion ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="form-group" style="margin:0"><label class="form-label" for="au-resultado">Resultado</label>
        <select class="select" id="au-resultado"><option value="">Todos</option>
          <option value="exito" ${filtros.resultado === "exito" ? "selected" : ""}>Éxito</option>
          <option value="fallo" ${filtros.resultado === "fallo" ? "selected" : ""}>Fallo</option></select></div>
      <button class="btn btn-primary" type="submit">Filtrar</button>
    </form>
    <div id="au-tabla"></div>`;
  usuariosSrv.listar().then(us => {
    raiz.querySelector("#au-usuario").innerHTML = `<option value="">Todos</option>` +
      us.map(u => `<option value="${h(u.id)}" ${String(u.id) === filtros.usuario_id ? "selected" : ""}>${h(u.nombre_completo)}</option>`).join("");
  }).catch(() => {});
  el.querySelector("#au-filtros").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.currentTarget;
    filtros = {
      desde: f.querySelector("#au-desde").value, hasta: f.querySelector("#au-hasta").value,
      usuario_id: f.querySelector("#au-usuario").value, operacion: f.querySelector("#au-operacion").value,
      resultado: f.querySelector("#au-resultado").value,
    };
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) {
      return estadoError(raiz.querySelector("#au-tabla"), { message: "La fecha «Desde» no puede ser posterior a «Hasta»." });
    }
    pagina = 1;
    cargar();
  });
  el.querySelector("#au-tabla").addEventListener("click", e => {
    const b = e.target.closest("[data-pagina]");
    if (b) { pagina = Number(b.dataset.pagina); cargar(); }
  });
  cargar();
}

async function cargar() {
  const cont = raiz.querySelector("#au-tabla");
  estadoCargando(cont, "Cargando registros de auditoría…");
  try {
    const consulta = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v));
    const { datos, total } = await auditoriaSrv.listar({ ...consulta, pagina, limite: LIMITE });
    if (!datos.length) return estadoVacio(cont, { titulo: "Sin registros", texto: "No hay eventos con estos filtros." });
    const paginas = Math.ceil(total / LIMITE);
    cont.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Rol</th><th>Operación</th><th>Registro</th><th>Resultado</th><th>Detalle</th></tr></thead>
      <tbody>${datos.map(a => `<tr>
        <td class="tabular">${fechaHora(a.fecha_hora)}</td>
        <td>${h(a.usuario_nombre || "—")}</td>
        <td class="text-sm" style="color:var(--registrado)">${h(ROLES[a.rol_nombre] || "—")}</td>
        <td>${h(OPERACIONES[a.operacion] || a.operacion)}</td>
        <td class="text-sm">${h(a.registro_id || "—")}</td>
        <td>${badge(a.resultado)}</td>
        <td class="text-sm" style="color:var(--registrado)">${h(a.detalle || "")}${a.autorizado_por_nombre ? `<div>Autorizó: ${h(a.autorizado_por_nombre)}</div>` : ""}</td>
      </tr>`).join("")}</tbody></table></div>
      <div class="pager">
        <span class="text-sm" style="color:var(--registrado)">${total} registros · página ${pagina} de ${paginas}</span>
        <button class="btn btn-sm btn-secondary" data-pagina="${pagina - 1}" ${pagina <= 1 ? "disabled" : ""}>Anterior</button>
        <button class="btn btn-sm btn-secondary" data-pagina="${pagina + 1}" ${pagina >= paginas ? "disabled" : ""}>Siguiente</button>
      </div>`;
  } catch (error) {
    estadoError(cont, error, cargar);
  }
}
