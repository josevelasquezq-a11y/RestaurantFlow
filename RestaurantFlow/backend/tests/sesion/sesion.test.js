// Sesión: token (401 SESION_EXPIRADA), E-02 logout e inactividad de 30 minutos (RNF §2.1,
// reglas de seguridad 5 y 6). El tiempo se adelanta con un reloj falso de Date.now: no se espera.
const crypto = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../../src/app');
const config = require('../../src/config');
const pool = require('../../src/db/pool');
const { autenticar } = require('../../src/middlewares/autenticacion');
const { manejadorErrores } = require('../../src/errores/manejadorErrores');
const { almacenSesiones } = require('../../src/modulos/sesion/almacenSesiones');
const { reiniciarEstado, ultimoIdAuditoria, auditoriaDesde, obtenerToken } = require('../apoyo/baseDatosPrueba');

const MINUTO = 60 * 1000;

// App mínima, solo para estas pruebas: una ruta protegida que no cierra la sesión.
const appPrueba = express();
appPrueba.get('/protegida', autenticar, (req, res) => res.json({ usuario_id: req.usuario.id }));
appPrueba.use(manejadorErrores);

function pedirProtegida(token) {
  const peticion = request(appPrueba).get('/protegida');
  return token ? peticion.set('Authorization', `Bearer ${token}`) : peticion;
}

function esperarSesionExpirada(respuesta) {
  expect(respuesta.status).toBe(401);
  expect(respuesta.body.error.codigo).toBe('SESION_EXPIRADA');
}

beforeEach(reiniciarEstado);

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  await pool.end();
});

describe('Token ausente, inválido o vencido → 401 SESION_EXPIRADA', () => {
  test('sin encabezado Authorization', async () => {
    esperarSesionExpirada(await request(app).post('/api/auth/logout'));
  });

  test('encabezado sin el esquema Bearer', async () => {
    const token = await obtenerToken('admin');
    esperarSesionExpirada(await request(app).post('/api/auth/logout').set('Authorization', token));
  });

  test('token alterado', async () => {
    const token = await obtenerToken('admin');
    const ultimo = token.at(-1) === 'A' ? 'B' : 'A';
    esperarSesionExpirada(await pedirProtegida(token.slice(0, -1) + ultimo));
  });

  test('token firmado con otra clave', async () => {
    const falso = jwt.sign({ sub: '1', rol_id: 1, rol: 'administrador' }, 'otra-clave-que-no-es-la-del-servidor', {
      algorithm: 'HS256',
      expiresIn: '1h',
      jwtid: crypto.randomUUID(),
    });
    esperarSesionExpirada(await pedirProtegida(falso));
  });

  test('token con el tope absoluto (JWT_EXPIRES_IN) vencido', async () => {
    const jti = crypto.randomUUID();
    almacenSesiones.registrar(jti, { usuarioId: 1, rolId: 1, rol: 'administrador' });
    const vencido = jwt.sign({ sub: '1', rol_id: 1, rol: 'administrador' }, config.jwtSecreto, {
      algorithm: 'HS256',
      expiresIn: -10,
      jwtid: jti,
    });
    esperarSesionExpirada(await pedirProtegida(vencido));
  });

  test('token válido cuya sesión no existe en el servidor (por ejemplo, tras reiniciar el backend)', async () => {
    const token = await obtenerToken('admin');
    almacenSesiones.vaciar();
    esperarSesionExpirada(await pedirProtegida(token));
  });
});

describe('E-02 · POST /api/auth/logout', () => {
  test('responde 200, invalida el token y registra cerrar_sesion', async () => {
    const token = await obtenerToken('mesero1');
    expect((await pedirProtegida(token)).status).toBe(200);

    const desde = await ultimoIdAuditoria();
    const respuesta = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ mensaje: 'Sesión cerrada' });

    // El mismo token ya no sirve.
    esperarSesionExpirada(await pedirProtegida(token));
    esperarSesionExpirada(await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`));

    const filas = await auditoriaDesde(desde);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({
      usuario_id: 4,
      rol_id: 3,
      operacion: 'cerrar_sesion',
      entidad: 'usuario',
      registro_id: 4,
      resultado: 'exito',
    });
    expect(JSON.stringify(filas)).not.toContain(token);
  });
});

describe('Inactividad de 30 minutos (sesión deslizante)', () => {
  test('con 31 minutos sin actividad, el token responde 401 SESION_EXPIRADA', async () => {
    const token = await obtenerToken('admin');
    const inicio = Date.now();

    jest.spyOn(Date, 'now').mockReturnValue(inicio + 31 * MINUTO);

    esperarSesionExpirada(await pedirProtegida(token));
  });

  test('cada petición válida renueva el plazo de 30 minutos', async () => {
    const token = await obtenerToken('admin');
    const inicio = Date.now();
    const reloj = jest.spyOn(Date, 'now');

    reloj.mockReturnValue(inicio + 29 * MINUTO);
    expect((await pedirProtegida(token)).status).toBe(200);

    // 58 minutos desde el login, pero solo 29 desde la última actividad.
    reloj.mockReturnValue(inicio + 58 * MINUTO);
    expect((await pedirProtegida(token)).status).toBe(200);

    // 31 minutos desde la última actividad.
    reloj.mockReturnValue(inicio + 89 * MINUTO);
    esperarSesionExpirada(await pedirProtegida(token));
  });
});
