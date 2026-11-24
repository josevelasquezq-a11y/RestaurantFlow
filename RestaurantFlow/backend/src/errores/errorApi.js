// Error de la API con el formato del contrato (API_CONTRATO.md §2.1).
// El estado HTTP se toma del catálogo; un código fuera del catálogo es un error de programación.
const CODIGOS = require('./codigos');

class ErrorApi extends Error {
  constructor(codigo, mensaje, detalles = []) {
    if (!Object.hasOwn(CODIGOS, codigo)) {
      throw new Error(`Código de error fuera del catálogo de API_CONTRATO.md §2.3: ${codigo}`);
    }
    super(mensaje);
    this.name = 'ErrorApi';
    this.codigo = codigo;
    this.estado = CODIGOS[codigo];
    this.detalles = detalles;
  }
}

module.exports = ErrorApi;
