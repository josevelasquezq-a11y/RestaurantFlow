// Esquemas de entrada del módulo mesas (API_CONTRATO.md E-07).
const { z } = require('zod');

const ESTADOS_MESA = ['libre', 'ocupada', 'reservada'];

// Un filtro puede llegar una vez (?estado=libre) o repetido (?estado=libre&estado=ocupada).
const listaDeEstados = z
  .union([z.enum(ESTADOS_MESA), z.array(z.enum(ESTADOS_MESA))], {
    error: 'El estado debe ser libre, ocupada o reservada.',
  })
  .transform((valor) => (Array.isArray(valor) ? valor : [valor]));

const esquemaConsultaMesas = z.object({
  estado: listaDeEstados.optional(),
});

module.exports = { esquemaConsultaMesas };
