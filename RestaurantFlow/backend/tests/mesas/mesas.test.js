// E-07 · GET /api/mesas (RF-04). Primer corte del módulo mesas: solo lectura.
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const { recargarBaseDatos, consultar, obtenerToken } = require('../apoyo/baseDatosPrueba');

let token;

beforeAll(async () => {
  token = {
    admin: await obtenerToken('admin'),
    cajero: await obtenerToken('cajero1'),
    mesero: await obtenerToken('mesero1'),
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

function listarMesas(quien, consulta = '') {
  const peticion = request(app).get(`/api/mesas${consulta}`);
  return quien ? peticion.set('Authorization', `Bearer ${token[quien]}`) : peticion;
}

describe('E-07 · GET /api/mesas', () => {
  test('200 con las mesas del seed y los campos del contrato', async () => {
    const respuesta = await listarMesas('admin');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toHaveLength(10);
    expect(respuesta.body[1]).toEqual({
      id: 2, numero: 2, capacidad: 4, estado: 'ocupada', pedido_abierto_id: 1, reserva_proxima: null,
    });
    // Las reservas del seed son del 10/11/2026: ya pasaron, así que no hay reserva próxima.
    expect(respuesta.body[3]).toMatchObject({ id: 4, estado: 'reservada', pedido_abierto_id: null, reserva_proxima: null });
  });

  test('el mesero también puede consultar', async () => {
    expect((await listarMesas('mesero')).status).toBe(200);
  });

  test('reserva_proxima muestra la reserva confirmada más cercana que aún no venció', async () => {
    const [reserva] = await consultar(
      `INSERT INTO reserva (nombre_cliente, telefono_cliente, numero_personas, fecha, hora, mesa_id, estado, registrado_por_id)
       VALUES ('Cliente de prueba', '999-000-111', 2, CURRENT_DATE + 1, '20:00', 9, 'confirmada', 4)
       RETURNING id`,
    );

    const respuesta = await listarMesas('admin');

    expect(respuesta.body[8].reserva_proxima).toEqual({ id: reserva.id, hora: '20:00', nombre_cliente: 'Cliente de prueba' });
  });

  test('filtra por estado, también repitiendo el parámetro', async () => {
    const libres = await listarMesas('admin', '?estado=libre');
    expect(libres.body.map((mesa) => mesa.id)).toEqual([1, 5, 7, 9]);

    const varias = await listarMesas('admin', '?estado=libre&estado=reservada');
    expect(varias.body.map((mesa) => mesa.id)).toEqual([1, 4, 5, 7, 8, 9]);
  });

  test('sin resultados responde 200 con []', async () => {
    await consultar("UPDATE mesa SET estado = 'libre' WHERE estado = 'reservada'");

    const respuesta = await listarMesas('admin', '?estado=reservada');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual([]);
  });

  test('estado inválido → 400 VALIDACION', async () => {
    const respuesta = await listarMesas('admin', '?estado=rota');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.codigo).toBe('VALIDACION');
    expect(respuesta.body.error.detalles[0].campo).toBe('estado');
  });

  test('sin token → 401 SESION_EXPIRADA', async () => {
    const respuesta = await listarMesas(null);
    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.codigo).toBe('SESION_EXPIRADA');
  });

  test('cajero y cocina → 403 ACCESO_DENEGADO', async () => {
    for (const quien of ['cajero', 'cocina']) {
      const respuesta = await listarMesas(quien);
      expect(respuesta.status).toBe(403);
      expect(respuesta.body.error.codigo).toBe('ACCESO_DENEGADO');
    }
  });
});
