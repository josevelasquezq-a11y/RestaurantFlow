/**
 * Servicio de usuarios · E-04 GET /usuarios · E-05 POST /usuarios · E-06 PATCH /usuarios/{id}
 * Solo Administrador. Las respuestas nunca incluyen contraseñas ni PIN.
 */
import { api } from "../api/cliente.js";
import { auditar, errorApi, exigirRol, indexar, validar, ahoraISO, usuarioSimulado } from "../simulacion/servidor.js";

const ROLES_CON_PIN = ["administrador", "cajero"];

async function rolesPorId() {
  return indexar(await api.get("/roles"));
}

export async function listar({ rol_id, activo } = {}) {
  exigirRol("administrador"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const [usuarios, roles] = await Promise.all([api.get("/usuarios", { rol_id }), rolesPorId()]);
  return usuarios
    .filter(u => activo === undefined || u.activo === activo)
    .map(u => ({ ...u, rol_nombre: roles.get(String(u.rol_id))?.nombre }));
}

export async function crear({ nombre_completo, username, rol_id, password, pin }) {
  exigirRol("administrador"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const roles = await rolesPorId();
  const rol = roles.get(String(rol_id));

  // SIMULACIÓN: reemplazar en el Laboratorio 5 (validaciones del servidor, §5)
  validar([
    (nombre_completo || "").trim().length < 3 && { campo: "nombre_completo", mensaje: "Ingrese de 3 a 100 caracteres" },
    !/^[a-z0-9._]{3,30}$/.test(username || "") && { campo: "username", mensaje: "De 3 a 30 caracteres: minúsculas, números, punto o guion bajo" },
    !rol && { campo: "rol_id", mensaje: "Seleccione un rol" },
    (password || "").length < 8 && { campo: "password", mensaje: "Mínimo 8 caracteres (D-34)" },
    rol && ROLES_CON_PIN.includes(rol.nombre) && !/^[0-9]{4,6}$/.test(pin || "") &&
      { campo: "pin", mensaje: "El PIN es obligatorio para administrador y cajero (4 a 6 dígitos)" },
  ]);
  const existentes = await api.get("/usuarios", { username });
  if (existentes.length) {
    throw errorApi(409, "USUARIO_DUPLICADO", `El nombre de usuario "${username}" ya existe.`,
                   [{ campo: "username", mensaje: "Elija otro nombre de usuario" }]);
  }

  // SIMULACIÓN: reemplazar en el Laboratorio 5. El backend real guardará password_hash y pin_hash (bcrypt).
  // En db.json no se guardan contraseñas ni PIN, ni siquiera de prueba.
  const nuevo = await api.post("/usuarios", {
    rol_id, nombre_completo: nombre_completo.trim(), username, activo: true,
    tiene_pin: Boolean(pin), bloqueado_hasta: null, creado_en: ahoraISO(),
  });
  await auditar({ operacion: "crear_usuario", entidad: "usuario", registro_id: nuevo.id, detalle: username });
  return { ...nuevo, rol_nombre: rol.nombre };
}

export async function modificar(id, cambios) {
  exigirRol("administrador"); // SIMULACIÓN: reemplazar en el Laboratorio 5
  const [actual, roles] = await Promise.all([api.get(`/usuarios/${id}`), rolesPorId()]);
  const yo = usuarioSimulado(); // SIMULACIÓN: usuario de JSON Server (D2)
  const nuevoRol = cambios.rol_id ? roles.get(String(cambios.rol_id)) : roles.get(String(actual.rol_id));

  // SIMULACIÓN: reemplazar en el Laboratorio 5
  validar([
    cambios.nombre_completo !== undefined && cambios.nombre_completo.trim().length < 3 &&
      { campo: "nombre_completo", mensaje: "Ingrese de 3 a 100 caracteres" },
    cambios.password && cambios.password.length < 8 && { campo: "password", mensaje: "Mínimo 8 caracteres (D-34)" },
    cambios.pin && !/^[0-9]{4,6}$/.test(cambios.pin) && { campo: "pin", mensaje: "El PIN tiene de 4 a 6 dígitos" },
    nuevoRol && ROLES_CON_PIN.includes(nuevoRol.nombre) && !actual.tiene_pin && !cambios.pin &&
      { campo: "pin", mensaje: "Este rol requiere PIN" },
  ]);
  if (String(id) === String(yo.id) &&
      (cambios.activo === false || (nuevoRol && nuevoRol.nombre !== "administrador"))) {
    throw errorApi(409, "OPERACION_NO_PERMITIDA",
      "Un administrador no puede desactivarse ni quitarse el rol a sí mismo (D-35).");
  }

  const datos = {};
  ["nombre_completo", "rol_id", "activo"].forEach(k => { if (cambios[k] !== undefined) datos[k] = cambios[k]; });
  if (cambios.pin) datos.tiene_pin = true;
  if (cambios.password) datos.bloqueado_hasta = null;
  const actualizado = await api.patch(`/usuarios/${id}`, datos);
  await auditar({ operacion: "modificar_usuario", entidad: "usuario", registro_id: id,
                  detalle: cambios.activo === false ? "Desactivado" : cambios.activo === true ? "Activado" : "Datos actualizados" });
  return { ...actualizado, rol_nombre: roles.get(String(actualizado.rol_id))?.nombre };
}
