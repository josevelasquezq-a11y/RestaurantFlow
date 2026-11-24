// Reglas del proceso 1. Gestión de pedidos, primer corte sin PIN
// (RF-01, RF-02, RF-03 sin PIN, RF-05, RF-08; API_CONTRATO.md E-10 a E-15 y E-18).
const pool = require('../../db/pool');
const { conTransaccion } = require('../../db/transaccion');
const ErrorApi = require('../../errores/errorApi');
// Se usa el objeto del módulo (no la función suelta) para poder simular fallos en las pruebas.
const auditoria = require('../../auditoria/registrarAuditoria');
const repositorio = require('./repositorio');

const ESTADOS_PREPARACION = [null, 'registrado', 'en_preparacion', 'listo', 'entregado'];

// Importes como número con 2 decimales (pg entrega NUMERIC como texto).
function aDinero(valor) {
  return valor === null || valor === undefined ? null : Math.round(Number(valor) * 100) / 100;
}

function formatearPedido(fila) {
  return {
    id: fila.id,
    mesa_id: fila.mesa_id,
    mesa_numero: fila.mesa_numero,
    mesero_id: fila.mesero_id,
    mesero_nombre: fila.mesero_nombre,
    estado: fila.estado,
    estado_preparacion: ESTADOS_PREPARACION[fila.rango_preparacion ?? 0],
    total: aDinero(fila.total),
    enviado_en: fila.enviado_en,
    creado_en: fila.creado_en,
  };
}

function formatearDetalle(fila) {
  return {
    id: fila.id,
    producto_id: fila.producto_id,
    producto_nombre: fila.producto_nombre,
    cantidad: fila.cantidad,
    precio_unitario: aDinero(fila.precio_unitario),
    observacion: fila.observacion,
    estado: fila.estado,
    enviado_en: fila.enviado_en,
    listo_en: fila.listo_en,
    entregado_en: fila.entregado_en,
  };
}

// RF-02 y API_CONTRATO.md §1.7: el mesero solo trabaja con sus propios pedidos.
function verificarPropietario(usuario, pedido) {
  if (usuario.rol === 'mesero' && pedido.mesero_id !== usuario.id) {
    throw new ErrorApi('ACCESO_DENEGADO', 'Este pedido pertenece a otro mesero.');
  }
}

function verificarPedidoAbierto(pedido) {
  if (pedido.estado !== 'abierto') {
    throw new ErrorApi('PEDIDO_NO_ABIERTO', `El pedido ${pedido.id} está ${pedido.estado}: ya no se puede modificar.`);
  }
}

function noEncontrado(mensaje) {
  return new ErrorApi('NO_ENCONTRADO', mensaje);
}

async function pedidoCompleto(ejecutor, pedidoId) {
  const pedido = await repositorio.obtenerPedido(ejecutor, pedidoId);
  const detalles = await repositorio.listarDetalles(ejecutor, pedidoId);
  return { ...formatearPedido(pedido), cuenta_id: pedido.cuenta_id, detalles: detalles.map(formatearDetalle) };
}

// ---- E-10 · GET /productos ----
async function listarProductos(filtros) {
  const filas = await repositorio.listarProductos(pool, filtros);
  return filas.map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    categoria: fila.categoria,
    precio: aDinero(fila.precio),
    activo: fila.activo,
  }));
}

// ---- E-11 · GET /pedidos ----
async function listarPedidos(usuario, { estado, mesa_id: mesaId }) {
  // El filtro por mesero lo pone el servidor a partir del token, nunca el cliente.
  const meseroId = usuario.rol === 'mesero' ? usuario.id : null;
  const filas = await repositorio.listarPedidos(pool, { estados: estado, mesaId, meseroId });
  return filas.map(formatearPedido);
}

// ---- E-12 · GET /pedidos/{id} ----
async function obtenerPedido(usuario, pedidoId) {
  const pedido = await repositorio.obtenerPedido(pool, pedidoId);
  if (!pedido) throw noEncontrado(`El pedido ${pedidoId} no existe.`);
  verificarPropietario(usuario, pedido);
  return pedidoCompleto(pool, pedidoId);
}

// Valida que todos los productos existan (404) y devuelve un mapa por id.
async function cargarProductos(ejecutor, productoIds) {
  const productos = await repositorio.buscarProductos(ejecutor, [...new Set(productoIds)]);
  const porId = new Map(productos.map((producto) => [producto.id, producto]));
  for (const id of productoIds) {
    if (!porId.has(id)) throw noEncontrado(`El producto ${id} no existe.`);
  }
  return porId;
}

function verificarProductosActivos(productos) {
  for (const producto of productos) {
    if (!producto.activo) {
      throw new ErrorApi('PRODUCTO_INACTIVO', `El producto "${producto.nombre}" no está disponible en la carta.`);
    }
  }
}

function esPedidoAbiertoDuplicado(error) {
  return error.code === '23505' && error.constraint === 'ux_pedido_abierto_por_mesa';
}

// ---- E-13 · POST /pedidos (una sola transacción, RF-01, RF-05, D-03, D-11) ----
async function crearPedido(usuario, { mesa_id: mesaId, detalles }) {
  let pedidoId;
  try {
    pedidoId = await conTransaccion(async (cliente) => {
      // 1) Bloqueo de la fila de la mesa: evita la carrera entre dos comandas simultáneas.
      const mesa = await repositorio.bloquearMesa(cliente, mesaId);
      if (!mesa) throw noEncontrado(`La mesa ${mesaId} no existe.`);

      const productos = await cargarProductos(cliente, detalles.map((linea) => linea.producto_id));

      if (mesa.estado === 'reservada') {
        throw new ErrorApi('MESA_RESERVADA', `La mesa ${mesaId} está reservada: primero registre el check-in de la reserva.`);
      }
      if (await repositorio.mesaTienePedidoAbierto(cliente, mesaId)) {
        throw new ErrorApi('MESA_CON_PEDIDO', `La mesa ${mesaId} ya tiene un pedido abierto.`);
      }
      verificarProductosActivos(productos.values());

      const nuevoId = await repositorio.insertarPedido(cliente, { mesaId, meseroId: usuario.id });
      for (const linea of detalles) {
        await repositorio.insertarDetalle(cliente, {
          pedidoId: nuevoId,
          productoId: linea.producto_id,
          cantidad: linea.cantidad,
          precioUnitario: productos.get(linea.producto_id).precio, // precio vigente del producto
          observacion: linea.observacion,
        });
      }
      await repositorio.insertarCuenta(cliente, nuevoId);
      await repositorio.ocuparMesaSiLibre(cliente, mesaId);
      await auditoria.registrarAuditoria(cliente, {
        usuarioId: usuario.id,
        rolId: usuario.rol_id,
        operacion: 'crear_pedido',
        entidad: 'pedido',
        registroId: nuevoId,
        resultado: 'exito',
      });
      return nuevoId;
    });
  } catch (error) {
    // 2) Última barrera: el índice único ux_pedido_abierto_por_mesa de la base.
    if (esPedidoAbiertoDuplicado(error)) {
      throw new ErrorApi('MESA_CON_PEDIDO', `La mesa ${mesaId} ya tiene un pedido abierto.`);
    }
    throw error;
  }
  return pedidoCompleto(pool, pedidoId);
}

// ---- E-14 · POST /pedidos/{id}/detalles (sin PIN, D-19) ----
async function agregarDetalle(usuario, pedidoId, linea) {
  const detalleId = await conTransaccion(async (cliente) => {
    const pedido = await repositorio.bloquearPedido(cliente, pedidoId);
    if (!pedido) throw noEncontrado(`El pedido ${pedidoId} no existe.`);
    verificarPropietario(usuario, pedido);
    const productos = await cargarProductos(cliente, [linea.producto_id]);
    verificarPedidoAbierto(pedido);
    verificarProductosActivos(productos.values());

    const nuevoId = await repositorio.insertarDetalle(cliente, {
      pedidoId,
      productoId: linea.producto_id,
      cantidad: linea.cantidad,
      precioUnitario: productos.get(linea.producto_id).precio,
      observacion: linea.observacion,
    });
    await auditoria.registrarAuditoria(cliente, {
      usuarioId: usuario.id,
      rolId: usuario.rol_id,
      operacion: 'modificar_pedido',
      entidad: 'detalle_pedido',
      registroId: nuevoId,
      resultado: 'exito',
      detalle: `Producto agregado al pedido ${pedidoId}`,
    });
    return nuevoId;
  });
  return formatearDetalle(await repositorio.obtenerDetalle(pool, detalleId));
}

// ---- E-15 · PATCH /detalles-pedido/{id} (solo líneas en registrado, sin PIN) ----
async function modificarDetalle(usuario, detalleId, cambios) {
  await conTransaccion(async (cliente) => {
    const actual = await repositorio.obtenerDetalle(cliente, detalleId);
    if (!actual) throw noEncontrado(`El producto del pedido ${detalleId} no existe.`);

    // Orden de bloqueo: primero el pedido y luego la línea (igual que E-18), para evitar interbloqueos.
    const pedido = await repositorio.bloquearPedido(cliente, actual.pedido_id);
    verificarPropietario(usuario, pedido);
    const linea = await repositorio.bloquearDetalle(cliente, detalleId);
    verificarPedidoAbierto(pedido);

    if (linea.estado === 'entregado' || linea.estado === 'anulado') {
      throw new ErrorApi('TRANSICION_INVALIDA', `El producto está ${linea.estado}: ya no se puede modificar.`);
    }
    if (linea.estado !== 'registrado') {
      throw new ErrorApi('VALIDACION', 'El producto ya fue enviado a cocina.', [
        { campo: 'pin', mensaje: 'Modificar un producto enviado a cocina requiere el PIN de un administrador o cajero.' },
      ]);
    }

    await repositorio.actualizarDetalle(cliente, detalleId, cambios);
    await auditoria.registrarAuditoria(cliente, {
      usuarioId: usuario.id,
      rolId: usuario.rol_id,
      operacion: 'modificar_pedido',
      entidad: 'detalle_pedido',
      registroId: detalleId,
      resultado: 'exito',
      detalle: `Producto modificado en el pedido ${pedido.id}`,
    });
  });
  return formatearDetalle(await repositorio.obtenerDetalle(pool, detalleId));
}

// ---- E-18 · POST /pedidos/{id}/envios-cocina (RF-08) ----
async function enviarACocina(usuario, pedidoId) {
  return conTransaccion(async (cliente) => {
    const pedido = await repositorio.bloquearPedido(cliente, pedidoId);
    if (!pedido) throw noEncontrado(`El pedido ${pedidoId} no existe.`);
    verificarPropietario(usuario, pedido);
    verificarPedidoAbierto(pedido);

    const enviadas = await repositorio.enviarLineasRegistradas(cliente, pedidoId);
    if (enviadas.length === 0) {
      throw new ErrorApi('SIN_PRODUCTOS_POR_ENVIAR', `El pedido ${pedidoId} no tiene productos pendientes de enviar a cocina.`);
    }
    await repositorio.registrarPrimerEnvio(cliente, pedidoId);
    await auditoria.registrarAuditoria(cliente, {
      usuarioId: usuario.id,
      rolId: usuario.rol_id,
      operacion: 'enviar_cocina',
      entidad: 'pedido',
      registroId: pedidoId,
      resultado: 'exito',
      detalle: `Productos enviados: ${enviadas.length}`,
    });
    return {
      pedido_id: pedidoId,
      enviado_en: enviadas[0].enviado_en,
      detalles_enviados: enviadas.map((fila) => fila.id).sort((a, b) => a - b),
    };
  });
}

module.exports = {
  listarProductos,
  listarPedidos,
  obtenerPedido,
  crearPedido,
  agregarDetalle,
  modificarDetalle,
  enviarACocina,
};
