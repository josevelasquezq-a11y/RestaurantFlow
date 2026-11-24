
-- =====================================================================
-- RestaurantFlow – Sistema de Gestión de Restaurantes
-- schema.sql · Modelo físico para PostgreSQL 17
-- Fuente: docs/MODELO_DATOS.md (v1.1)
--
-- Ejecución (pgAdmin 4): seleccionar la base proyecto_db → Tools →
-- Query Tool → Open File → schema.sql → F5. Luego ejecutar seed.sql.
--
-- El script puede ejecutarse varias veces: primero elimina las tablas
-- existentes (sección 0) y luego las crea en orden de dependencias.
-- =====================================================================

SET client_encoding = 'UTF8';

-- ---------------------------------------------------------------------
-- 0. Limpieza (orden inverso de dependencias)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS reserva;
DROP TABLE IF EXISTS movimiento_inventario;
DROP TABLE IF EXISTS detalle_recepcion;
DROP TABLE IF EXISTS recepcion;
DROP TABLE IF EXISTS proveedor;
DROP TABLE IF EXISTS arqueo_caja;
DROP TABLE IF EXISTS pago_detalle;
DROP TABLE IF EXISTS pago;
DROP TABLE IF EXISTS turno_caja;
DROP TABLE IF EXISTS cuenta;
DROP TABLE IF EXISTS detalle_pedido;
DROP TABLE IF EXISTS pedido;
DROP TABLE IF EXISTS receta;
DROP TABLE IF EXISTS insumo;
DROP TABLE IF EXISTS producto;
DROP TABLE IF EXISTS mesa;
DROP TABLE IF EXISTS auditoria;
DROP TABLE IF EXISTS usuario;
DROP TABLE IF EXISTS rol;
DROP FUNCTION IF EXISTS fn_actualizar_timestamp();
DROP FUNCTION IF EXISTS fn_bloquear_modificacion();

-- ---------------------------------------------------------------------
-- Funciones auxiliares
-- ---------------------------------------------------------------------

-- Actualiza automáticamente la columna actualizado_en en cada UPDATE.
CREATE FUNCTION fn_actualizar_timestamp() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.actualizado_en := CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

-- Impide modificar o eliminar registros de tablas inmutables
-- (auditoria y movimiento_inventario). Protege la trazabilidad (RNF §2.3, RF-18).
CREATE FUNCTION fn_bloquear_modificacion() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'La tabla % es de solo inserción: no se permite % de registros.',
        TG_TABLE_NAME, TG_OP;
END;
$$;

-- =====================================================================
-- 1. SEGURIDAD
-- =====================================================================

-- 1.1 rol: catálogo de los 4 roles fijos (RNF §2.2, D-01)
CREATE TABLE rol (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre      VARCHAR(20)  NOT NULL UNIQUE
                CHECK (nombre IN ('administrador', 'cajero', 'mesero', 'cocina_almacen')),
    descripcion VARCHAR(200)
);
COMMENT ON TABLE rol IS 'Roles fijos del sistema (RNF §2.2).';

-- 1.2 usuario: personal que inicia sesión (RNF-10, RNF-11, RNF §2.1)
CREATE TABLE usuario (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    rol_id            INTEGER      NOT NULL
                      REFERENCES rol (id) ON DELETE RESTRICT,
    nombre_completo   VARCHAR(100) NOT NULL
                      CHECK (char_length(btrim(nombre_completo)) >= 3),
    -- Usuario de acceso: 3–30 caracteres, minúsculas, números, punto o guion bajo
    username          VARCHAR(30)  NOT NULL UNIQUE
                      CHECK (username ~ '^[a-z0-9._]{3,30}$'),
    -- RNF-10: solo se aceptan hashes bcrypt ($2a$, $2b$, $2y$) o Argon2.
    -- Rechaza cualquier contraseña en texto plano.
    password_hash     VARCHAR(255) NOT NULL
                      CHECK (password_hash ~ '^(\$2[aby]\$|\$argon2)'),
    -- PIN de autorización hasheado (D-08). Obligatorio para administrador
    -- y cajero: lo valida el backend porque depende del rol.
    pin_hash          VARCHAR(255)
                      CHECK (pin_hash IS NULL OR pin_hash ~ '^(\$2[aby]\$|\$argon2)'),
    activo            BOOLEAN      NOT NULL DEFAULT TRUE,
    -- RNF §2.1: bloqueo temporal tras 5 intentos fallidos
    intentos_fallidos SMALLINT     NOT NULL DEFAULT 0
                      CHECK (intentos_fallidos >= 0),
    bloqueado_hasta   TIMESTAMPTZ,
    creado_en         TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en    TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP
);
COMMENT ON TABLE usuario IS 'Personal con acceso al sistema. Nunca se devuelve password_hash ni pin_hash.';

-- 1.3 auditoria: registro inmutable de eventos (RNF §2.3)
CREATE TABLE auditoria (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fecha_hora        TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Nulo solo en intentos de inicio de sesión con un usuario inexistente
    usuario_id        INTEGER      REFERENCES usuario (id) ON DELETE RESTRICT,
    rol_id            INTEGER      REFERENCES rol (id) ON DELETE RESTRICT,
    -- Catálogo de operaciones auditadas (D-17)
    operacion         VARCHAR(30)  NOT NULL
                      CHECK (operacion IN (
                          'iniciar_sesion', 'cerrar_sesion',
                          'crear_pedido', 'modificar_pedido', 'anular_pedido', 'enviar_cocina',
                          'marcar_listo', 'marcar_entregado',
                          'asignar_mesa', 'trasladar_pedido', 'liberar_mesa',
                          'registrar_pago', 'aplicar_descuento',
                          'ajustar_inventario', 'registrar_recepcion',
                          'abrir_caja', 'cerrar_caja', 'conciliar_caja',
                          'crear_reserva', 'checkin_reserva', 'no_show_reserva', 'cancelar_reserva',
                          'crear_usuario', 'modificar_usuario')),
    entidad           VARCHAR(30),
    registro_id       INTEGER,
    resultado         VARCHAR(10)  NOT NULL
                      CHECK (resultado IN ('exito', 'fallo')),
    -- Usuario cuyo PIN autorizó la operación (D-08)
    autorizado_por_id INTEGER      REFERENCES usuario (id) ON DELETE RESTRICT,
    -- Prohibido registrar contraseñas, PIN o datos de tarjetas (RNF §2.3)
    detalle           VARCHAR(300)
);
COMMENT ON TABLE auditoria IS 'Registro inmutable de operaciones (RNF §2.3). Solo inserción.';

-- =====================================================================
-- 2. CATÁLOGOS (se cargan desde seed.sql, D-13)
-- =====================================================================

-- 2.1 mesa (RF-04 a RF-07)
CREATE TABLE mesa (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    numero         SMALLINT    NOT NULL UNIQUE CHECK (numero > 0),
    capacidad      SMALLINT    NOT NULL CHECK (capacidad BETWEEN 1 AND 20),
    estado         VARCHAR(10) NOT NULL DEFAULT 'libre'
                   CHECK (estado IN ('libre', 'ocupada', 'reservada')),
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
COMMENT ON TABLE mesa IS 'Mesas del local y su estado actual (RF-04).';

-- 2.2 producto (RF-01, RF-11). Precio con IGV incluido (D-11).
CREATE TABLE producto (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre         VARCHAR(100)  NOT NULL UNIQUE
                   CHECK (char_length(btrim(nombre)) >= 2),
    categoria      VARCHAR(10)   NOT NULL
                   CHECK (categoria IN ('entradas', 'fondos', 'bebidas', 'postres')),
    -- Dinero: NUMERIC, nunca FLOAT/REAL (evita errores de redondeo)
    precio         NUMERIC(10,2) NOT NULL CHECK (precio > 0),
    activo         BOOLEAN       NOT NULL DEFAULT TRUE,
    creado_en      TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
);
COMMENT ON TABLE producto IS 'Carta del restaurante; precio vigente con IGV incluido.';

-- 2.3 insumo (RF-15). stock_actual es redundante controlado (D-06).
CREATE TABLE insumo (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre         VARCHAR(100)  NOT NULL UNIQUE
                   CHECK (char_length(btrim(nombre)) >= 2),
    unidad_medida  VARCHAR(10)   NOT NULL
                   CHECK (unidad_medida IN ('kg', 'g', 'l', 'ml', 'unidad')),
    -- El stock nunca puede quedar negativo: refuerza RNF-06 y D-15
    stock_actual   NUMERIC(10,3) NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
    stock_minimo   NUMERIC(10,3) NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
    activo         BOOLEAN       NOT NULL DEFAULT TRUE,
    creado_en      TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
);
COMMENT ON TABLE insumo IS 'Ingredientes. stock_actual = suma de capas PEPS disponibles (D-06).';

-- 2.4 receta: resuelve la relación N:M producto–insumo (RF-16)
CREATE TABLE receta (
    producto_id INTEGER       NOT NULL REFERENCES producto (id) ON DELETE RESTRICT,
    insumo_id   INTEGER       NOT NULL REFERENCES insumo (id)   ON DELETE RESTRICT,
    -- Cantidad del insumo por UNA unidad del producto
    cantidad    NUMERIC(10,3) NOT NULL CHECK (cantidad > 0),
    PRIMARY KEY (producto_id, insumo_id)
);
COMMENT ON TABLE receta IS 'Escandallo: insumos que consume una unidad de producto (RF-16).';

-- =====================================================================
-- 3. PEDIDOS Y PREPARACIÓN
-- =====================================================================

-- 3.1 pedido (RF-01 a RF-03, RF-06)
CREATE TABLE pedido (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mesa_id        INTEGER     NOT NULL REFERENCES mesa (id)    ON DELETE RESTRICT,
    mesero_id      INTEGER     NOT NULL REFERENCES usuario (id) ON DELETE RESTRICT,
    -- Ciclo de vida; el avance de preparación está en detalle_pedido (D-05)
    estado         VARCHAR(10) NOT NULL DEFAULT 'abierto'
                   CHECK (estado IN ('abierto', 'cerrado', 'anulado')),
    enviado_en     TIMESTAMPTZ,
    cerrado_en     TIMESTAMPTZ,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Un pedido cerrado debe registrar cuándo se cerró
    CONSTRAINT ck_pedido_cerrado_en CHECK (estado <> 'cerrado' OR cerrado_en IS NOT NULL)
);
COMMENT ON TABLE pedido IS 'Comanda de una mesa (RF-01).';

-- Una mesa tiene como máximo UN pedido abierto a la vez (RF-05, RF-06)
CREATE UNIQUE INDEX ux_pedido_abierto_por_mesa
    ON pedido (mesa_id) WHERE estado = 'abierto';

-- 3.2 detalle_pedido: estado por producto (RF-08 a RF-10)
CREATE TABLE detalle_pedido (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pedido_id       INTEGER       NOT NULL REFERENCES pedido (id)   ON DELETE RESTRICT,
    producto_id     INTEGER       NOT NULL REFERENCES producto (id) ON DELETE RESTRICT,
    cantidad        SMALLINT      NOT NULL CHECK (cantidad BETWEEN 1 AND 99),
    -- Precio histórico copiado del producto al registrar la línea (RF-11)
    precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario > 0),
    observacion     VARCHAR(200),
    estado          VARCHAR(15)   NOT NULL DEFAULT 'registrado'
                    CHECK (estado IN ('registrado', 'en_preparacion', 'listo', 'entregado', 'anulado')),
    enviado_en      TIMESTAMPTZ,
    listo_en        TIMESTAMPTZ,
    entregado_en    TIMESTAMPTZ,
    creado_en       TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en  TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Coherencia entre el estado y sus marcas de tiempo:
    CONSTRAINT ck_detalle_enviado CHECK (
        estado IN ('registrado', 'anulado') OR enviado_en IS NOT NULL),
    CONSTRAINT ck_detalle_listo CHECK (
        estado NOT IN ('listo', 'entregado') OR listo_en IS NOT NULL),
    CONSTRAINT ck_detalle_entregado CHECK (
        estado <> 'entregado' OR entregado_en IS NOT NULL),
    -- Orden cronológico: enviado <= listo <= entregado
    CONSTRAINT ck_detalle_cronologia CHECK (
        (listo_en IS NULL OR listo_en >= enviado_en) AND
        (entregado_en IS NULL OR entregado_en >= listo_en))
);
COMMENT ON TABLE detalle_pedido IS 'Producto de un pedido con estado individual (RF-08 a RF-10).';

-- =====================================================================
-- 4. CUENTAS, PAGOS Y CAJA
-- =====================================================================

-- 4.1 cuenta: relación 1:1 con pedido (RF-11, RF-14)
CREATE TABLE cuenta (
    id                          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- UNIQUE convierte la relación en 1:1
    pedido_id                   INTEGER       NOT NULL UNIQUE
                                REFERENCES pedido (id) ON DELETE RESTRICT,
    -- IGV vigente en Perú: 18 % (D-11); se guarda por cuenta (valor histórico)
    tasa_impuesto               NUMERIC(5,2)  NOT NULL DEFAULT 18.00
                                CHECK (tasa_impuesto BETWEEN 0 AND 100),
    descuento_monto             NUMERIC(10,2) NOT NULL DEFAULT 0
                                CHECK (descuento_monto >= 0),
    descuento_motivo            VARCHAR(200),
    descuento_autorizado_por_id INTEGER       REFERENCES usuario (id) ON DELETE RESTRICT,
    estado                      VARCHAR(10)   NOT NULL DEFAULT 'abierta'
                                CHECK (estado IN ('abierta', 'pagada', 'anulada')),
    pagada_en                   TIMESTAMPTZ,
    creado_en                   TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en              TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- RF-11: todo descuento exige motivo y un administrador que lo autorice
    CONSTRAINT ck_cuenta_descuento_autorizado CHECK (
        descuento_monto = 0
        OR (descuento_motivo IS NOT NULL AND descuento_autorizado_por_id IS NOT NULL)),
    CONSTRAINT ck_cuenta_pagada_en CHECK (estado <> 'pagada' OR pagada_en IS NOT NULL)
);
COMMENT ON TABLE cuenta IS 'Cuenta de cobro de un pedido. Total y saldo se calculan (D-09).';

-- 4.2 turno_caja: apertura y cierre por cajero y turno (RF-21 a RF-23)
CREATE TABLE turno_caja (
    id                       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cajero_id                INTEGER       NOT NULL REFERENCES usuario (id) ON DELETE RESTRICT,
    fecha                    DATE          NOT NULL DEFAULT CURRENT_DATE,
    turno                    VARCHAR(10)   NOT NULL
                             CHECK (turno IN ('manana', 'tarde', 'noche')),
    fondo_inicial            NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (fondo_inicial >= 0),
    estado                   VARCHAR(10)   NOT NULL DEFAULT 'abierto'
                             CHECK (estado IN ('abierto', 'cuadrado', 'observado', 'conciliado')),
    abierto_en               TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cerrado_en               TIMESTAMPTZ,
    conciliado_por_id        INTEGER       REFERENCES usuario (id) ON DELETE RESTRICT,
    conciliado_en            TIMESTAMPTZ,
    observacion_conciliacion VARCHAR(300),
    actualizado_en           TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Un cajero no repite turno en la misma fecha
    CONSTRAINT uq_turno_cajero_fecha UNIQUE (cajero_id, fecha, turno),
    -- Un turno está abierto si y solo si no tiene fecha de cierre
    CONSTRAINT ck_turno_cierre CHECK ((estado = 'abierto') = (cerrado_en IS NULL)),
    CONSTRAINT ck_turno_cronologia CHECK (cerrado_en IS NULL OR cerrado_en >= abierto_en),
    -- RF-23: la conciliación exige al administrador que la realizó
    CONSTRAINT ck_turno_conciliado CHECK (
        estado <> 'conciliado'
        OR (conciliado_por_id IS NOT NULL AND conciliado_en IS NOT NULL))
);
COMMENT ON TABLE turno_caja IS 'Turno de caja con cierre ciego (RF-21 a RF-23).';

-- Un cajero solo puede tener UN turno abierto a la vez
CREATE UNIQUE INDEX ux_turno_abierto_por_cajero
    ON turno_caja (cajero_id) WHERE estado = 'abierto';

-- 4.3 pago (RF-12, RF-13)
CREATE TABLE pago (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cuenta_id     INTEGER       NOT NULL REFERENCES cuenta (id)     ON DELETE RESTRICT,
    -- El cajero responsable se obtiene del turno (3FN, D-18)
    turno_caja_id INTEGER       NOT NULL REFERENCES turno_caja (id) ON DELETE RESTRICT,
    metodo        VARCHAR(20)   NOT NULL
                  CHECK (metodo IN ('efectivo', 'tarjeta', 'transferencia_qr')),
    monto         NUMERIC(10,2) NOT NULL CHECK (monto > 0),
    propina       NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (propina >= 0),
    referencia    VARCHAR(50),
    fecha_hora    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- D-23: tarjeta y transferencia exigen el número de referencia del POS externo
    CONSTRAINT ck_pago_referencia CHECK (
        metodo = 'efectivo' OR (referencia IS NOT NULL AND btrim(referencia) <> ''))
);
COMMENT ON TABLE pago IS 'Pago parcial o total de una cuenta (RF-12, RF-13).';

-- Evita registrar dos veces el mismo voucher del POS o la misma transferencia
CREATE UNIQUE INDEX ux_pago_referencia
    ON pago (metodo, referencia) WHERE referencia IS NOT NULL;

-- 4.4 pago_detalle: entidad asociativa pago–detalle_pedido (D-10, D-24)
CREATE TABLE pago_detalle (
    pago_id           INTEGER NOT NULL REFERENCES pago (id)           ON DELETE RESTRICT,
    -- UNIQUE: cada línea del pedido se paga una sola vez (relación 1:N)
    detalle_pedido_id INTEGER NOT NULL UNIQUE
                      REFERENCES detalle_pedido (id) ON DELETE RESTRICT,
    PRIMARY KEY (pago_id, detalle_pedido_id)
);
COMMENT ON TABLE pago_detalle IS 'Líneas del pedido cubiertas por un pago (división por productos).';

-- 4.5 arqueo_caja: montos declarados y esperados por método (RF-22, RF-23)
CREATE TABLE arqueo_caja (
    turno_caja_id   INTEGER       NOT NULL REFERENCES turno_caja (id) ON DELETE RESTRICT,
    metodo_pago     VARCHAR(20)   NOT NULL
                    CHECK (metodo_pago IN ('efectivo', 'tarjeta', 'transferencia_qr')),
    monto_declarado NUMERIC(10,2) NOT NULL CHECK (monto_declarado >= 0),
    -- Calculado y congelado al cerrar el turno (D-20)
    monto_esperado  NUMERIC(10,2) NOT NULL CHECK (monto_esperado >= 0),
    PRIMARY KEY (turno_caja_id, metodo_pago)
);
COMMENT ON TABLE arqueo_caja IS 'Cierre ciego: declarado vs. esperado por método de pago.';

-- =====================================================================
-- 5. COMPRAS E INVENTARIO
-- =====================================================================

-- 5.1 proveedor (RF-19)
CREATE TABLE proveedor (
    id        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre    VARCHAR(120) NOT NULL CHECK (char_length(btrim(nombre)) >= 3),
    creado_en TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP
);
COMMENT ON TABLE proveedor IS 'Proveedores; se crean desde el registro de recepción.';

-- Nombre único sin distinguir mayúsculas ("Abarrotes Lima" = "ABARROTES LIMA")
CREATE UNIQUE INDEX ux_proveedor_nombre ON proveedor (lower(nombre));

-- 5.2 recepcion: ingreso directo de mercancía (RF-19, RF-20)
CREATE TABLE recepcion (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    proveedor_id     INTEGER     NOT NULL REFERENCES proveedor (id) ON DELETE RESTRICT,
    tipo_documento   VARCHAR(10) NOT NULL CHECK (tipo_documento IN ('factura', 'remision')),
    numero_documento VARCHAR(30) NOT NULL CHECK (btrim(numero_documento) <> ''),
    -- Una recepción no puede tener fecha futura. Esta condición solo se
    -- vuelve "más verdadera" con el tiempo, por lo que es segura en un CHECK.
    fecha_recepcion  DATE        NOT NULL CHECK (fecha_recepcion <= CURRENT_DATE),
    usuario_id       INTEGER     NOT NULL REFERENCES usuario (id) ON DELETE RESTRICT,
    creado_en        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- La misma factura de un proveedor no se registra dos veces
    CONSTRAINT uq_recepcion_documento UNIQUE (proveedor_id, tipo_documento, numero_documento)
);
COMMENT ON TABLE recepcion IS 'Recepción de mercancía con su documento (RF-19).';

-- 5.3 detalle_recepcion: línea de recepción y capa de costo PEPS (D-06)
CREATE TABLE detalle_recepcion (
    id                  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    recepcion_id        INTEGER       NOT NULL REFERENCES recepcion (id) ON DELETE RESTRICT,
    insumo_id           INTEGER       NOT NULL REFERENCES insumo (id)    ON DELETE RESTRICT,
    cantidad            NUMERIC(10,3) NOT NULL CHECK (cantidad > 0),
    -- 4 decimales: el costo por g o ml puede tener fracciones de céntimo
    costo_unitario      NUMERIC(12,4) NOT NULL CHECK (costo_unitario >= 0),
    -- Saldo de la capa. Puede superar "cantidad" solo por un ajuste positivo (D-21).
    cantidad_disponible NUMERIC(10,3) NOT NULL CHECK (cantidad_disponible >= 0),
    CONSTRAINT uq_detalle_recepcion_insumo UNIQUE (recepcion_id, insumo_id)
);
COMMENT ON TABLE detalle_recepcion IS 'Insumo recibido; funciona como capa de costo PEPS (D-06).';

-- 5.4 movimiento_inventario: historial inmutable (RF-16 a RF-18)
CREATE TABLE movimiento_inventario (
    id                   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    insumo_id            INTEGER       NOT NULL REFERENCES insumo (id) ON DELETE RESTRICT,
    tipo                 VARCHAR(10)   NOT NULL CHECK (tipo IN ('entrada', 'salida', 'ajuste')),
    motivo               VARCHAR(15)   CHECK (motivo IN ('merma', 'desperdicio', 'correccion')),
    cantidad             NUMERIC(10,3) NOT NULL CHECK (cantidad <> 0),
    costo_unitario       NUMERIC(12,4) CHECK (costo_unitario >= 0),
    detalle_recepcion_id INTEGER       REFERENCES detalle_recepcion (id) ON DELETE RESTRICT,
    detalle_pedido_id    INTEGER       REFERENCES detalle_pedido (id)    ON DELETE RESTRICT,
    usuario_id           INTEGER       NOT NULL REFERENCES usuario (id)  ON DELETE RESTRICT,
    autorizado_por_id    INTEGER       REFERENCES usuario (id)           ON DELETE RESTRICT,
    observacion          VARCHAR(200),
    fecha_hora           TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Cada tipo de movimiento exige sus propias referencias:
    --  entrada: cantidad > 0 y la capa que crea (detalle_recepcion)
    --  salida : cantidad < 0, la capa que consume y el producto entregado (RF-16)
    --  ajuste : motivo y administrador que autoriza (RF-17); afecta una capa (D-21)
    CONSTRAINT ck_movimiento_por_tipo CHECK (
        (tipo = 'entrada' AND cantidad > 0 AND detalle_recepcion_id IS NOT NULL
             AND detalle_pedido_id IS NULL AND motivo IS NULL)
     OR (tipo = 'salida'  AND cantidad < 0 AND detalle_recepcion_id IS NOT NULL
             AND detalle_pedido_id IS NOT NULL AND motivo IS NULL)
     OR (tipo = 'ajuste'  AND motivo IS NOT NULL AND autorizado_por_id IS NOT NULL
             AND detalle_recepcion_id IS NOT NULL AND detalle_pedido_id IS NULL))
);
COMMENT ON TABLE movimiento_inventario IS 'Entradas, salidas PEPS y ajustes. Solo inserción (RF-18).';

-- =====================================================================
-- 6. RESERVAS
-- =====================================================================

-- 6.1 reserva (RF-24 a RF-28)
CREATE TABLE reserva (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- Datos del cliente embebidos: no existe entidad cliente (D-07)
    nombre_cliente    VARCHAR(100) NOT NULL CHECK (char_length(btrim(nombre_cliente)) >= 3),
    -- 7 a 15 caracteres: dígitos, espacios o guiones; empieza y termina en dígito
    telefono_cliente  VARCHAR(15)  NOT NULL
                      CHECK (telefono_cliente ~ '^[0-9][0-9 -]{5,13}[0-9]$'),
    numero_personas   SMALLINT     NOT NULL CHECK (numero_personas BETWEEN 1 AND 50),
    fecha             DATE         NOT NULL,
    hora              TIME         NOT NULL,
    -- Asignación manual y opcional (RF-25)
    mesa_id           INTEGER      REFERENCES mesa (id) ON DELETE RESTRICT,
    estado            VARCHAR(10)  NOT NULL DEFAULT 'confirmada'
                      CHECK (estado IN ('confirmada', 'atendida', 'no_show', 'cancelada')),
    registrado_por_id INTEGER      NOT NULL REFERENCES usuario (id) ON DELETE RESTRICT,
    checkin_en        TIMESTAMPTZ,
    creado_en         TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en    TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- RF-27: una reserva atendida registra la hora del check-in
    CONSTRAINT ck_reserva_checkin CHECK (estado <> 'atendida' OR checkin_en IS NOT NULL)
);
COMMENT ON TABLE reserva IS 'Reservas internas; el cliente no es entidad (D-07).';

-- Una mesa no puede tener dos reservas confirmadas en la misma fecha y hora
CREATE UNIQUE INDEX ux_reserva_mesa_horario
    ON reserva (mesa_id, fecha, hora)
    WHERE estado = 'confirmada' AND mesa_id IS NOT NULL;

-- =====================================================================
-- 7. ÍNDICES PARA LAS BÚSQUEDAS FRECUENTES
-- (PostgreSQL no indexa automáticamente las claves foráneas)
-- =====================================================================
CREATE INDEX ix_usuario_rol              ON usuario (rol_id);
CREATE INDEX ix_auditoria_fecha          ON auditoria (fecha_hora DESC);
CREATE INDEX ix_auditoria_usuario        ON auditoria (usuario_id, fecha_hora DESC);
CREATE INDEX ix_receta_insumo            ON receta (insumo_id);
CREATE INDEX ix_pedido_mesero_estado     ON pedido (mesero_id, estado);
CREATE INDEX ix_pedido_estado            ON pedido (estado);
CREATE INDEX ix_detalle_pedido_pedido    ON detalle_pedido (pedido_id);
CREATE INDEX ix_detalle_pedido_producto  ON detalle_pedido (producto_id);
-- Pantalla de cocina (KDS): solo productos en preparación o listos
CREATE INDEX ix_detalle_pedido_kds       ON detalle_pedido (estado, enviado_en)
    WHERE estado IN ('en_preparacion', 'listo');
CREATE INDEX ix_pago_cuenta              ON pago (cuenta_id);
CREATE INDEX ix_pago_turno               ON pago (turno_caja_id);
CREATE INDEX ix_recepcion_proveedor      ON recepcion (proveedor_id);
CREATE INDEX ix_recepcion_fecha          ON recepcion (fecha_recepcion DESC);
CREATE INDEX ix_detalle_recepcion_recep  ON detalle_recepcion (recepcion_id);
-- PEPS: capas con saldo de un insumo, de la más antigua a la más reciente
CREATE INDEX ix_capa_peps                ON detalle_recepcion (insumo_id, id)
    WHERE cantidad_disponible > 0;
CREATE INDEX ix_movimiento_insumo_fecha  ON movimiento_inventario (insumo_id, fecha_hora DESC);
CREATE INDEX ix_movimiento_detalle_ped   ON movimiento_inventario (detalle_pedido_id);
CREATE INDEX ix_reserva_fecha_hora       ON reserva (fecha, hora);
CREATE INDEX ix_reserva_mesa             ON reserva (mesa_id);

-- =====================================================================
-- 8. TRIGGERS
-- =====================================================================

-- 8.1 Mantener actualizado_en
CREATE TRIGGER tg_usuario_actualizado        BEFORE UPDATE ON usuario
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();
CREATE TRIGGER tg_mesa_actualizado           BEFORE UPDATE ON mesa
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();
CREATE TRIGGER tg_producto_actualizado       BEFORE UPDATE ON producto
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();
CREATE TRIGGER tg_insumo_actualizado         BEFORE UPDATE ON insumo
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();
CREATE TRIGGER tg_pedido_actualizado         BEFORE UPDATE ON pedido
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();
CREATE TRIGGER tg_detalle_pedido_actualizado BEFORE UPDATE ON detalle_pedido
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();
CREATE TRIGGER tg_cuenta_actualizado         BEFORE UPDATE ON cuenta
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();
CREATE TRIGGER tg_turno_caja_actualizado     BEFORE UPDATE ON turno_caja
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();
CREATE TRIGGER tg_reserva_actualizado        BEFORE UPDATE ON reserva
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

-- 8.2 Tablas de solo inserción (inmutables)
CREATE TRIGGER tg_auditoria_inmutable BEFORE UPDATE OR DELETE ON auditoria
    FOR EACH ROW EXECUTE FUNCTION fn_bloquear_modificacion();
CREATE TRIGGER tg_movimiento_inmutable BEFORE UPDATE OR DELETE ON movimiento_inventario
    FOR EACH ROW EXECUTE FUNCTION fn_bloquear_modificacion();

-- Fin de schema.sql
