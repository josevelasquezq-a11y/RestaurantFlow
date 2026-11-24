// Esquemas de entrada del módulo pedidos (API_CONTRATO.md E-10 a E-15 y E-18, §5).
const { z } = require('zod');

const CATEGORIAS = ['entradas', 'fondos', 'bebidas', 'postres'];
const ESTADOS_PEDIDO = ['abierto', 'cerrado', 'anulado'];

// Identificador en el cuerpo JSON: entero positivo.
const idCuerpo = (nombre) => z
  .number({ error: `El campo ${nombre} es obligatorio y debe ser un número entero.` })
  .int(`El campo ${nombre} debe ser un número entero.`)
  .positive(`El campo ${nombre} debe ser mayor que cero.`);

// Identificador en la ruta o en la consulta: llega como texto y se convierte a entero.
const idTexto = (nombre) => z.coerce
  .number({ error: `El campo ${nombre} debe ser un número entero.` })
  .int(`El campo ${nombre} debe ser un número entero.`)
  .positive(`El campo ${nombre} debe ser mayor que cero.`);

const cantidad = z
  .number({ error: 'La cantidad es obligatoria y debe ser un número entero.' })
  .int('La cantidad debe ser un número entero.')
  .min(1, 'La cantidad debe estar entre 1 y 99.')
  .max(99, 'La cantidad debe estar entre 1 y 99.');

// Observación por producto: hasta 200 caracteres; vacía se guarda como null.
const observacion = z
  .string({ error: 'La observación debe ser un texto.' })
  .trim()
  .max(200, 'La observación tiene como máximo 200 caracteres.')
  .nullable()
  .optional()
  .transform((valor) => (valor === '' ? null : valor));

// Un filtro puede llegar una vez o repetido (?estado=a&estado=b).
const listaDe = (valores, mensaje) => z
  .union([z.enum(valores), z.array(z.enum(valores))], { error: mensaje })
  .transform((valor) => (Array.isArray(valor) ? valor : [valor]));

const esquemaParametroId = z.object({ id: idTexto('id') });

// E-10
const esquemaConsultaProductos = z.object({
  categoria: z.enum(CATEGORIAS, { error: 'La categoría debe ser entradas, fondos, bebidas o postres.' }).optional(),
  activo: z
    .enum(['true', 'false'], { error: 'El filtro activo debe ser true o false.' })
    .transform((valor) => valor === 'true')
    .optional(),
});

// E-11
const esquemaConsultaPedidos = z.object({
  estado: listaDe(ESTADOS_PEDIDO, 'El estado debe ser abierto, cerrado o anulado.').optional(),
  mesa_id: idTexto('mesa_id').optional(),
});

// E-14 (y cada línea de E-13)
const esquemaLinea = z.object({
  producto_id: idCuerpo('producto_id'),
  cantidad,
  observacion,
});

// E-13
const esquemaCrearPedido = z.object({
  mesa_id: idCuerpo('mesa_id'),
  detalles: z
    .array(esquemaLinea, { error: 'Debe indicar los productos del pedido.' })
    .min(1, 'El pedido debe tener al menos un producto.'),
});

// E-15: solo cantidad y observación de una línea en estado registrado.
// pin (E-16) y estado (E-17) se rechazan: este corte no los implementa.
const esquemaModificarLinea = z
  .object({
    cantidad: cantidad.optional(),
    observacion,
    pin: z.undefined({ error: 'La modificación con PIN de productos enviados aún no está disponible.' }).optional(),
    estado: z.undefined({ error: 'La anulación de productos aún no está disponible.' }).optional(),
  })
  .refine((datos) => datos.cantidad !== undefined || datos.observacion !== undefined, {
    error: 'Indique la cantidad o la observación a modificar.',
    path: ['cantidad'],
  });

module.exports = {
  esquemaParametroId,
  esquemaConsultaProductos,
  esquemaConsultaPedidos,
  esquemaLinea,
  esquemaCrearPedido,
  esquemaModificarLinea,
};
