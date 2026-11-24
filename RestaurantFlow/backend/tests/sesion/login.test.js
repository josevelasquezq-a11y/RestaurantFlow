// E-01 · POST /api/auth/login (API_CONTRATO.md E-01, RNF §2.1, reglas de seguridad 2 a 4 y 14).
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const {
  CONTRASENA_PRUEBA,
  reiniciarEstado,
  vencerBloqueo,
  leerUsuario,
  ultimoIdAuditoria,
  auditoriaDesde,
  iniciarSesion,
} = require('../apoyo/baseDatosPrueba');

beforeEach(reiniciarEstado);

afterAll(async () => {
  await pool.end();
});

describe('Login exitoso', () => {
  test('responde 200 con token, expira_en y usuario, sin hashes ni intentos', async () => {
    const antes = Date.now();
    const respuesta = await iniciarSesion('admin');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      token: expect.any(String),
      expira_en: expect.stringMatching(/Z$/),
      usuario: {
        id: 1,
        nombre_completo: 'Ana Torres',
        username: 'admin',
        rol: { id: 1, nombre: 'administrador' },
      },
    });

    // expira_en es informativo: hora del login + 30 minutos, en UTC.
    const minutos = (Date.parse(respuesta.body.expira_en) - antes) / 60000;
    expect(minutos).toBeGreaterThanOrEqual(29.9);
    expect(minutos).toBeLessThanOrEqual(30.1);

    const texto = JSON.stringify(respuesta.body);
    expect(texto).not.toMatch(/password_hash|pin_hash|intentos_fallidos/);
  });

  test('reinicia los intentos fallidos y registra auditoría de éxito', async () => {
    await iniciarSesion('cajero1', 'clave-incorrecta');
    expect((await leerUsuario('cajero1')).intentos_fallidos).toBe(1);

    const desde = await ultimoIdAuditoria();
    const respuesta = await iniciarSesion('cajero1');

    expect(respuesta.status).toBe(200);
    expect((await leerUsuario('cajero1')).intentos_fallidos).toBe(0);

    const filas = await auditoriaDesde(desde);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({
      usuario_id: 2,
      rol_id: 2,
      operacion: 'iniciar_sesion',
      entidad: 'usuario',
      registro_id: 2,
      resultado: 'exito',
    });
    expect(filas[0].fecha_hora).toBeInstanceOf(Date);
    expect(JSON.stringify(filas)).not.toContain(CONTRASENA_PRUEBA);
    expect(JSON.stringify(filas)).not.toContain(respuesta.body.token);
  });
});

describe('Credenciales inválidas', () => {
  test('usuario inexistente, inactivo y contraseña incorrecta responden igual', async () => {
    const inexistente = await iniciarSesion('no_existe');
    const inactivo = await iniciarSesion('cajero2'); // contraseña correcta, usuario inactivo
    const incorrecta = await iniciarSesion('mesero1', 'clave-incorrecta');

    for (const respuesta of [inexistente, inactivo, incorrecta]) {
      expect(respuesta.status).toBe(401);
      expect(respuesta.body.error.codigo).toBe('CREDENCIALES_INVALIDAS');
      expect(respuesta.body.error.detalles).toEqual([]);
    }
    expect(inactivo.body.error.mensaje).toBe(inexistente.body.error.mensaje);
    expect(incorrecta.body.error.mensaje).toBe(inexistente.body.error.mensaje);
  });

  test('registra auditoría de fallo, con usuario_id nulo si el usuario no existe', async () => {
    const desde = await ultimoIdAuditoria();

    await iniciarSesion('mesero1', 'clave-incorrecta');
    await iniciarSesion('no_existe', 'otra-clave');

    const filas = await auditoriaDesde(desde);
    expect(filas).toHaveLength(2);
    expect(filas[0]).toMatchObject({
      usuario_id: 4,
      rol_id: 3,
      operacion: 'iniciar_sesion',
      registro_id: 4,
      resultado: 'fallo',
      detalle: 'Credenciales incorrectas',
    });
    expect(filas[1]).toMatchObject({
      usuario_id: null,
      rol_id: null,
      operacion: 'iniciar_sesion',
      registro_id: null,
      resultado: 'fallo',
      detalle: 'Usuario inexistente',
    });

    // Nunca se guarda la contraseña ni el usuario escrito en un intento fallido.
    const texto = JSON.stringify(filas);
    expect(texto).not.toContain('clave-incorrecta');
    expect(texto).not.toContain('otra-clave');
    expect(texto).not.toContain('no_existe');
  });

  test('faltan campos: 400 VALIDACION con detalles', async () => {
    const respuesta = await request(app).post('/api/auth/login').send({ username: 'admin' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.codigo).toBe('VALIDACION');
    expect(respuesta.body.error.detalles).toEqual([
      { campo: 'password', mensaje: expect.any(String) },
    ]);
  });
});

describe('Bloqueo por intentos fallidos', () => {
  test('tras 5 intentos fallidos, el sexto responde 401 CUENTA_BLOQUEADA aunque la contraseña sea correcta', async () => {
    for (let intento = 1; intento <= 5; intento += 1) {
      const respuesta = await iniciarSesion('mesero2', 'clave-incorrecta');
      expect(respuesta.body.error.codigo).toBe('CREDENCIALES_INVALIDAS');
    }

    const usuario = await leerUsuario('mesero2');
    expect(usuario.intentos_fallidos).toBe(5);
    const minutosBloqueo = (usuario.bloqueado_hasta.getTime() - Date.now()) / 60000;
    expect(minutosBloqueo).toBeGreaterThan(14);
    expect(minutosBloqueo).toBeLessThanOrEqual(15);

    const desde = await ultimoIdAuditoria();
    const sexto = await iniciarSesion('mesero2');

    expect(sexto.status).toBe(401);
    expect(sexto.body.error.codigo).toBe('CUENTA_BLOQUEADA');
    expect(sexto.body.error.detalles).toEqual([
      { campo: 'bloqueado_hasta', mensaje: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/) },
    ]);

    // Mientras está bloqueada no suma intentos, y queda auditado como fallo.
    expect((await leerUsuario('mesero2')).intentos_fallidos).toBe(5);
    const filas = await auditoriaDesde(desde);
    expect(filas).toEqual([expect.objectContaining({ usuario_id: 5, resultado: 'fallo', detalle: 'Cuenta bloqueada' })]);
  });

  test('cuando el bloqueo vence, se puede iniciar sesión de nuevo', async () => {
    for (let intento = 1; intento <= 5; intento += 1) {
      await iniciarSesion('cocina1', 'clave-incorrecta');
    }
    await vencerBloqueo('cocina1');

    const respuesta = await iniciarSesion('cocina1');

    expect(respuesta.status).toBe(200);
    const usuario = await leerUsuario('cocina1');
    expect(usuario.intentos_fallidos).toBe(0);
    expect(usuario.bloqueado_hasta).toBeNull();
  });
});
