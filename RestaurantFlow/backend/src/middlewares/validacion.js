// Valida la entrada con esquemas zod (API_CONTRATO.md §5, regla de seguridad 19).
// Si falla: 400 VALIDACION con un elemento en `detalles` por campo inválido.
// Los datos validados (sin campos desconocidos) quedan en req.validado, porque en
// Express 5 req.query no se puede reasignar.
const ErrorApi = require('../errores/errorApi');

const ORIGENES = [
  ['cuerpo', 'body'],
  ['parametros', 'params'],
  ['consulta', 'query'],
];

function validar(esquemas) {
  return (req, res, next) => {
    const validado = {};
    const detalles = [];

    for (const [nombre, propiedad] of ORIGENES) {
      const esquema = esquemas[nombre];
      if (!esquema) continue;
      const resultado = esquema.safeParse(req[propiedad] ?? {});
      if (resultado.success) {
        validado[nombre] = resultado.data;
      } else {
        for (const problema of resultado.error.issues) {
          detalles.push({ campo: problema.path.join('.') || nombre, mensaje: problema.message });
        }
      }
    }

    if (detalles.length > 0) {
      return next(new ErrorApi('VALIDACION', 'Hay datos inválidos o incompletos. Revise los campos indicados.', detalles));
    }
    req.validado = validado;
    return next();
  };
}

module.exports = { validar };
