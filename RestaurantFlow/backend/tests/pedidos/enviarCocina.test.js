// E-18 · POST /api/pedidos/{id}/envios-cocina (RF-08).
// Seed: pedido 3 (mesero1, sin enviar, líneas 7 y 8 en registrado); pedido 1 (mesero1, enviado
// el 10/11 a las 12:16); pedido 2 (mesero2); pedido 5 (mesero1, cerrado).
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const { recargarBaseDatos, consultar, obtenerToken, ultimoIdAuditoria, auditoriaDesde } = require('../apoyo/baseDatosPrueba');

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

function enviar(quien, pedidoId) {
  const peticion = request(app).post(`/api/pedidos/${pedidoId}/envios-cocina`);
  return quien ? peticion.set('Authorization', `Bearer ${token[quien]}`) : peticion;
}

function esperarError(respuesta, estado, codigo) {
  expect(respuesta.status).toBe(estado);
  expect(respuesta.body.error.codigo).toBe(codigo);
}

describe('E-18 · envío a cocina', () => {
  test('201: todas las líneas registrado pasan a en_preparacion y el pedido registra su primer envío', async () => {
    const respuesta = await enviar('mesero1', 3);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toEqual({
      pedido_id: 3,
      enviado_en: expect.stringMatching(/Z$/),
      detalles_enviados: [7, 8],
    });

    const lineas = await consultar('SELECT id, estado, enviado_en FROM detalle_pedido WHERE pedido_id = 3 ORDER BY id');
    for (const linea of lineas) {
      expect(linea.estado).toBe('en_preparacion');
      expect(linea.enviado_en.toISOString()).toBe(respuesta.body.enviado_en);
    }
    const [pedido] = await consultar('SELECT enviado_en FROM pedido WHERE id = 3');
    expect(pedido.enviado_en.toISOString()).toBe(respuesta.body.enviado_en);
  });

  test('un segundo envío solo manda las líneas nuevas y conserva el enviado_en del primer envío', async () => {
    const agregada = await request(app)
      .post('/api/pedidos/1/detalles')
      .set('Authorization', `Bearer ${token.mesero1}`)
      .send({ producto_id: 8, cantidad: 1 });

    const respuesta = await enviar('mesero1', 1);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.detalles_enviados).toEqual([agregada.body.id]);
    const [pedido] = await consultar('SELECT enviado_en FROM pedido WHERE id = 1');
    expect(pedido.enviado_en.toISOString()).toBe('2026-11-10T17:16:00.000Z');
  });

  test('registra enviar_cocina en auditoría', async () => {
    const desde = await ultimoIdAuditoria();
    await enviar('mesero1', 3);

    const filas = await auditoriaDesde(desde);
    expect(filas).toEqual([expect.objectContaining({
      usuario_id: 4, operacion: 'enviar_cocina', entidad: 'pedido', registro_id: 3, resultado: 'exito',
    })]);
  });

  test('409 SIN_PRODUCTOS_POR_ENVIAR cuando no quedan líneas en registrado', async () => {
    await enviar('mesero1', 3);
    esperarError(await enviar('mesero1', 3), 409, 'SIN_PRODUCTOS_POR_ENVIAR');
  });

  test('409 PEDIDO_NO_ABIERTO con un pedido cerrado', async () => {
    esperarError(await enviar('mesero1', 5), 409, 'PEDIDO_NO_ABIERTO');
  });

  test('404 NO_ENCONTRADO y 400 VALIDACION', async () => {
    esperarError(await enviar('mesero1', 999), 404, 'NO_ENCONTRADO');
    esperarError(await enviar('mesero1', 'abc'), 400, 'VALIDACION');
  });

  test('403: pedido de otro mesero o rol sin permiso; 401 sin token', async () => {
    esperarError(await enviar('mesero2', 3), 403, 'ACCESO_DENEGADO');
    esperarError(await enviar('cajero', 3), 403, 'ACCESO_DENEGADO');
    esperarError(await enviar(null, 3), 401, 'SESION_EXPIRADA');
    const [linea] = await consultar('SELECT estado FROM detalle_pedido WHERE id = 7');
    expect(linea.estado).toBe('registrado');
  });

  test('el administrador puede enviar el pedido de cualquier mesero', async () => {
    expect((await enviar('admin', 3)).status).toBe(201);
  });
});
