// E-14 POST /pedidos/{id}/detalles y E-15 PATCH /detalles-pedido/{id} (RF-03 sin PIN, D-19).
// Seed: pedido 1 (mesero1, ya enviado), pedido 3 (mesero1, líneas 7 y 8 en registrado),
// pedido 2 (mesero2), pedido 5 (mesero1, cerrado). Línea 2: en_preparacion; línea 3: entregado.
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const {
  recargarBaseDatos, consultar, desactivarProducto, obtenerToken, ultimoIdAuditoria, auditoriaDesde,
} = require('../apoyo/baseDatosPrueba');

let token;

beforeAll(async () => {
  token = {
    admin: await obtenerToken('admin'),
    cajero: await obtenerToken('cajero1'),
    mesero1: await obtenerToken('mesero1'),
    mesero2: await obtenerToken('mesero2'),
  };
});

beforeEach(recargarBaseDatos);

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  await pool.end();
});

function agregar(quien, pedidoId, cuerpo) {
  const peticion = request(app).post(`/api/pedidos/${pedidoId}/detalles`).send(cuerpo);
  return quien ? peticion.set('Authorization', `Bearer ${token[quien]}`) : peticion;
}

function modificar(quien, detalleId, cuerpo) {
  const peticion = request(app).patch(`/api/detalles-pedido/${detalleId}`).send(cuerpo);
  return quien ? peticion.set('Authorization', `Bearer ${token[quien]}`) : peticion;
}

function esperarError(respuesta, estado, codigo, campo) {
  expect(respuesta.status).toBe(estado);
  expect(respuesta.body.error.codigo).toBe(codigo);
  if (campo) expect(respuesta.body.error.detalles.map((detalle) => detalle.campo)).toContain(campo);
}

const SUSPIRO = { producto_id: 8, cantidad: 1, observacion: null };

describe('E-14 · POST /api/pedidos/{id}/detalles', () => {
  test('201: agrega sin PIN a un pedido ya enviado; la línea entra en registrado (D-19)', async () => {
    const respuesta = await agregar('mesero1', 1, SUSPIRO);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toEqual({
      id: expect.any(Number),
      producto_id: 8,
      producto_nombre: 'Suspiro Limeño',
      cantidad: 1,
      precio_unitario: 16,
      observacion: null,
      estado: 'registrado',
      enviado_en: null,
      listo_en: null,
      entregado_en: null,
    });

    const pedido = await request(app).get('/api/pedidos/1').set('Authorization', `Bearer ${token.mesero1}`);
    expect(pedido.body.total).toBe(124); // 108 + 16
    expect(pedido.body.estado_preparacion).toBe('registrado');
  });

  test('registra modificar_pedido en auditoría', async () => {
    const desde = await ultimoIdAuditoria();
    const respuesta = await agregar('mesero1', 1, SUSPIRO);

    const filas = await auditoriaDesde(desde);
    expect(filas).toEqual([expect.objectContaining({
      usuario_id: 4, operacion: 'modificar_pedido', entidad: 'detalle_pedido', registro_id: respuesta.body.id, resultado: 'exito',
    })]);
  });

  test('400 VALIDACION: cantidad fuera de rango, producto faltante o id inválido', async () => {
    esperarError(await agregar('mesero1', 1, { producto_id: 8, cantidad: 0 }), 400, 'VALIDACION', 'cantidad');
    esperarError(await agregar('mesero1', 1, { cantidad: 1 }), 400, 'VALIDACION', 'producto_id');
    esperarError(await agregar('mesero1', 'abc', SUSPIRO), 400, 'VALIDACION', 'id');
  });

  test('404 NO_ENCONTRADO: pedido o producto inexistente', async () => {
    esperarError(await agregar('mesero1', 999, SUSPIRO), 404, 'NO_ENCONTRADO');
    esperarError(await agregar('mesero1', 1, { producto_id: 999, cantidad: 1 }), 404, 'NO_ENCONTRADO');
  });

  test('409 PEDIDO_NO_ABIERTO y PRODUCTO_INACTIVO', async () => {
    esperarError(await agregar('mesero1', 5, SUSPIRO), 409, 'PEDIDO_NO_ABIERTO');
    await desactivarProducto(8);
    esperarError(await agregar('mesero1', 1, SUSPIRO), 409, 'PRODUCTO_INACTIVO');
  });

  test('403: pedido de otro mesero o rol sin permiso; 401 sin token', async () => {
    esperarError(await agregar('mesero1', 2, SUSPIRO), 403, 'ACCESO_DENEGADO');
    esperarError(await agregar('cajero', 1, SUSPIRO), 403, 'ACCESO_DENEGADO');
    esperarError(await agregar(null, 1, SUSPIRO), 401, 'SESION_EXPIRADA');
  });

  test('el administrador puede agregar a cualquier pedido abierto', async () => {
    expect((await agregar('admin', 2, SUSPIRO)).status).toBe(201);
  });
});

describe('E-15 · PATCH /api/detalles-pedido/{id}', () => {
  test('200: modifica cantidad y observación de una línea en registrado (RF-03)', async () => {
    const respuesta = await modificar('mesero1', 7, { cantidad: 3, observacion: 'Sin cebolla' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({ id: 7, cantidad: 3, observacion: 'Sin cebolla', estado: 'registrado', precio_unitario: 38 });
  });

  test('cambia solo lo enviado: observación sola, o null para borrarla', async () => {
    const soloObservacion = await modificar('mesero1', 7, { observacion: 'Bien cocido' });
    expect(soloObservacion.body).toMatchObject({ cantidad: 1, observacion: 'Bien cocido' });

    const borrada = await modificar('mesero1', 7, { observacion: null });
    expect(borrada.body).toMatchObject({ cantidad: 1, observacion: null });
  });

  test('registra modificar_pedido en auditoría', async () => {
    const desde = await ultimoIdAuditoria();
    await modificar('mesero1', 7, { cantidad: 2 });

    const filas = await auditoriaDesde(desde);
    expect(filas).toEqual([expect.objectContaining({
      usuario_id: 4, operacion: 'modificar_pedido', entidad: 'detalle_pedido', registro_id: 7, resultado: 'exito',
    })]);
  });

  test('400: línea ya enviada sin PIN; el cambio no se aplica', async () => {
    esperarError(await modificar('mesero1', 2, { cantidad: 2 }), 400, 'VALIDACION', 'pin');
    const [linea] = await consultar('SELECT cantidad FROM detalle_pedido WHERE id = 2');
    expect(linea.cantidad).toBe(1);
  });

  test('400: cuerpo vacío, cantidad fuera de rango, o pin y estado (aún no disponibles)', async () => {
    esperarError(await modificar('mesero1', 7, {}), 400, 'VALIDACION', 'cantidad');
    esperarError(await modificar('mesero1', 7, { cantidad: 100 }), 400, 'VALIDACION', 'cantidad');
    esperarError(await modificar('mesero1', 7, { cantidad: 2, pin: '1234' }), 400, 'VALIDACION', 'pin');
    esperarError(await modificar('mesero1', 7, { estado: 'anulado' }), 400, 'VALIDACION', 'estado');
  });

  test('409 TRANSICION_INVALIDA: la línea está entregada', async () => {
    esperarError(await modificar('mesero1', 3, { cantidad: 2 }), 409, 'TRANSICION_INVALIDA');
  });

  test('409 PEDIDO_NO_ABIERTO: el pedido está cerrado', async () => {
    esperarError(await modificar('mesero1', 12, { cantidad: 2 }), 409, 'PEDIDO_NO_ABIERTO');
  });

  test('404 NO_ENCONTRADO: la línea no existe', async () => {
    esperarError(await modificar('mesero1', 999, { cantidad: 2 }), 404, 'NO_ENCONTRADO');
  });

  test('403: línea de un pedido de otro mesero o rol sin permiso; 401 sin token', async () => {
    esperarError(await modificar('mesero2', 7, { cantidad: 2 }), 403, 'ACCESO_DENEGADO');
    esperarError(await modificar('cajero', 7, { cantidad: 2 }), 403, 'ACCESO_DENEGADO');
    esperarError(await modificar(null, 7, { cantidad: 2 }), 401, 'SESION_EXPIRADA');
  });

  test('el administrador puede modificar la línea de cualquier mesero', async () => {
    expect((await modificar('admin', 7, { cantidad: 2 })).status).toBe(200);
  });
});
