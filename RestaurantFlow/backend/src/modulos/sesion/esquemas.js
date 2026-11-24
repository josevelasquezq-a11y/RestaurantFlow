// Esquemas de entrada del módulo sesion (API_CONTRATO.md E-01, §5).
const { z } = require('zod');

const esquemaLogin = z.object({
  username: z
    .string({ error: 'El usuario es obligatorio.' })
    .trim()
    .min(1, 'El usuario es obligatorio.')
    .max(30, 'El usuario tiene como máximo 30 caracteres.'),
  password: z
    .string({ error: 'La contraseña es obligatoria.' })
    .min(1, 'La contraseña es obligatoria.')
    .max(72, 'La contraseña tiene como máximo 72 caracteres.'),
});

module.exports = { esquemaLogin };
