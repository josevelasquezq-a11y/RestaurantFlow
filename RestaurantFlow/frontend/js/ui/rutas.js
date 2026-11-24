/**
 * Pantallas, títulos y menú por rol (REQUISITOS_NO_FUNCIONALES §3, matriz v1.1).
 * Ocultar una opción no es seguridad: en el Laboratorio 5 el backend responde 403.
 */
export const PANTALLAS = [
  { id: "dashboard", titulo: "Inicio", icono: "home" },
  { id: "pedidos", titulo: "Pedidos", icono: "clipboard-list" },
  { id: "mesas", titulo: "Mesas", icono: "layout-grid" },
  { id: "cocina", titulo: "Cocina", icono: "chef-hat" },
  { id: "cuentas", titulo: "Cuentas y pagos", icono: "receipt" },
  { id: "inventario", titulo: "Inventario", icono: "package" },
  { id: "compras", titulo: "Compras y recepción", icono: "truck" },
  { id: "caja", titulo: "Caja", icono: "wallet" },
  { id: "reservas", titulo: "Reservas", icono: "calendar" },
  { id: "auditoria", titulo: "Auditoría", icono: "shield" },
  { id: "usuarios", titulo: "Usuarios", icono: "users" },
];

export const MENU_POR_ROL = {
  administrador: PANTALLAS.map(p => p.id),
  cajero: ["dashboard", "pedidos", "cuentas", "caja"],
  mesero: ["dashboard", "pedidos", "mesas", "cuentas", "reservas"],
  cocina_almacen: ["dashboard", "cocina", "inventario", "compras"],
};

let navegador = () => {};

export function registrarNavegador(fn) {
  navegador = fn;
}

/** Cambia de pantalla. Las vistas lo usan para enlazar entre sí. */
export function navegar(id, parametros = {}) {
  navegador(id, parametros);
}

export function puedeVer(rol, id) {
  return (MENU_POR_ROL[rol] || []).includes(id);
}
