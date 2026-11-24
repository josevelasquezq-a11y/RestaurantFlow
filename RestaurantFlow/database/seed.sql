-- =====================================================================
-- RestaurantFlow – Sistema de Gestión de Restaurantes
-- seed.sql · Datos de prueba para PostgreSQL 17
--
-- IMPORTANTE: ejecutar inmediatamente después de schema.sql, sobre las
-- tablas recién creadas. Los identificadores (GENERATED ALWAYS AS IDENTITY)
-- empiezan en 1, por eso las claves foráneas usan valores fijos que se
-- indican en los comentarios.
--
-- Escenario: jornada del 10/11/2026, alrededor de las 12:45.
-- Todos los nombres de personas, clientes y proveedores son ficticios.
-- Las contraseñas y los PIN son hashes bcrypt (RNF-10), generados con bcryptjs:
-- este archivo no contiene ninguna contraseña en texto plano.
-- Las credenciales de prueba están en docs/USUARIOS_PRUEBA.md.
-- =====================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Roles (ids 1–4)
-- ---------------------------------------------------------------------
INSERT INTO rol (nombre, descripcion) VALUES
  ('administrador',  'Supervisión total, autorizaciones con PIN, ajustes de stock, conciliación de caja y gestión de usuarios.'),  -- 1
  ('cajero',         'Gestión de cuentas, pagos, aperturas y cierres de caja.'),                                                     -- 2
  ('mesero',         'Registro y seguimiento de pedidos, mesas, entregas y reservas.'),                                             -- 3
  ('cocina_almacen', 'Preparación de pedidos y registro de ingreso de mercancía.');                                                 -- 4

-- ---------------------------------------------------------------------
-- 2. Usuarios (ids 1–6). PIN solo para administrador y cajeros (D-08).
-- ---------------------------------------------------------------------
INSERT INTO usuario (rol_id, nombre_completo, username, password_hash, pin_hash, activo, creado_en) VALUES
  (1, 'Ana Torres',   'admin',   '$2b$10$ELMAQj0wCplq72w9ulq.u.n9MNwtyBBjMP81WyXrxXracCSnuk7x2',
                                 '$2b$10$xdF7woAVnEsZGbvYNwHTpehCJ/U4oR5Pfutcjvwvd3Vvcb1UMsHPK', TRUE,  '2026-11-01 08:00-05'),  -- 1
  (2, 'Luis Mendoza', 'cajero1', '$2b$10$crRWhi7FEEuRlAEWslT/0OTPSL8NfdEpWBG5HEnxfTpUnMMoTMDEW',
                                 '$2b$10$ErbS6I34c3b9g2IVmKEviO0oeGKodtgB5Of7I79ymjdCLaZJedscC', TRUE,  '2026-11-01 08:05-05'),  -- 2
  (2, 'María López',  'cajero2', '$2b$10$uIO0GtTzLNDY.EochwRGiOAkMjhLfsEj2HBw3JRKw8gwUYkjpJ31O',
                                 '$2b$10$yOLQqskKI5rDOhumdZKY8up3szMoJQ2JeNJttuG.00ydBMhiZiqby', FALSE, '2026-11-01 08:10-05'),  -- 3 (inactiva)
  (3, 'Carla Ruiz',   'mesero1', '$2b$10$vi2Qx05FDaREnarRIaoRneVnB7VEONDB3WjqToYDclhiX77JM8BHq',
                                 NULL, TRUE, '2026-11-01 08:15-05'),                                                            -- 4
  (3, 'Diego Vargas', 'mesero2', '$2b$10$1P3.bS8puEgYxstGpiVytuEXLr.zKde7gU5FRkgvIadPpqOFCrcI6',
                                 NULL, TRUE, '2026-11-01 08:20-05'),                                                            -- 5
  (4, 'Pedro Salas',  'cocina1', '$2b$10$LdYoC8SINjOdTq6FT0zG7elFPc/BR7bb.ydBI7h65tPpsoorMpazu',
                                 NULL, TRUE, '2026-11-01 08:25-05');                                                            -- 6

-- ---------------------------------------------------------------------
-- 3. Mesas (ids 1–10; el id coincide con el número)
-- ---------------------------------------------------------------------
INSERT INTO mesa (numero, capacidad, estado) VALUES
  ( 1, 2, 'libre'),
  ( 2, 4, 'ocupada'),     -- pedido 1
  ( 3, 4, 'ocupada'),     -- pedido 2
  ( 4, 6, 'reservada'),   -- reserva 1 (14:00)
  ( 5, 2, 'libre'),       -- pedido 5 ya pagado y cerrado
  ( 6, 4, 'ocupada'),     -- pedido 3
  ( 7, 8, 'libre'),       -- pedido 6 ya pagado y cerrado
  ( 8, 4, 'reservada'),   -- reserva 2 (13:30)
  ( 9, 2, 'libre'),
  (10, 4, 'ocupada');     -- pedido 4

-- ---------------------------------------------------------------------
-- 4. Productos (ids 1–12). Precios con IGV incluido (D-11).
-- ---------------------------------------------------------------------
INSERT INTO producto (nombre, categoria, precio) VALUES
  ('Ceviche Clásico',     'entradas', 28.00),  --  1
  ('Lomo Saltado',        'fondos',   36.00),  --  2
  ('Ají de Gallina',      'fondos',   32.00),  --  3
  ('Arroz con Mariscos',  'fondos',   38.00),  --  4
  ('Causa Limeña',        'entradas', 22.00),  --  5
  ('Chicha Morada',       'bebidas',   8.00),  --  6
  ('Inca Kola',           'bebidas',   6.00),  --  7
  ('Suspiro Limeño',      'postres',  16.00),  --  8
  ('Papa a la Huancaína', 'entradas', 18.00),  --  9
  ('Anticuchos',          'entradas', 24.00),  -- 10
  ('Pisco Sour',          'bebidas',  22.00),  -- 11
  ('Tiramisú',            'postres',  18.00);  -- 12

-- ---------------------------------------------------------------------
-- 5. Insumos (ids 1–12). stock_actual se calcula al final (sección 15).
-- ---------------------------------------------------------------------
INSERT INTO insumo (nombre, unidad_medida, stock_minimo) VALUES
  ('Pescado fresco',             'kg',      5),   --  1
  ('Carne de res',               'kg',      4),   --  2
  ('Pollo',                      'kg',      6),   --  3
  ('Arroz',                      'kg',     10),   --  4
  ('Papa',                       'kg',      8),   --  5
  ('Limón',                      'kg',      4),   --  6
  ('Cebolla roja',               'kg',      3),   --  7
  ('Ají amarillo',               'kg',      2),   --  8
  ('Camarones',                  'kg',      3),   --  9
  ('Chicha morada (base)',       'l',       8),   -- 10
  ('Gaseosa Inca Kola 500 ml',   'unidad', 24),   -- 11
  ('Pisco quebranta',            'l',       1);   -- 12

-- ---------------------------------------------------------------------
-- 6. Recetas / escandallos (cantidad por UNA unidad de producto)
--    Los postres no tienen receta: no descuentan inventario.
-- ---------------------------------------------------------------------
INSERT INTO receta (producto_id, insumo_id, cantidad) VALUES
  (1, 1, 0.200), (1, 6, 0.080), (1, 7, 0.050), (1, 8, 0.010),   -- Ceviche Clásico
  (2, 2, 0.200), (2, 5, 0.200), (2, 7, 0.050), (2, 4, 0.150),   -- Lomo Saltado
  (3, 3, 0.150), (3, 8, 0.030), (3, 4, 0.150), (3, 5, 0.100),   -- Ají de Gallina
  (4, 9, 0.120), (4, 4, 0.200), (4, 8, 0.020),                  -- Arroz con Mariscos
  (5, 5, 0.200), (5, 8, 0.020), (5, 6, 0.020), (5, 3, 0.050),   -- Causa Limeña
  (6, 10, 0.300),                                               -- Chicha Morada
  (7, 11, 1.000),                                               -- Inca Kola
  (9, 5, 0.250), (9, 8, 0.030),                                 -- Papa a la Huancaína
  (10, 2, 0.180), (10, 5, 0.100), (10, 8, 0.020),               -- Anticuchos
  (11, 12, 0.060), (11, 6, 0.030);                              -- Pisco Sour

-- ---------------------------------------------------------------------
-- 7. Proveedores (ids 1–5)
-- ---------------------------------------------------------------------
INSERT INTO proveedor (nombre, creado_en) VALUES
  ('Carga de inventario inicial', '2026-11-01 09:00-05'),  -- 1 (D-06)
  ('Abarrotes Lima Norte SAC',    '2026-11-08 14:00-05'),  -- 2
  ('Pescados del Pacífico SAC',   '2026-11-09 09:00-05'),  -- 3
  ('Distribuidora Andina SAC',    '2026-11-09 10:00-05'),  -- 4
  ('Bebidas del Sur SAC',         '2026-11-10 08:30-05');  -- 5

-- ---------------------------------------------------------------------
-- 8. Recepciones (ids 1–5), registradas por cocina1 (usuario 6)
-- ---------------------------------------------------------------------
INSERT INTO recepcion (proveedor_id, tipo_documento, numero_documento, fecha_recepcion, usuario_id, creado_en) VALUES
  (1, 'remision', 'INI-0001',  '2026-11-01', 6, '2026-11-01 09:00-05'),  -- 1 inventario inicial
  (2, 'factura',  'F003-0991', '2026-11-08', 6, '2026-11-08 14:15-05'),  -- 2
  (3, 'factura',  'F001-4582', '2026-11-09', 6, '2026-11-09 09:30-05'),  -- 3
  (4, 'factura',  'F002-1207', '2026-11-09', 6, '2026-11-09 10:15-05'),  -- 4
  (5, 'factura',  'F004-0310', '2026-11-10', 6, '2026-11-10 08:45-05');  -- 5

-- ---------------------------------------------------------------------
-- 9. Detalle de recepciones = capas PEPS.
--    cantidad_disponible inicia igual a cantidad y se recalcula en la sección 15.
-- ---------------------------------------------------------------------
INSERT INTO detalle_recepcion (recepcion_id, insumo_id, cantidad, costo_unitario, cantidad_disponible) VALUES
  -- Recepción 1: inventario inicial (capas más antiguas)
  (1,  1,  8.000, 27.0000,  8.000),
  (1,  2, 10.000, 32.0000, 10.000),
  (1,  3, 15.000, 11.5000, 15.000),
  (1,  4, 20.000,  3.1000, 20.000),
  (1,  5, 20.000,  2.0000, 20.000),
  (1,  6,  4.000,  4.5000,  4.000),
  (1,  7,  8.000,  2.6000,  8.000),
  (1,  8,  1.000,  9.0000,  1.000),
  (1,  9,  2.000, 40.0000,  2.000),
  (1, 10, 15.000,  6.0000, 15.000),
  (1, 11, 48.000,  1.8000, 48.000),
  (1, 12,  3.000, 38.0000,  3.000),
  -- Recepción 2: Abarrotes Lima Norte
  (2,  5, 30.000,  2.1000, 30.000),
  (2,  7, 15.000,  2.8000, 15.000),
  -- Recepción 3: Pescados del Pacífico
  (3,  4, 25.000,  3.2000, 25.000),
  (3,  9,  5.000, 42.0000,  5.000),
  (3,  1, 10.000, 28.5000, 10.000),
  -- Recepción 4: Distribuidora Andina
  (4,  2,  6.000, 33.0000,  6.000),
  (4,  3, 10.000, 11.8000, 10.000),
  (4,  8,  1.000,  9.5000,  1.000),
  (4, 12,  2.000, 39.0000,  2.000),
  -- Recepción 5: Bebidas del Sur
  (5, 11, 24.000,  1.8500, 24.000),
  (5, 10, 10.000,  6.2000, 10.000);

-- ---------------------------------------------------------------------
-- 10. Turnos de caja (ids 1–5) y arqueos (cierre ciego)
--     Ningún turno cerrado tiene pagos en este seed, por eso el monto
--     esperado en efectivo es igual al fondo inicial (D-20).
-- ---------------------------------------------------------------------
INSERT INTO turno_caja (cajero_id, fecha, turno, fondo_inicial, estado, abierto_en, cerrado_en,
                        conciliado_por_id, conciliado_en, observacion_conciliacion) VALUES
  (2, '2026-11-08', 'noche',  150.00, 'observado',  '2026-11-08 18:00-05', '2026-11-08 23:00-05',
      NULL, NULL, NULL),                                                                           -- 1
  (2, '2026-11-09', 'manana', 200.00, 'cuadrado',   '2026-11-09 08:00-05', '2026-11-09 15:00-05',
      NULL, NULL, NULL),                                                                           -- 2
  (3, '2026-11-09', 'tarde',  200.00, 'conciliado', '2026-11-09 15:00-05', '2026-11-09 22:00-05',
      1, '2026-11-10 09:00-05', 'Faltante de S/ 20.00 por vuelto mal entregado; se registra como pérdida de caja.'), -- 3
  (2, '2026-11-09', 'noche',  150.00, 'cuadrado',   '2026-11-09 18:00-05', '2026-11-09 23:30-05',
      NULL, NULL, NULL),                                                                           -- 4
  (2, '2026-11-10', 'manana', 200.00, 'abierto',    '2026-11-10 08:00-05', NULL,
      NULL, NULL, NULL);                                                                           -- 5 (abierto)

INSERT INTO arqueo_caja (turno_caja_id, metodo_pago, monto_declarado, monto_esperado) VALUES
  (1, 'efectivo',         140.00, 150.00),   -- faltante S/ 10 → observado
  (1, 'tarjeta',            0.00,   0.00),
  (1, 'transferencia_qr',   0.00,   0.00),
  (2, 'efectivo',         200.00, 200.00),
  (2, 'tarjeta',            0.00,   0.00),
  (2, 'transferencia_qr',   0.00,   0.00),
  (3, 'efectivo',         180.00, 200.00),   -- faltante S/ 20 → conciliado por admin
  (3, 'tarjeta',            0.00,   0.00),
  (3, 'transferencia_qr',   0.00,   0.00),
  (4, 'efectivo',         150.00, 150.00),
  (4, 'tarjeta',            0.00,   0.00),
  (4, 'transferencia_qr',   0.00,   0.00);

-- ---------------------------------------------------------------------
-- 11. Pedidos (ids 1–6) del 10/11/2026
-- ---------------------------------------------------------------------
INSERT INTO pedido (mesa_id, mesero_id, estado, enviado_en, cerrado_en, creado_en) VALUES
  ( 2, 4, 'abierto', '2026-11-10 12:16-05', NULL,                  '2026-11-10 12:15-05'),  -- 1
  ( 3, 5, 'abierto', '2026-11-10 12:23-05', NULL,                  '2026-11-10 12:22-05'),  -- 2
  ( 6, 4, 'abierto', NULL,                  NULL,                  '2026-11-10 12:30-05'),  -- 3 (aún no enviado)
  (10, 5, 'abierto', '2026-11-10 12:06-05', NULL,                  '2026-11-10 12:05-05'),  -- 4 (pago parcial)
  ( 5, 4, 'cerrado', '2026-11-10 11:31-05', '2026-11-10 12:08-05', '2026-11-10 11:30-05'),  -- 5 (división por productos)
  ( 7, 5, 'cerrado', '2026-11-10 11:41-05', '2026-11-10 12:20-05', '2026-11-10 11:40-05');  -- 6 (con descuento)

-- Detalle de pedidos (ids 1–17). precio_unitario = precio vigente del producto.
INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario, observacion, estado,
                            enviado_en, listo_en, entregado_en, creado_en) VALUES
  -- Pedido 1 · Mesa 2
  (1,  1, 2, 28.00, 'Sin cebolla', 'listo',          '2026-11-10 12:16-05', '2026-11-10 12:28-05', NULL,                  '2026-11-10 12:15-05'), --  1
  (1,  2, 1, 36.00, NULL,          'en_preparacion', '2026-11-10 12:16-05', NULL,                  NULL,                  '2026-11-10 12:15-05'), --  2
  (1,  6, 2,  8.00, NULL,          'entregado',      '2026-11-10 12:16-05', '2026-11-10 12:18-05', '2026-11-10 12:20-05', '2026-11-10 12:15-05'), --  3
  -- Pedido 2 · Mesa 3
  (2,  3, 2, 32.00, NULL,          'en_preparacion', '2026-11-10 12:23-05', NULL,                  NULL,                  '2026-11-10 12:22-05'), --  4
  (2,  5, 1, 22.00, NULL,          'listo',          '2026-11-10 12:23-05', '2026-11-10 12:35-05', NULL,                  '2026-11-10 12:22-05'), --  5
  (2,  7, 2,  6.00, NULL,          'entregado',      '2026-11-10 12:23-05', '2026-11-10 12:24-05', '2026-11-10 12:25-05', '2026-11-10 12:22-05'), --  6
  -- Pedido 3 · Mesa 6 (registrado, aún no enviado a cocina)
  (3,  4, 1, 38.00, 'Extra ají',   'registrado',     NULL,                  NULL,                  NULL,                  '2026-11-10 12:30-05'), --  7
  (3, 10, 2, 24.00, NULL,          'registrado',     NULL,                  NULL,                  NULL,                  '2026-11-10 12:30-05'), --  8
  -- Pedido 4 · Mesa 10
  (4,  2, 2, 36.00, NULL,          'entregado',      '2026-11-10 12:06-05', '2026-11-10 12:25-05', '2026-11-10 12:27-05', '2026-11-10 12:05-05'), --  9
  (4,  8, 2, 16.00, NULL,          'listo',          '2026-11-10 12:06-05', '2026-11-10 12:40-05', NULL,                  '2026-11-10 12:05-05'), -- 10
  (4, 11, 2, 22.00, NULL,          'entregado',      '2026-11-10 12:06-05', '2026-11-10 12:10-05', '2026-11-10 12:12-05', '2026-11-10 12:05-05'), -- 11
  -- Pedido 5 · Mesa 5 (cerrado)
  (5,  9, 1, 18.00, NULL,          'entregado',      '2026-11-10 11:31-05', '2026-11-10 11:40-05', '2026-11-10 11:42-05', '2026-11-10 11:30-05'), -- 12
  (5,  2, 1, 36.00, 'Término medio','entregado',     '2026-11-10 11:31-05', '2026-11-10 11:50-05', '2026-11-10 11:52-05', '2026-11-10 11:30-05'), -- 13
  (5,  7, 1,  6.00, NULL,          'entregado',      '2026-11-10 11:31-05', '2026-11-10 11:32-05', '2026-11-10 11:33-05', '2026-11-10 11:30-05'), -- 14
  -- Pedido 6 · Mesa 7 (cerrado)
  (6,  1, 1, 28.00, NULL,          'entregado',      '2026-11-10 11:41-05', '2026-11-10 11:55-05', '2026-11-10 11:57-05', '2026-11-10 11:40-05'), -- 15
  (6,  4, 1, 38.00, NULL,          'entregado',      '2026-11-10 11:41-05', '2026-11-10 12:00-05', '2026-11-10 12:02-05', '2026-11-10 11:40-05'), -- 16
  (6,  6, 2,  8.00, NULL,          'entregado',      '2026-11-10 11:41-05', '2026-11-10 11:43-05', '2026-11-10 11:45-05', '2026-11-10 11:40-05'); -- 17

-- ---------------------------------------------------------------------
-- 12. Cuentas (ids 1–6, una por pedido) y pagos
-- ---------------------------------------------------------------------
INSERT INTO cuenta (pedido_id, tasa_impuesto, descuento_monto, descuento_motivo,
                    descuento_autorizado_por_id, estado, pagada_en, creado_en) VALUES
  (1, 18.00, 0.00, NULL, NULL, 'abierta', NULL,                  '2026-11-10 12:15-05'),  -- 1 total 108.00
  (2, 18.00, 0.00, NULL, NULL, 'abierta', NULL,                  '2026-11-10 12:22-05'),  -- 2 total  98.00
  (3, 18.00, 0.00, NULL, NULL, 'abierta', NULL,                  '2026-11-10 12:30-05'),  -- 3 total  86.00
  (4, 18.00, 0.00, NULL, NULL, 'abierta', NULL,                  '2026-11-10 12:05-05'),  -- 4 total 148.00, saldo 56.00
  (5, 18.00, 0.00, NULL, NULL, 'pagada',  '2026-11-10 12:08-05', '2026-11-10 11:30-05'),  -- 5 total  60.00
  (6, 18.00, 8.20, 'Cumpleaños del cliente: 10 % de cortesía', 1,                        -- descuento autorizado por admin
               'pagada',  '2026-11-10 12:20-05', '2026-11-10 11:40-05');               -- 6 total 82.00 - 8.20 = 73.80

-- Pagos (ids 1–5), todos en el turno abierto 5 (cajero1)
INSERT INTO pago (cuenta_id, turno_caja_id, metodo, monto, propina, referencia, fecha_hora) VALUES
  (4, 5, 'efectivo',         50.00, 0.00, NULL,       '2026-11-10 12:30-05'),  -- 1 pago parcial
  (4, 5, 'tarjeta',          42.00, 0.00, 'POS-8821', '2026-11-10 12:32-05'),  -- 2 pago parcial
  (5, 5, 'tarjeta',          42.00, 0.00, 'POS-8810', '2026-11-10 12:05-05'),  -- 3 división por productos
  (5, 5, 'efectivo',         18.00, 2.00, NULL,       '2026-11-10 12:08-05'),  -- 4 división por productos
  (6, 5, 'transferencia_qr', 73.80, 5.00, 'QR-55102', '2026-11-10 12:20-05');  -- 5 pago total con propina

-- División por productos de la cuenta 5 (D-10)
INSERT INTO pago_detalle (pago_id, detalle_pedido_id) VALUES
  (3, 13),   -- Lomo Saltado (36.00)
  (3, 14),   -- Inca Kola    ( 6.00) → pago 3 = 42.00
  (4, 12);   -- Papa a la Huancaína (18.00) → pago 4 = 18.00

-- ---------------------------------------------------------------------
-- 13. Reservas (ids 1–7)
-- ---------------------------------------------------------------------
INSERT INTO reserva (nombre_cliente, telefono_cliente, numero_personas, fecha, hora, mesa_id,
                     estado, registrado_por_id, checkin_en, creado_en) VALUES
  ('Familia Ríos',      '999-111-222', 4, '2026-11-10', '14:00', 4,    'confirmada', 4, NULL,                  '2026-11-08 17:00-05'), -- 1
  ('Carlos Vega',       '988-333-444', 2, '2026-11-10', '13:30', 8,    'confirmada', 5, NULL,                  '2026-11-09 11:00-05'), -- 2
  ('Empresa Andina Tec','977-555-666', 6, '2026-11-10', '20:00', NULL, 'confirmada', 1, NULL,                  '2026-11-09 16:30-05'), -- 3
  ('María Solís',       '966-777-888', 3, '2026-11-11', '19:30', NULL, 'confirmada', 4, NULL,                  '2026-11-10 10:00-05'), -- 4
  ('Jorge Paredes',     '955-222-111', 2, '2026-11-09', '20:00', 7,    'atendida',   5, '2026-11-09 19:58-05', '2026-11-07 12:00-05'), -- 5
  ('Lucía Fernández',   '944-888-333', 4, '2026-11-09', '13:00', 1,    'no_show',    4, NULL,                  '2026-11-08 18:20-05'), -- 6
  ('Roberto Chávez',    '933-444-555', 5, '2026-11-12', '21:00', NULL, 'cancelada',  1, NULL,                  '2026-11-09 20:10-05'); -- 7

-- ---------------------------------------------------------------------
-- 14. Movimientos de inventario
-- ---------------------------------------------------------------------

-- 14.1 Entradas: una por cada capa recibida (RF-19)
INSERT INTO movimiento_inventario (insumo_id, tipo, cantidad, costo_unitario,
                                   detalle_recepcion_id, usuario_id, fecha_hora)
SELECT dr.insumo_id, 'entrada', dr.cantidad, dr.costo_unitario,
       dr.id, r.usuario_id, r.creado_en
FROM detalle_recepcion dr
JOIN recepcion r ON r.id = dr.recepcion_id
ORDER BY dr.id;

-- 14.2 Salidas automáticas por receta (RF-16), para cada producto entregado.
--      Se consume la capa PEPS más antigua del insumo (en este seed alcanza
--      con ella). En producción el backend hará esto en una transacción (RNF-06).
INSERT INTO movimiento_inventario (insumo_id, tipo, cantidad, costo_unitario,
                                   detalle_recepcion_id, detalle_pedido_id, usuario_id, fecha_hora)
SELECT rc.insumo_id,
       'salida',
       -(rc.cantidad * dp.cantidad),
       capa.costo_unitario,
       capa.id,
       dp.id,
       p.mesero_id,              -- el mesero que entregó (D-02)
       dp.entregado_en
FROM detalle_pedido dp
JOIN pedido p  ON p.id = dp.pedido_id
JOIN receta rc ON rc.producto_id = dp.producto_id
JOIN LATERAL (
     SELECT d.id, d.costo_unitario
     FROM detalle_recepcion d
     WHERE d.insumo_id = rc.insumo_id
     ORDER BY d.id
     LIMIT 1
) capa ON TRUE
WHERE dp.estado = 'entregado'
ORDER BY dp.entregado_en, dp.id, rc.insumo_id;

-- 14.3 Ajuste por merma (RF-17): 0.5 kg de limón, solicitado por cocina1 (6)
--      y autorizado con PIN por el administrador (1)
INSERT INTO movimiento_inventario (insumo_id, tipo, motivo, cantidad, costo_unitario,
                                   detalle_recepcion_id, usuario_id, autorizado_por_id,
                                   observacion, fecha_hora)
VALUES (6, 'ajuste', 'merma', -0.500, 4.5000,
        6,   -- capa más antigua de limón (recepción 1)
        6, 1, 'Limones en mal estado retirados en la revisión diaria', '2026-11-10 11:00-05');

-- ---------------------------------------------------------------------
-- 15. Cuadre de inventario: saldo de cada capa PEPS y stock actual
--     cantidad_disponible = cantidad recibida + salidas y ajustes (negativos)
--     stock_actual        = suma de capas disponibles (D-06)
-- ---------------------------------------------------------------------
UPDATE detalle_recepcion dr
SET cantidad_disponible = dr.cantidad + COALESCE((
        SELECT SUM(m.cantidad)
        FROM movimiento_inventario m
        WHERE m.detalle_recepcion_id = dr.id
          AND m.tipo <> 'entrada'), 0);

UPDATE insumo i
SET stock_actual = (
        SELECT COALESCE(SUM(dr.cantidad_disponible), 0)
        FROM detalle_recepcion dr
        WHERE dr.insumo_id = i.id);

-- ---------------------------------------------------------------------
-- 16. Auditoría (eventos representativos de la jornada)
--     Nunca se registran contraseñas ni PIN (RNF §2.3).
-- ---------------------------------------------------------------------
INSERT INTO auditoria (fecha_hora, usuario_id, rol_id, operacion, entidad, registro_id,
                       resultado, autorizado_por_id, detalle) VALUES
  ('2026-11-10 08:00-05', 2, 2, 'iniciar_sesion',      'usuario',    2,  'exito', NULL, NULL),
  ('2026-11-10 08:01-05', 2, 2, 'abrir_caja',          'turno_caja', 5,  'exito', NULL, 'Turno mañana, fondo S/ 200.00'),
  ('2026-11-10 08:40-05', 6, 4, 'iniciar_sesion',      'usuario',    6,  'exito', NULL, NULL),
  ('2026-11-10 08:45-05', 6, 4, 'registrar_recepcion', 'recepcion',  5,  'exito', NULL, 'Factura F004-0310'),
  ('2026-11-10 09:00-05', 1, 1, 'conciliar_caja',      'turno_caja', 3,  'exito', NULL, 'Faltante S/ 20.00 aprobado'),
  ('2026-11-10 10:55-05', NULL, NULL, 'iniciar_sesion', 'usuario',   NULL, 'fallo', NULL, 'Usuario inexistente'),
  ('2026-11-10 11:00-05', 6, 4, 'ajustar_inventario',  'insumo',     6,  'exito', 1,    'Merma de limón -0.500 kg'),
  ('2026-11-10 11:30-05', 4, 3, 'crear_pedido',        'pedido',     5,  'exito', NULL, NULL),
  ('2026-11-10 11:31-05', 4, 3, 'enviar_cocina',       'pedido',     5,  'exito', NULL, NULL),
  ('2026-11-10 11:40-05', 6, 4, 'marcar_listo',        'detalle_pedido', 12, 'exito', NULL, NULL),
  ('2026-11-10 11:42-05', 4, 3, 'marcar_entregado',    'detalle_pedido', 12, 'exito', NULL, 'Inventario descontado (PEPS)'),
  ('2026-11-10 12:05-05', 2, 2, 'registrar_pago',      'pago',       3,  'exito', NULL, 'Tarjeta S/ 42.00'),
  ('2026-11-10 12:08-05', 2, 2, 'registrar_pago',      'pago',       4,  'exito', NULL, 'Efectivo S/ 18.00; cuenta pagada y mesa liberada'),
  ('2026-11-10 12:14-05', 2, 2, 'aplicar_descuento',   'cuenta',     6,  'fallo', NULL, 'PIN incorrecto'),
  ('2026-11-10 12:15-05', 2, 2, 'aplicar_descuento',   'cuenta',     6,  'exito', 1,    'Descuento S/ 8.20'),
  ('2026-11-10 12:20-05', 2, 2, 'registrar_pago',      'pago',       5,  'exito', NULL, 'Transferencia/QR S/ 73.80'),
  ('2026-11-10 12:30-05', 4, 3, 'crear_pedido',        'pedido',     3,  'exito', NULL, NULL),
  ('2026-11-10 12:32-05', 2, 2, 'registrar_pago',      'pago',       2,  'exito', NULL, 'Tarjeta S/ 42.00 (pago parcial)'),
  ('2026-11-09 13:15-05', 1, 1, 'no_show_reserva',     'reserva',    6,  'exito', NULL, 'Tolerancia de 15 min vencida'),
  ('2026-11-10 10:00-05', 1, 1, 'cancelar_reserva',    'reserva',    7,  'exito', NULL, 'El cliente avisó por teléfono');

COMMIT;

-- Fin de seed.sql
