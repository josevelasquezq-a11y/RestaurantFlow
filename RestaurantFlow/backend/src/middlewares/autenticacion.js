// Verifica el token de sesión (API_CONTRATO.md §1.6, RNF §2.1).
// Cualquier falla responde 401 SESION_EXPIRADA: token ausente, mal formado, alterado,
// vencido, invalidado por cierre de sesión o caducado por 30 minutos de inactividad.
const jwt = require('jsonwebtoken');
const config = require('../config');
const ErrorApi = require('../errores/errorApi');
const { almacenSesiones } = require('../modulos/sesion/almacenSesiones');

const MENSAJE_SESION = 'Su sesión no es válida o expiró. Inicie sesión nuevamente.';

function autenticar(req, res, next) {
  const encabezado = req.get('Authorization') ?? '';
  const [esquema, token] = encabezado.split(' ');
  if (esquema !== 'Bearer' || !token) {
    return next(new ErrorApi('SESION_EXPIRADA', MENSAJE_SESION));
  }

  let datos;
  try {
    datos = jwt.verify(token, config.jwtSecreto, { algorithms: ['HS256'] });
  } catch {
    return next(new ErrorApi('SESION_EXPIRADA', MENSAJE_SESION));
  }

  const sesion = typeof datos.jti === 'string' ? almacenSesiones.usar(datos.jti) : null;
  if (!sesion) {
    return next(new ErrorApi('SESION_EXPIRADA', MENSAJE_SESION));
  }

  req.usuario = { id: sesion.usuarioId, rol_id: sesion.rolId, rol: sesion.rol, jti: datos.jti };
  return next();
}

module.exports = { autenticar };
