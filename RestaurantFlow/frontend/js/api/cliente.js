/**
 * Cliente HTTP: el único archivo que usa fetch.
 *
 * Dos clientes con la misma lógica:
 * - apiBackend: backend real (CONFIG.API_BASE_URL). Envía el token en
 *   "Authorization: Bearer <token>" (API_CONTRATO §1.6). Ante un 401 con sesión
 *   iniciada, borra la sesión local y avisa a la aplicación para volver al inicio de sesión.
 * - api: API simulada con JSON Server (CONFIG.API_SIMULADA_URL), para los procesos
 *   que el backend aún no implementa. No envía el token.
 *
 * Ambos convierten cualquier falla al formato único de error del contrato (§2):
 *   { error: { codigo, mensaje, detalles: [] } }
 */
import { CONFIG } from "../config.js";
import { cerrarSesionLocal, token } from "./sesion.js";

export class ApiError extends Error {
  constructor(status, codigo, mensaje, detalles = [], origen = "backend") {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.detalles = detalles;
    this.origen = origen; // "backend" o "simulacion": indica qué servidor iniciar si no hay conexión
  }
}

const MENSAJES_POR_ESTADO = {
  400: ["VALIDACION", "Revise los datos ingresados."],
  401: ["SESION_EXPIRADA", "Su sesión expiró. Inicie sesión nuevamente."],
  403: ["ACCESO_DENEGADO", "Su rol no tiene permiso para esta operación."],
  404: ["NO_ENCONTRADO", "El registro solicitado no existe."],
  409: ["CONFLICTO", "La operación no es posible en el estado actual."],
  500: ["ERROR_INTERNO", "Ocurrió un error inesperado en el servidor. Intente nuevamente."],
};

const SIN_CONEXION = {
  backend: "No se pudo conectar con el servidor. Verifique que el backend esté en ejecución (npm run dev en la carpeta backend) e intente nuevamente.",
  // SIMULACIÓN: reemplazar en el Laboratorio 5
  simulacion: "No se pudo conectar con la API simulada. Inicie JSON Server (npx json-server db.json en la carpeta mock-api) e intente nuevamente.",
};

// La aplicación registra aquí qué hacer cuando el backend cierra la sesión (401).
let alCerrarSesion = () => {};

export function alCerrarSesionPorServidor(fn) {
  alCerrarSesion = fn;
}

function construirUrl(base, ruta, consulta) {
  const url = new URL(base.replace(/\/$/, "") + ruta);
  Object.entries(consulta || {}).forEach(([clave, valor]) => {
    if (valor === undefined || valor === null || valor === "") return;
    if (Array.isArray(valor)) valor.forEach(v => url.searchParams.append(clave, v));
    else url.searchParams.set(clave, valor);
  });
  return url;
}

function crearCliente({ base, origen, conToken }) {
  async function peticion(metodo, ruta, { consulta, cuerpo } = {}) {
    const cabeceras = { Accept: "application/json" };
    if (cuerpo !== undefined) cabeceras["Content-Type"] = "application/json";
    const t = conToken ? token() : null;
    if (t) cabeceras.Authorization = `Bearer ${t}`;

    const control = new AbortController();
    const temporizador = setTimeout(() => control.abort(), CONFIG.TIEMPO_ESPERA_MS);

    let respuesta;
    try {
      respuesta = await fetch(construirUrl(base, ruta, consulta), {
        method: metodo,
        headers: cabeceras,
        body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
        signal: control.signal,
      });
    } catch {
      throw new ApiError(0, "SIN_CONEXION", SIN_CONEXION[origen], [], origen);
    } finally {
      clearTimeout(temporizador);
    }

    let datos = null;
    const texto = await respuesta.text();
    if (texto) {
      try { datos = JSON.parse(texto); } catch { datos = null; }
    }

    if (!respuesta.ok) {
      let error;
      if (datos?.error?.codigo) {
        const e = datos.error;
        error = new ApiError(respuesta.status, e.codigo, e.mensaje, e.detalles || [], origen);
      } else {
        const [codigo, mensaje] = MENSAJES_POR_ESTADO[respuesta.status] || MENSAJES_POR_ESTADO[500];
        error = new ApiError(respuesta.status, codigo, mensaje, [], origen);
      }
      // 401 con sesión iniciada: el token expiró o fue invalidado. Los 401 del inicio de
      // sesión (CREDENCIALES_INVALIDAS, CUENTA_BLOQUEADA) no llevan token y se muestran en el formulario.
      if (conToken && t && respuesta.status === 401) {
        cerrarSesionLocal();
        alCerrarSesion(error.message);
      }
      throw error;
    }
    return datos;
  }

  return {
    get: (ruta, consulta) => peticion("GET", ruta, { consulta }),
    post: (ruta, cuerpo) => peticion("POST", ruta, { cuerpo }),
    patch: (ruta, cuerpo) => peticion("PATCH", ruta, { cuerpo }),
  };
}

/** Backend real: sesión (E-01, E-02) y proceso 1 (E-07, E-10 a E-15, E-18). */
export const apiBackend = crearCliente({ base: CONFIG.API_BASE_URL, origen: "backend", conToken: true });

// SIMULACIÓN: reemplazar en el Laboratorio 5. Cliente de JSON Server para los procesos aún no implementados.
export const api = crearCliente({ base: CONFIG.API_SIMULADA_URL, origen: "simulacion", conToken: false });
