/** Servicio de proveedores (proceso 6) · E-31 GET /proveedores · E-32 POST /proveedores · Administrador, Cocina/Almacén */
import { api } from "../api/cliente.js";
import { errorApi, exigirRol, validar } from "../simulacion/servidor.js";

const normalizar = t => (t || "").trim().toLocaleLowerCase("es");

export async function listar({ nombre } = {}) {
  exigirRol("administrador", "cocina_almacen"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const proveedores = await api.get("/proveedores");
  // SIMULACIÓN: reemplazar en el Laboratorio 5. El backend hará la búsqueda parcial sin distinguir mayúsculas
  return proveedores
    .filter(p => !nombre || normalizar(p.nombre).includes(normalizar(nombre)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export async function crear({ nombre }) {
  exigirRol("administrador", "cocina_almacen"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const limpio = (nombre || "").trim();
  validar([(limpio.length < 3 || limpio.length > 120) && { campo: "proveedor", mensaje: "El nombre tiene de 3 a 120 caracteres" }]);
  const todos = await api.get("/proveedores");
  if (todos.some(p => normalizar(p.nombre) === normalizar(limpio))) {
    throw errorApi(409, "PROVEEDOR_DUPLICADO", `El proveedor "${limpio}" ya existe. Selecciónelo de la lista.`,
                   [{ campo: "proveedor", mensaje: "Ya existe" }]);
  }
  return api.post("/proveedores", { nombre: limpio });
}
