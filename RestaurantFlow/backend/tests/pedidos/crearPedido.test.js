// E-13 · POST /api/pedidos (RF-01, RF-05, D-03, D-11): una sola transacción.
// En el seed, las mesas 1, 5, 7 y 9 están libres; la 2 tiene el pedido abierto 1; la 4 está reservada.
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const auditoria = require('../../src/auditoria/registrarAuditoria');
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
    cocina: await obtenerToken('cocina1'),
  };
});

beforeEach(recargarBaseDatos);

// Restaura siempre los espías (en especial el de la prueba de atomicidad).
afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  await pool.end();
});

const COMANDA = {
  mesa_id: 1,
  detalles: [
    { producto_id: 2, cantidad: 2, observacion: 'Término medio' },
    { producto_id: 6, cantidad: 2, observacion: null },
  ],
};

function crear(quien, cuerpo) {
  const peticion = request(app).post('/api/pedidos').send(cuerpo);
  return quien ? peticion.set('Authorization', `Bearer ${token[quien]}`) : peticion;
}

async function contarFilas() {
  const [fila] = await consultar(
    `SELECT (SELECT COUNT(*) FROM pedido)::int AS pedidos,
            (SELECT COUNT(*) FROM detalle_pedido)::int AS detalles,
            (SELECT COUNT(*) FROM cuenta)::int AS cuentas`,
  );
  return fila;
}

async function estadoMesa(mesaId) {
  const [fila] = await consultar('SELECT estado FROM mesa WHERE id = $1', [mesaId]);
  return fila.estado;
}

function esperarError(respuesta, estado, codigo) {
  expect(respuesta.status).toBe(estado);
  expect(respuesta.body.error.codigo).toBe(codigo);
}

describe('E-13 · creación correcta', () => {
  test('201 con el formato de E-12: mesero del token, líneas registrado, cuenta al 18 % y mesa ocupada', async () => {
    const respuesta = await crear('mesero1', COMANDA);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({
      mesa_id: 1,
      mesero_id: 4,
      mesero_nombre: 'Carla Ruiz',
      estado: 'abierto',
      estado_preparacion: 'registrado',
      total: 88, // 2 × 36.00 + 2 × 8.00
      enviado_en: null,
      cuenta_id: expect.any(Number),
    });
    expect(respuesta.body.creado_en).toMatch(/Z$/);
    expect(respuesta.body.detalles).toEqual([
      expect.objectContaining({ producto_id: 2, cantidad: 2, precio_unitario: 36, observacion: 'Término medio', estado: 'registrado' }),
      expect.objectContaining({ producto_id: 6, cantidad: 2, precio_unitario: 8, observacion: null, estado: 'registrado' }),
    ]);

    const [cuenta] = await consultar('SELECT pedido_id, tasa_impuesto, estado FROM cuenta WHERE id = $1', [respuesta.body.cuenta_id]);
    expect(cuenta).toEqual({ pedido_id: respuesta.body.id, tasa_impuesto: '18.00', estado: 'abierta' });
    expect(await estadoMesa(1)).toBe('ocupada');

    // RF-01: el pedido queda registrado y se puede consultar.
    const consulta = await request(app).get(`/api/pedidos/${respuesta.body.id}`).set('Authorization', `Bearer ${token.mesero1}`);
    expect(consulta.status).toBe(200);
    expect(consulta.body).toEqual(respuesta.body);
  });

  test('copia el precio vigente: un cambio posterior de precio no altera el pedido', async () => {
    await consultar('UPDATE producto SET precio = 40.00 WHERE id = 2');
    const respuesta = await crear('mesero1', COMANDA);
    await consultar('UPDATE producto SET precio = 50.00 WHERE id = 2');

    const consulta = await request(app).get(`/api/pedidos/${respuesta.body.id}`).set('Authorization', `Bearer ${token.mesero1}`);
    expect(consulta.body.detalles[0].precio_unitario).toBe(40);
    expect(consulta.body.total).toBe(96);
  });

  test('ignora mesero_id y precio_unitario enviados por el cliente (§1.8)', async () => {
    const respuesta = await crear('mesero1', {
      mesa_id: 1,
      mesero_id: 5,
      detalles: [{ producto_id: 2, cantidad: 1, precio_unitario: 1.0 }],
    });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.mesero_id).toBe(4);
    expect(respuesta.body.detalles[0].precio_unitario).toBe(36);
  });

  test('una mesa ocupada sin pedido (sentada con E-08) acepta la comanda y sigue ocupada', async () => {
    await consultar("UPDATE mesa SET estado = 'ocupada' WHERE id = 9");

    const respuesta = await crear('mesero2', { ...COMANDA, mesa_id: 9 });

    expect(respuesta.status).toBe(201);
    expect(await estadoMesa(9)).toBe('ocupada');
  });

  test('registra crear_pedido en auditoría', async () => {
    const desde = await ultimoIdAuditoria();
    const respuesta = await crear('mesero1', COMANDA);

    const filas = await auditoriaDesde(desde);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({
      usuario_id: 4, rol_id: 3, operacion: 'crear_pedido', entidad: 'pedido', registro_id: respuesta.body.id, resultado: 'exito',
    });
  });
});

describe('E-13 · errores', () => {
  test('400 VALIDACION: sin productos, cantidad fuera de 1 a 99, observación larga, sin mesa', async () => {
    const casos = [
      [{ mesa_id: 1, detalles: [] }, 'detalles'],
      [{ mesa_id: 1, detalles: [{ producto_id: 2, cantidad: 0 }] }, 'detalles.0.cantidad'],
      [{ mesa_id: 1, detalles: [{ producto_id: 2, cantidad: 100 }] }, 'detalles.0.cantidad'],
      [{ mesa_id: 1, detalles: [{ producto_id: 2, cantidad: 1, observacion: 'x'.repeat(201) }] }, 'detalles.0.observacion'],
      [{ detalles: COMANDA.detalles }, 'mesa_id'],
    ];
    for (const [cuerpo, campo] of casos) {
      const respuesta = await crear('mesero1', cuerpo);
      esperarError(respuesta, 400, 'VALIDACION');
      expect(respuesta.body.error.detalles.map((detalle) => detalle.campo)).toContain(campo);
    }
  });

  test('404 NO_ENCONTRADO: mesa o producto inexistente', async () => {
    esperarError(await crear('mesero1', { ...COMANDA, mesa_id: 999 }), 404, 'NO_ENCONTRADO');
    esperarError(await crear('mesero1', { mesa_id: 1, detalles: [{ producto_id: 999, cantidad: 1 }] }), 404, 'NO_ENCONTRADO');
  });

  test('409 MESA_CON_PEDIDO: la mesa ya tiene un pedido abierto (RF-05)', async () => {
    esperarError(await crear('mesero1', { ...COMANDA, mesa_id: 2 }), 409, 'MESA_CON_PEDIDO');
  });

  test('409 MESA_RESERVADA: la mesa está reservada', async () => {
    esperarError(await crear('mesero1', { ...COMANDA, mesa_id: 4 }), 409, 'MESA_RESERVADA');
  });

  test('409 PRODUCTO_INACTIVO: un producto no está disponible', async () => {
    await desactivarProducto(6);
    esperarError(await crear('mesero1', COMANDA), 409, 'PRODUCTO_INACTIVO');
    expect(await estadoMesa(1)).toBe('libre');
  });

  test('sin token → 401; cajero y cocina → 403', async () => {
    esperarError(await crear(null, COMANDA), 401, 'SESION_EXPIRADA');
    esperarError(await crear('cajero', COMANDA), 403, 'ACCESO_DENEGADO');
    esperarError(await crear('cocina', COMANDA), 403, 'ACCESO_DENEGADO');
  });
});

describe('E-13 · concurrencia y atomicidad', () => {
  test('dos comandas simultáneas para la misma mesa: una 201 y otra 409, con un solo pedido', async () => {
    // El pool debe permitir al menos dos conexiones a la vez para que la carrera sea real.
    expect(pool.options.max).toBeGreaterThanOrEqual(2);

    const respuestas = await Promise.all([
      crear('mesero1', COMANDA),
      crear('mesero2', COMANDA),
    ]);

    const estados = respuestas.map((respuesta) => respuesta.status).sort();
    expect(estados).toEqual([201, 409]);
    const rechazada = respuestas.find((respuesta) => respuesta.status === 409);
    expect(rechazada.body.error.codigo).toBe('MESA_CON_PEDIDO');

    const abiertos = await consultar("SELECT id FROM pedido WHERE mesa_id = 1 AND estado = 'abierto'");
    expect(abiertos).toHaveLength(1);
  });

  test('si algo falla a mitad de la transacción, no queda nada a medias', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    // La auditoría falla después de insertar pedido, líneas y cuenta, y de ocupar la mesa.
    jest.spyOn(auditoria, 'registrarAuditoria').mockRejectedValueOnce(new Error('fallo simulado'));
    const antes = await contarFilas();

    const respuesta = await crear('mesero1', COMANDA);

    esperarError(respuesta, 500, 'ERROR_INTERNO');
    expect(await contarFilas()).toEqual(antes);
    expect(await estadoMesa(1)).toBe('libre');
  });
});
