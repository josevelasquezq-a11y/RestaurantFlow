// Restringe un endpoint a los roles permitidos (RNF-11, matriz de RNF §3).
// Se usa siempre después de autenticar. Rol sin permiso: 403 ACCESO_DENEGADO.
const ErrorApi = require('../errores/errorApi');

// Los 4 roles fijos (RNF §2.2), para endpoints que admiten a todos (por ejemplo, E-02).
const TODOS_LOS_ROLES = Object.freeze(['administrador', 'cajero', 'mesero', 'cocina_almacen']);

function permitirRoles(...roles) {
  return (req, res, next) => {
    if (!req.usuario || !roles.includes(req.usuario.rol)) {
      return next(new ErrorApi('ACCESO_DENEGADO', 'No tiene permiso para realizar esta operación.'));
    }
    return next();
  };
}

module.exports = { permitirRoles, TODOS_LOS_ROLES };
