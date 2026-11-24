// E-10 GET /productos, E-11 GET /pedidos y E-12 GET /pedidos/{id} (RF-01, RF-02, D-05, D-09).
// En el seed, mesero1 (id 4) tiene los pedidos 1, 3 y 5, y mesero2 (id 5) los pedidos 2, 4 y 6.
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const { recargarBaseDatos, desactivarProducto, obtenerToken } = require('../apoyo/baseDatosPrueba');

let token;

beforeAll(async () => {
  token = {
    admin: await obtenerToken('admin'),
    cajero: await obtenerToken('cajero1'),
    mesero1: await obtenerToken('mesero1'),
    mesero2: await obtenerToken('mesero2'),
    cocina: await obtenerToken('cocina1'),
  };
});

beforeEach(recargarBaseDatos);

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  await pool.end();
});

function obtener(quien, ruta) {
  const peticion = request(app).get(`/api${ruta}`);
  return quien ? peticion.set('Authorization', `Bearer ${token[quien]}`) : peticion;
}

const ids = (respuesta) => respuesta.body.map((fila) => fila.id).sort((a, b) => a - b);

describe('E-10 · GET /api/productos', () => {
  test('200 con el catálogo; el precio es un número', async () => {
    const respuesta = await obtener('mesero1', '/productos');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toHaveLength(12);
    expect(respuesta.body[1]).toEqual({ id: 2, nombre: 'Lomo Saltado', categoria: 'fondos', precio: 36, activo: true });
  });

  test('filtra por categoría y por activo', async () => {
    await desactivarProducto(7);

    expect(ids(await obtener('admin', '/productos?categoria=bebidas'))).toEqual([6, 7, 11]);
    expect(ids(await obtener('admin', '/productos?categoria=bebidas&activo=true'))).toEqual([6, 11]);
    expect(ids(await obtener('admin', '/productos?activo=false'))).toEqual([7]);
  });

  test('sin resultados responde 200 con []', async () => {
    const respuesta = await obtener('admin', '/productos?activo=false');
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual([]);
  });

  test('filtro inválido → 400 VALIDACION', async () => {
    const respuesta = await obtener('admin', '/productos?categoria=sopas');
    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.codigo).toBe('VALIDACION');
  });

  test('sin token → 401; cajero y cocina → 403', async () => {
    expect((await obtener(null, '/productos')).status).toBe(401);
    expect((await obtener('cajero', '/productos')).status).toBe(403);
    expect((await obtener('cocina', '/productos')).status).toBe(403);
  });
});

describe('E-11 · GET /api/pedidos', () => {
  test('cada mesero ve solo sus pedidos', async () => {
    expect(ids(await obtener('mesero1', '/pedidos'))).toEqual([1, 3, 5]);
    expect(ids(await obtener('mesero2', '/pedidos'))).toEqual([2, 4, 6]);
  });

  test('el mesero no puede ampliar el filtro con mesero_id ni ver la mesa de otro', async () => {
    expect(ids(await obtener('mesero1', '/pedidos?mesero_id=5'))).toEqual([1, 3, 5]);
    const mesaAjena = await obtener('mesero1', '/pedidos?mesa_id=3'); // mesa 3: pedido 2 de mesero2
    expect(mesaAjena.status).toBe(200);
    expect(mesaAjena.body).toEqual([]);
  });

  test('administrador y cajero ven todos los pedidos', async () => {
    expect(ids(await obtener('admin', '/pedidos'))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(ids(await obtener('cajero', '/pedidos'))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  test('calcula total (con descuento de la cuenta) y estado_preparacion (D-05, D-09)', async () => {
    const respuesta = await obtener('admin', '/pedidos');
    const porId = Object.fromEntries(respuesta.body.map((pedido) => [pedido.id, pedido]));

    expect(porId[1]).toEqual({
      id: 1,
      mesa_id: 2,
      mesa_numero: 2,
      mesero_id: 4,
      mesero_nombre: 'Carla Ruiz',
      estado: 'abierto',
      estado_preparacion: 'en_preparacion', // listo, en_preparacion y entregado → el menos avanzado
      total: 108,
      enviado_en: '2026-11-10T17:16:00.000Z',
      creado_en: '2026-11-10T17:15:00.000Z',
    });
    expect(porId[3]).toMatchObject({ estado_preparacion: 'registrado', total: 86, enviado_en: null });
    expect(porId[4]).toMatchObject({ estado_preparacion: 'listo', total: 148 });
    expect(porId[6]).toMatchObject({ estado: 'cerrado', estado_preparacion: 'entregado', total: 73.8 }); // 82.00 − 8.20
  });

  test('filtra por estado (repetible) y por mesa', async () => {
    expect(ids(await obtener('admin', '/pedidos?estado=cerrado'))).toEqual([5, 6]);
    expect(ids(await obtener('admin', '/pedidos?estado=cerrado&estado=abierto'))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(ids(await obtener('admin', '/pedidos?mesa_id=2'))).toEqual([1]);
  });

  test('sin resultados responde 200 con []', async () => {
    const respuesta = await obtener('admin', '/pedidos?estado=anulado');
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual([]);
  });

  test('filtro inválido → 400 VALIDACION', async () => {
    expect((await obtener('admin', '/pedidos?estado=pendiente')).status).toBe(400);
    expect((await obtener('admin', '/pedidos?mesa_id=abc')).status).toBe(400);
  });

  test('sin token → 401; cocina → 403', async () => {
    expect((await obtener(null, '/pedidos')).status).toBe(401);
    const cocina = await obtener('cocina', '/pedidos');
    expect(cocina.status).toBe(403);
    expect(cocina.body.error.codigo).toBe('ACCESO_DENEGADO');
  });
});

describe('E-12 · GET /api/pedidos/{id}', () => {
  test('200 con cuenta_id y detalles (productos, cantidades, observaciones, estado y mesa: RF-02)', async () => {
    const respuesta = await obtener('mesero1', '/pedidos/1');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({ id: 1, mesa_numero: 2, cuenta_id: 1, total: 108 });
    expect(respuesta.body.detalles).toHaveLength(3);
    expect(respuesta.body.detalles[0]).toEqual({
      id: 1,
      producto_id: 1,
      producto_nombre: 'Ceviche Clásico',
      cantidad: 2,
      precio_unitario: 28,
      observacion: 'Sin cebolla',
      estado: 'listo',
      enviado_en: '2026-11-10T17:16:00.000Z',
      listo_en: '2026-11-10T17:28:00.000Z',
      entregado_en: null,
    });
  });

  test('un mesero que consulta un pedido ajeno → 403 ACCESO_DENEGADO', async () => {
    const respuesta = await obtener('mesero1', '/pedidos/2');
    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.codigo).toBe('ACCESO_DENEGADO');
  });

  test('el cajero consulta cualquier pedido', async () => {
    expect((await obtener('cajero', '/pedidos/2')).status).toBe(200);
  });

  test('inexistente → 404 NO_ENCONTRADO; id inválido → 400', async () => {
    const inexistente = await obtener('admin', '/pedidos/999');
    expect(inexistente.status).toBe(404);
    expect(inexistente.body.error.codigo).toBe('NO_ENCONTRADO');
    expect((await obtener('admin', '/pedidos/abc')).status).toBe(400);
  });

  test('sin token → 401; cocina → 403', async () => {
    expect((await obtener(null, '/pedidos/1')).status).toBe(401);
    expect((await obtener('cocina', '/pedidos/1')).status).toBe(403);
  });
});
