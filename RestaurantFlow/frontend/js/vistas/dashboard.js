/**
 * Inicio (dashboard). No tiene endpoint propio: arma sus indicadores con los
 * endpoints que el rol puede consultar (API_CONTRATO §3, nota del dashboard).
 * Backend real: mesas (E-07: administrador y mesero) y pedidos abiertos (E-11: administrador,
 * cajero y mesero). Simulados: stock bajo, reservas de hoy y cocina.
 */
import { rolActual } from "../api/sesion.js";
import * as mesasSrv from "../servicios/mesas.js";
import * as pedidosSrv from "../servicios/pedidos.js";
import * as insumosSrv from "../servicios/insumos.js";
import * as reservasSrv from "../servicios/reservas.js";
import * as detallesSrv from "../servicios/detallesPedido.js";
import { badge, claseFranja, dinero, estadoCargando, estadoError, h, haceMinutos, hoyLima, icono } from "../ui/componentes.js";

// Cada tarjeta se pide solo con los roles que el backend acepta (evita 403)
const PERMISOS = {
  mesas: ["administrador", "mesero"], // E-07
  pedidos: ["administrador", "cajero", "mesero"], // E-11
  insumos: ["administrador", "cocina_almacen"],
  reservas: ["administrador", "mesero"],
  cocina: ["cocina_almacen"],
};
const puede = clave => PERMISOS[clave].includes(rolActual());

function tarjeta(etiquetaTexto, valor, meta, color = "") {
  return `<div class="stat-card">
    <div class="stat-label">${h(etiquetaTexto)}</div>
    <div class="stat-value" ${color ? `style="color:${color}"` : ""}>${h(valor)}</div>
    <div class="stat-meta">${h(meta)}</div>
  </div>`;
}

// E-11 no incluye los productos: la comanda resumida muestra la cabecera del pedido
function ticketPedido(p) {
  return `<div class="ticket">
    <div class="ticket-stripe ${claseFranja(p.estado_preparacion)}"></div>
    <div class="ticket-body">
      <div class="ticket-header">
        <div class="ticket-number">${h(p.id)}</div>
        <div class="ticket-meta"><span>Mesa ${h(p.mesa_numero)}</span>
          <span class="ticket-timer">${icono("clock")} ${h(haceMinutos(p.creado_en))}</span></div>
      </div>
      <div class="ticket-item">
        <span class="ticket-item-name">${h(p.mesero_nombre)}</span>${badge(p.estado_preparacion)}
        <span class="tabular font-semibold">${h(dinero(p.total))}</span>
      </div>
    </div>
  </div>`;
}

export async function render(el) {
  estadoCargando(el, "Cargando el resumen del día…");
  try {
    const hoy = hoyLima();
    const [mesas, pedidos, insumos, reservas, cocina] = await Promise.all([
      puede("mesas") ? mesasSrv.listar() : null,
      puede("pedidos") ? pedidosSrv.listar({ estado: "abierto" }) : null,
      puede("insumos") ? insumosSrv.listar() : null,
      puede("reservas") ? reservasSrv.listar({ fecha: hoy, estado: "confirmada" }) : null,
      puede("cocina") ? detallesSrv.listarCocina() : null,
    ]);

    const tarjetas = [];
    if (mesas) {
      const n = e => mesas.filter(m => m.estado === e).length;
      tarjetas.push(tarjeta("Mesas libres", n("libre"), `${n("ocupada")} ocupadas · ${n("reservada")} reservadas`, "var(--mesa-libre)"));
    }
    if (pedidos) tarjetas.push(tarjeta("Pedidos abiertos", pedidos.length, "Registrados o en atención"));
    if (cocina) tarjetas.push(tarjeta("En cocina", cocina.filter(d => d.estado === "en_preparacion").length,
                                      `${cocina.filter(d => d.estado === "listo").length} listos para entregar`));
    if (insumos) {
      const bajos = insumos.filter(i => i.bajo_minimo).length;
      tarjetas.push(tarjeta("Stock bajo", bajos, "Insumos bajo el mínimo", bajos ? "var(--error)" : "var(--listo)"));
    }
    if (reservas) tarjetas.push(tarjeta("Reservas de hoy", reservas.length, "Confirmadas"));

    const paneles = [];
    if (pedidos) {
      paneles.push(`<div class="panel" style="flex:1;min-width:280px">
        <div class="panel-header"><span class="card-title">Comandas abiertas</span>
          <button class="btn btn-sm btn-secondary" data-view="pedidos">Ver todas</button></div>
        <div class="panel-body" style="display:flex;flex-direction:column;gap:12px">
          ${pedidos.slice(0, 3).map(ticketPedido).join("") || `<p class="text-sm" style="color:var(--registrado)">No hay pedidos abiertos.</p>`}
        </div></div>`);
    }
    if (mesas) {
      paneles.push(`<div class="panel" style="flex:1;min-width:240px">
        <div class="panel-header"><span class="card-title">Estado de mesas</span>
          <button class="btn btn-sm btn-secondary" data-view="mesas">Mapa</button></div>
        <div class="panel-body"><div class="mesa-grid">
          ${mesas.map(m => `<div class="mesa-card ${h(m.estado)}"><div class="mesa-number">${h(m.numero)}</div>
            ${badge(m.estado)}<div class="mesa-capacity">${h(m.capacidad)} pers.</div></div>`).join("")}
        </div></div></div>`);
    }
    if (insumos && !mesas) {
      const bajos = insumos.filter(i => i.bajo_minimo);
      paneles.push(`<div class="panel" style="flex:1;min-width:260px">
        <div class="panel-header"><span class="card-title">Insumos bajo el mínimo</span>
          <button class="btn btn-sm btn-secondary" data-view="inventario">Inventario</button></div>
        <div class="panel-body">${bajos.map(i => `<div class="flex justify-between text-sm" style="padding:6px 0">
          <span>${h(i.nombre)}</span><span class="tabular" style="color:var(--error)">${i.stock_actual} / ${i.stock_minimo} ${h(i.unidad_medida)}</span></div>`).join("")
          || `<p class="text-sm" style="color:var(--registrado)">Todos los insumos están sobre el mínimo.</p>`}</div></div>`);
    }

    el.innerHTML = `<div class="stats-grid">${tarjetas.join("")}</div>
      <div class="flex gap-4" style="flex-wrap:wrap">${paneles.join("")}</div>`;
  } catch (error) {
    estadoError(el, error, () => render(el));
  }
}
