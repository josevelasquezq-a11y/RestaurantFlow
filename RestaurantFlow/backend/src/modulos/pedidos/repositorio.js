// Consultas SQL del módulo pedidos. Todas parametrizadas (regla de seguridad 18).

// Datos de un pedido con sus valores calculados (D-09, D-05):
// - total = Σ(cantidad × precio_unitario) de las líneas no anuladas − descuento de su cuenta.
// - rango_preparacion = estado menos avanzado entre las líneas no anuladas
//   (1 registrado, 2 en_preparacion, 3 listo, 4 entregado); NULL si no tiene líneas vigentes.
const SELECT_PEDIDO = `
  SELECT p.id, p.mesa_id, m.numero AS mesa_numero, p.mesero_id, u.nombre_completo AS mesero_nombre,
         p.estado, p.enviado_en, p.creado_en, c.id AS cuenta_id,
         COALESCE(l.subtotal, 0) - COALESCE(c.descuento_monto, 0) AS total,
         l.rango_preparacion
    FROM pedido p
    JOIN mesa m ON m.id = p.mesa_id
    JOIN usuario u ON u.id = p.mesero_id
    LEFT JOIN cuenta c ON c.pedido_id = p.id
    LEFT JOIN LATERAL (
           SELECT SUM(d.cantidad * d.precio_unitario) AS subtotal,
                  MIN(CASE d.estado WHEN 'registrado' THEN 1 WHEN 'en_preparacion' THEN 2
                                    WHEN 'listo' THEN 3 WHEN 'entregado' THEN 4 END) AS rango_preparacion
             FROM detalle_pedido d
            WHERE d.pedido_id = p.id AND d.estado <> 'anulado'
         ) l ON TRUE`;

const SELECT_DETALLE = `
  SELECT d.id, d.pedido_id, d.producto_id, pr.nombre AS producto_nombre, d.cantidad, d.precio_unitario,
         d.observacion, d.estado, d.enviado_en, d.listo_en, d.entregado_en
    FROM detalle_pedido d
    JOIN producto pr ON pr.id = d.producto_id`;

// ---- Consultas ----

async function listarProductos(ejecutor, { categoria, activo }) {
  const { rows } = await ejecutor.query(
    `SELECT id, nombre, categoria, precio, activo
       FROM producto
      WHERE ($1::text IS NULL OR categoria = $1)
        AND ($2::boolean IS NULL OR activo = $2)
      ORDER BY id`,
    [categoria ?? null, activo ?? null],
  );
  return rows;
}

async function listarPedidos(ejecutor, { estados, mesaId, meseroId }) {
  const { rows } = await ejecutor.query(
    `${SELECT_PEDIDO}
      WHERE ($1::text[] IS NULL OR p.estado = ANY($1::text[]))
        AND ($2::int IS NULL OR p.mesa_id = $2)
        AND ($3::int IS NULL OR p.mesero_id = $3)
      ORDER BY p.creado_en DESC, p.id DESC`,
    [estados ?? null, mesaId ?? null, meseroId ?? null],
  );
  return rows;
}

async function obtenerPedido(ejecutor, pedidoId) {
  const { rows } = await ejecutor.query(`${SELECT_PEDIDO} WHERE p.id = $1`, [pedidoId]);
  return rows[0] ?? null;
}

async function listarDetalles(ejecutor, pedidoId) {
  const { rows } = await ejecutor.query(`${SELECT_DETALLE} WHERE d.pedido_id = $1 ORDER BY d.id`, [pedidoId]);
  return rows;
}

async function obtenerDetalle(ejecutor, detalleId) {
  const { rows } = await ejecutor.query(`${SELECT_DETALLE} WHERE d.id = $1`, [detalleId]);
  return rows[0] ?? null;
}

async function buscarProductos(ejecutor, productoIds) {
  const { rows } = await ejecutor.query(
    'SELECT id, nombre, precio, activo FROM producto WHERE id = ANY($1::int[])',
    [productoIds],
  );
  return rows;
}

// ---- Bloqueos (dentro de una transacción) ----

// Bloquea la fila de la mesa: dos comandas simultáneas para la misma mesa se atienden una tras otra.
async function bloquearMesa(cliente, mesaId) {
  const { rows } = await cliente.query('SELECT id, estado FROM mesa WHERE id = $1 FOR UPDATE', [mesaId]);
  return rows[0] ?? null;
}

async function bloquearPedido(cliente, pedidoId) {
  const { rows } = await cliente.query(
    'SELECT id, mesero_id, estado FROM pedido WHERE id = $1 FOR UPDATE',
    [pedidoId],
  );
  return rows[0] ?? null;
}

async function bloquearDetalle(cliente, detalleId) {
  const { rows } = await cliente.query(
    'SELECT id, pedido_id, estado FROM detalle_pedido WHERE id = $1 FOR UPDATE',
    [detalleId],
  );
  return rows[0] ?? null;
}

async function mesaTienePedidoAbierto(cliente, mesaId) {
  const { rowCount } = await cliente.query(
    "SELECT 1 FROM pedido WHERE mesa_id = $1 AND estado = 'abierto'",
    [mesaId],
  );
  return rowCount > 0;
}

// ---- Escrituras (dentro de una transacción) ----

async function insertarPedido(cliente, { mesaId, meseroId }) {
  const { rows } = await cliente.query(
    "INSERT INTO pedido (mesa_id, mesero_id, estado) VALUES ($1, $2, 'abierto') RETURNING id",
    [mesaId, meseroId],
  );
  return rows[0].id;
}

async function insertarDetalle(cliente, { pedidoId, productoId, cantidad, precioUnitario, observacion }) {
  const { rows } = await cliente.query(
    `INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario, observacion, estado)
     VALUES ($1, $2, $3, $4, $5, 'registrado')
     RETURNING id`,
    [pedidoId, productoId, cantidad, precioUnitario, observacion ?? null],
  );
  return rows[0].id;
}

// Cuenta del pedido con IGV de 18 % (D-11).
async function insertarCuenta(cliente, pedidoId) {
  const { rows } = await cliente.query(
    "INSERT INTO cuenta (pedido_id, tasa_impuesto, estado) VALUES ($1, 18.00, 'abierta') RETURNING id",
    [pedidoId],
  );
  return rows[0].id;
}

// La mesa pasa a ocupada solo si estaba libre (D-03); si ya estaba ocupada, queda igual.
async function ocuparMesaSiLibre(cliente, mesaId) {
  await cliente.query("UPDATE mesa SET estado = 'ocupada' WHERE id = $1 AND estado = 'libre'", [mesaId]);
}

async function actualizarDetalle(cliente, detalleId, { cantidad, observacion }) {
  await cliente.query(
    `UPDATE detalle_pedido
        SET cantidad    = CASE WHEN $2::boolean THEN $3::smallint ELSE cantidad END,
            observacion = CASE WHEN $4::boolean THEN $5::varchar ELSE observacion END
      WHERE id = $1`,
    [detalleId, cantidad !== undefined, cantidad ?? null, observacion !== undefined, observacion ?? null],
  );
}

// E-18: todas las líneas registrado pasan a en_preparacion con la misma hora de envío.
async function enviarLineasRegistradas(cliente, pedidoId) {
  const { rows } = await cliente.query(
    `UPDATE detalle_pedido
        SET estado = 'en_preparacion', enviado_en = CURRENT_TIMESTAMP
      WHERE pedido_id = $1 AND estado = 'registrado'
      RETURNING id, enviado_en`,
    [pedidoId],
  );
  return rows;
}

// El enviado_en del pedido es el del primer envío: solo se asigna si estaba vacío.
async function registrarPrimerEnvio(cliente, pedidoId) {
  await cliente.query(
    'UPDATE pedido SET enviado_en = COALESCE(enviado_en, CURRENT_TIMESTAMP) WHERE id = $1',
    [pedidoId],
  );
}

module.exports = {
  listarProductos,
  listarPedidos,
  obtenerPedido,
  listarDetalles,
  obtenerDetalle,
  buscarProductos,
  bloquearMesa,
  bloquearPedido,
  bloquearDetalle,
  mesaTienePedidoAbierto,
  insertarPedido,
  insertarDetalle,
  insertarCuenta,
  ocuparMesaSiLibre,
  actualizarDetalle,
  enviarLineasRegistradas,
  registrarPrimerEnvio,
};
