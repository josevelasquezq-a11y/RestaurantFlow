// Manejo central de errores con la estructura única del contrato (API_CONTRATO.md §2.1).
const ErrorApi = require('./errorApi');

const MENSAJE_ERROR_INTERNO = 'Ocurrió un error inesperado en el servidor. Intente nuevamente.';

// Cualquier ruta que no exista responde 404 NO_ENCONTRADO.
function rutaNoEncontrada(req, res, next) {
  next(new ErrorApi('NO_ENCONTRADO', 'La ruta solicitada no existe.'));
}

// Convierte cualquier error en { error: { codigo, mensaje, detalles } }.
// Express reconoce el manejador de errores porque recibe cuatro parámetros.
function manejadorErrores(error, req, res, next) {
  let errorApi = error;

  if (!(error instanceof ErrorApi)) {
    if (error.type && error.status >= 400 && error.status < 500) {
      // Errores al leer el cuerpo de la petición (JSON mal formado, demasiado grande…).
      const mensaje = error.type === 'entity.parse.failed'
        ? 'El cuerpo de la petición no es un JSON válido.'
        : 'El cuerpo de la petición no es válido.';
      errorApi = new ErrorApi('VALIDACION', mensaje);
    } else {
      // Solo se registra el nombre y el mensaje; nunca el cuerpo de la petición (regla de seguridad 13).
      console.error(`Error no controlado: ${error.name}: ${error.message}`);
      errorApi = new ErrorApi('ERROR_INTERNO', MENSAJE_ERROR_INTERNO);
    }
  }

  // El 500 nunca expone trazas, consultas SQL ni nombres de tablas: solo se envían estos tres campos.
  res.status(errorApi.estado).json({
    error: {
      codigo: errorApi.codigo,
      mensaje: errorApi.message,
      detalles: errorApi.detalles,
    },
  });
}

module.exports = { rutaNoEncontrada, manejadorErrores };
