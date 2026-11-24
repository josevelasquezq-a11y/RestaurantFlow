/**
 * Configuración del frontend de RestaurantFlow.
 *
 * Es el ÚNICO lugar donde se definen las direcciones de la API.
 * - API_BASE_URL: backend real del Laboratorio 14 (sesión y proceso 1 de pedidos).
 * - API_SIMULADA_URL: API simulada con JSON Server para los procesos aún no implementados.
 *
 * Cuando todos los procesos usen el backend real: eliminar API_SIMULADA_URL, poner
 * MODO_SIMULACION en false y eliminar la carpeta js/simulacion (AGENTS.md, regla 8).
 */
export const CONFIG = {
  // Backend real (desarrollo: npm run dev en backend/)
  API_BASE_URL: "http://localhost:4000/api",

  // SIMULACIÓN: reemplazar en el Laboratorio 5. JSON Server para los procesos que aún no tiene el backend
  API_SIMULADA_URL: "http://localhost:3000",

  // SIMULACIÓN: reemplazar en el Laboratorio 5 (con el backend real debe ser false)
  MODO_SIMULACION: true,

  // Tiempo máximo de espera de una petición antes de mostrar error de conexión
  TIEMPO_ESPERA_MS: 8000,

  // La pantalla de cocina se actualiza sola cada 10 segundos (RNF-03)
  INTERVALO_COCINA_MS: 10000,

  // Moneda y zona horaria del restaurante (Lima, Perú)
  MONEDA: "PEN",
  LOCALE: "es-PE",
};
