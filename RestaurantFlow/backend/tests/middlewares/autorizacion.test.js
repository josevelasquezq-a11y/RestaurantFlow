// Autorización por roles (RNF-11, regla de seguridad 8). Ningún endpoint de la Iteración 1
// restringe roles, así que se prueba permitirRoles en una app mínima creada solo para la prueba,
// con inicios de sesión y tokens reales.
const express = require('express');
const request = require('supertest');
const pool = require('../../src/db/pool');
const { autenticar } = require('../../src/middlewares/autenticacion');
const { permitirRoles } = require('../../src/middlewares/autorizacion');
const { manejadorErrores } = require('../../src/errores/manejadorErrores');
const { reiniciarEstado, obtenerToken } = require('../apoyo/baseDatosPrueba');

const appPrueba = express();
appPrueba.get('/solo-administrador', autenticar, permitirRoles('administrador'), (req, res) => {
  res.json({ ok: true });
});
appPrueba.use(manejadorErrores);

beforeEach(reiniciarEstado);

afterAll(async () => {
  await pool.end();
});

describe('permitirRoles', () => {
  test('un rol no autorizado recibe 403 ACCESO_DENEGADO', async () => {
    const token = await obtenerToken('mesero1');

    const respuesta = await request(appPrueba).get('/solo-administrador').set('Authorization', `Bearer ${token}`);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body).toEqual({
      error: { codigo: 'ACCESO_DENEGADO', mensaje: expect.any(String), detalles: [] },
    });
  });

  test('el rol autorizado pasa', async () => {
    const token = await obtenerToken('admin');

    const respuesta = await request(appPrueba).get('/solo-administrador').set('Authorization', `Bearer ${token}`);

    expect(respuesta.status).toBe(200);
  });

  test('sin token responde 401 antes de revisar el rol', async () => {
    const respuesta = await request(appPrueba).get('/solo-administrador');

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.codigo).toBe('SESION_EXPIRADA');
  });
});
