// Pruebas de la estructura base: /api/health, 404, errores y CORS. Se ejecutan sobre proyecto_db_test.
const request = require('supertest');
const app = require('../../src/app');
const config = require('../../src/config');
const pool = require('../../src/db/pool');

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  await pool.end();
});

describe('GET /api/health', () => {
  test('responde 200 con el estado del servidor y de la base de datos', async () => {
    const respuesta = await request(app).get('/api/health');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ estado: 'ok', base_datos: 'ok' });
  });

  test('responde 500 ERROR_INTERNO sin exponer detalles cuando la base no responde', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const errorSimulado = Object.assign(new Error('fallo simulado: tabla_secreta'), { code: 'ECONNREFUSED' });
    jest.spyOn(pool, 'query').mockRejectedValueOnce(errorSimulado);

    const respuesta = await request(app).get('/api/health');

    expect(respuesta.status).toBe(500);
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'ERROR_INTERNO',
        mensaje: 'El servidor no pudo conectarse con la base de datos.',
        detalles: [],
      },
    });
    expect(JSON.stringify(respuesta.body)).not.toContain('tabla_secreta');
  });
});

describe('Manejo de errores', () => {
  test('una ruta inexistente responde 404 NO_ENCONTRADO con la estructura única', async () => {
    const respuesta = await request(app).get('/api/ruta-que-no-existe');

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: expect.any(String), detalles: [] },
    });
  });

  test('un JSON mal formado responde 400 VALIDACION', async () => {
    const respuesta = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{ "mal": ');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.codigo).toBe('VALIDACION');
  });
});

describe('CORS', () => {
  test('acepta el origen de CORS_ORIGIN', async () => {
    const respuesta = await request(app).get('/api/health').set('Origin', config.origenCors);

    expect(respuesta.headers['access-control-allow-origin']).toBe(config.origenCors);
  });

  test('no envía Access-Control-Allow-Origin a otro origen', async () => {
    const respuesta = await request(app).get('/api/health').set('Origin', 'http://otro-origen.example');

    expect(respuesta.headers['access-control-allow-origin']).toBeUndefined();
  });
});
