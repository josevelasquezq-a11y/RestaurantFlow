-- =====================================================================
-- RestaurantFlow – Pruebas negativas de restricciones (Actividad 2.5)
-- Ejecutar DESPUÉS de schema.sql y seed.sql.
--
-- TODAS estas sentencias DEBEN FALLAR. En pgAdmin 4, seleccione UNA
-- sentencia a la vez (con su comentario) y presione F5; capture el
-- mensaje de error de la pestaña "Messages".
-- Como fallan, ninguna modifica los datos del seed.
-- =====================================================================

-- PRUEBA 1 · RF-05/RF-06: una mesa no puede tener dos pedidos abiertos
-- (la mesa 2 ya tiene el pedido 1 abierto). Índice único parcial.
INSERT INTO pedido (mesa_id, mesero_id, estado) VALUES (2, 4, 'abierto');

-- PRUEBA 2 · RF-12: el monto de un pago debe ser mayor que cero. CHECK.
INSERT INTO pago (cuenta_id, turno_caja_id, metodo, monto)
VALUES (1, 5, 'efectivo', -50.00);

-- PRUEBA 3 · RF-01: el producto debe existir en el menú. FOREIGN KEY.
INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario)
VALUES (3, 999, 1, 20.00);

-- PRUEBA 4 · D-14: no se puede eliminar una mesa que tiene pedidos.
-- FOREIGN KEY con ON DELETE RESTRICT.
DELETE FROM mesa WHERE id = 2;

-- PRUEBA 5 · RNF-10: la contraseña nunca se guarda en texto plano. CHECK.
INSERT INTO usuario (rol_id, nombre_completo, username, password_hash)
VALUES (3, 'Usuario Prueba', 'prueba1', 'MiClave123');

-- PRUEBA 6 · RF-13 / D-23: un pago con tarjeta exige número de referencia. CHECK.
INSERT INTO pago (cuenta_id, turno_caja_id, metodo, monto)
VALUES (1, 5, 'tarjeta', 30.00);

-- PRUEBA 7 · RF-11: un descuento exige motivo y administrador que lo autorice. CHECK.
UPDATE cuenta SET descuento_monto = 10.00 WHERE id = 1;

-- PRUEBA 8 · RNF-06 / D-15: el stock de un insumo nunca puede ser negativo. CHECK.
UPDATE insumo SET stock_actual = -1 WHERE id = 6;

-- PRUEBA 9 · RNF §2.3: la auditoría es de solo inserción. TRIGGER.
DELETE FROM auditoria WHERE id = 1;

-- PRUEBA 10 · RF-21: un cajero no puede tener dos turnos abiertos a la vez
-- (cajero1 ya tiene abierto el turno 5). Índice único parcial.
INSERT INTO turno_caja (cajero_id, fecha, turno, fondo_inicial)
VALUES (2, '2026-11-10', 'tarde', 100.00);

-- PRUEBA 11 · RF-24: una mesa no puede tener dos reservas confirmadas en la
-- misma fecha y hora (la mesa 4 ya está reservada el 10/11 a las 14:00).
INSERT INTO reserva (nombre_cliente, telefono_cliente, numero_personas, fecha, hora, mesa_id, registrado_por_id)
VALUES ('Cliente Prueba', '900-000-000', 2, '2026-11-10', '14:00', 4, 4);

-- PRUEBA 12 · RF-08 a RF-10: solo se aceptan los estados definidos. CHECK.
UPDATE detalle_pedido SET estado = 'servido' WHERE id = 1;

-- Fin de pruebas_negativas.sql
