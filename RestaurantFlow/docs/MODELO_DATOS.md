# Modelo de Datos

**Proyecto:** RestaurantFlow – Sistema de Gestión de Restaurantes
**Documento:** Modelo de datos conceptual y lógico
**Versión:** 1.3 (modelo aprobado + modelo físico para PostgreSQL 17 + decisiones del contrato de API)
**Fecha:** Noviembre 2026
**Motor de destino:** PostgreSQL 17 (modelo físico en la sección 7)

**Documentos de entrada:**
- ANALISIS_PROYECTO.md (v2.1)
- REQUISITOS_FUNCIONALES.md (v2.0)
- REQUISITOS_NO_FUNCIONALES.md (v1.0)
- DISENO_FRONTEND.md (v1.0) y prototipo navegable

> Las decisiones de la sección 6.2 se incorporaron después a los documentos de entrada: ANALISIS_PROYECTO.md v2.2, REQUISITOS_FUNCIONALES.md v2.1, REQUISITOS_NO_FUNCIONALES.md v1.1 y DISENO_FRONTEND.md v1.1. Así, quien lea cualquiera de ellos encuentra las mismas reglas.

**Convenciones:** nombres en español, en minúsculas y en formato `snake_case`. Las contraseñas y los PIN nunca se almacenan en texto plano (`password_hash`, `pin_hash`). Los valores de las listas se escriben en minúsculas y sin tildes (por ejemplo, `en_preparacion`); la interfaz los muestra con su texto legible ("En Preparación").

---

## 1. Entidades identificadas

El modelo tiene **19 entidades**, agrupadas por proceso. Cada una está justificada por al menos un requisito.

| N.º | Entidad | Descripción | Requisitos que la justifican |
|---|---|---|---|
| 1 | `rol` | Los 4 roles fijos del sistema. | RNF §2.2, Análisis §5.2 |
| 2 | `usuario` | Personal que inicia sesión; guarda el hash de la contraseña y del PIN de autorización. | RNF-10, RNF-11, RNF §2.1 |
| 3 | `auditoria` | Registro inmutable de las operaciones relevantes. | RNF §2.3 |
| 4 | `mesa` | Mesas del local y su estado (libre, ocupada, reservada). | RF-04 a RF-07 |
| 5 | `producto` | Carta del restaurante (platos y bebidas) con su precio vigente. | RF-01 ("los productos deben existir en el menú") |
| 6 | `receta` | Escandallo: cantidad de cada insumo que consume una unidad de producto. Resuelve la relación N:M `producto`–`insumo`. | RF-16, Análisis §4.5 |
| 7 | `pedido` | Comanda asociada a una mesa y registrada por un mesero. | RF-01 a RF-03, RF-06 |
| 8 | `detalle_pedido` | Cada producto del pedido, con cantidad, observación y **estado individual**. | RF-01, RF-03, RF-08 a RF-10 |
| 9 | `cuenta` | Cuenta de cobro del pedido: tasa de impuesto, descuento autorizado y estado de pago. | RF-11, RF-14 |
| 10 | `pago` | Pago parcial o total con método, referencia del POS externo y propina. | RF-12, RF-13 |
| 11 | `pago_detalle` | Productos del pedido cubiertos por un pago (división de cuenta por productos). Entidad asociativa que implementa la relación 1:N `pago`–`detalle_pedido` (D-10, D-24). | RF-12 |
| 12 | `insumo` | Ingredientes con su unidad de medida, stock actual y stock mínimo. | RF-15, DISENO_FRONTEND §5 (alertas de stock bajo) |
| 13 | `movimiento_inventario` | Historial de entradas, salidas automáticas por PEPS y ajustes. | RF-16, RF-17, RF-18 |
| 14 | `proveedor` | Proveedor que entrega la mercancía. | RF-19, RF-20 |
| 15 | `recepcion` | Ingreso de mercancía con su documento (factura o remisión). | RF-19, RF-20 |
| 16 | `detalle_recepcion` | Insumos recibidos con cantidad y costo; además funciona como **capa de costo PEPS**. | RF-19, RF-16 |
| 17 | `turno_caja` | Apertura y cierre de caja por cajero y por turno, con su resultado y su conciliación. | RF-21 a RF-23, matriz de autorización |
| 18 | `arqueo_caja` | Montos declarados (cierre ciego) y esperados por método de pago en un turno. | RF-22, RF-23 |
| 19 | `reserva` | Reserva interna con los datos del cliente, la mesa asignada y su estado. | RF-24 a RF-28 |

**Entidades consideradas y descartadas:**

| Entidad descartada | Motivo |
|---|---|
| `cliente` | El cliente no es actor del sistema y ningún requisito pide registrarlo o editarlo. Su nombre y teléfono se guardan en `reserva` (decisión D-07). |
| `division_cuenta` | Una división es simplemente un pago con sus productos asociados; queda cubierta por `pago` + `pago_detalle` (D-10). |
| `categoria_producto` | Ningún requisito pide administrar categorías; se usa un atributo de lista en `producto` (D-12). |
| `sesion` / `token` | La sesión se manejará con un token emitido por el backend en el Laboratorio 5; no requiere tabla en esta etapa (D-16). |
| `parametro` / `configuracion` | La tasa de impuesto se guarda en cada cuenta; no hace falta una tabla de configuración (D-11). |

---

## 2. Diccionario de datos

**Tipos conceptuales:** Entero, Decimal, Texto, Texto (lista), Fecha, Hora, Fecha y hora, Booleano.
**Columnas:** Oblig. = obligatorio; Único = no admite valores repetidos; Req. = requisito de origen.
Todas las entidades con datos editables incluyen `creado_en` y `actualizado_en` (Fecha y hora, obligatorios, asignados por el sistema). Para no repetir esas filas, se indican al final de cada tabla.

### 2.1. `rol`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador del rol. | — |
| nombre | Texto (lista) | Sí | Sí | `administrador`, `cajero`, `mesero`, `cocina_almacen`. | RNF §2.2 |
| descripcion | Texto | No | No | Responsabilidades principales del rol (máx. 200 caracteres). | RNF §2.2 |

Catálogo fijo: se carga en el seed y no se modifica desde la aplicación (D-01).

### 2.2. `usuario`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador del usuario. | — |
| rol_id | Entero (FK) | Sí | No | Rol asignado; un usuario tiene un solo rol. | RNF §2.2, RNF-11 |
| nombre_completo | Texto | Sí | No | Entre 3 y 100 caracteres. | Prototipo (Crear usuario) |
| username | Texto | Sí | Sí | Entre 3 y 30 caracteres; solo minúsculas, números, punto o guion bajo; sin espacios. | RNF §2.1 |
| password_hash | Texto | Sí | No | Hash bcrypt o Argon2; nunca en texto plano; nunca se devuelve en las respuestas de la API. | RNF-10, RNF §2.1 |
| pin_hash | Texto | No | No | Hash del PIN de autorización (4 a 6 dígitos). Obligatorio para los roles administrador y cajero (lo valida el backend). | Análisis §4.1, RF-03, RF-11, RF-17 |
| activo | Booleano | Sí | No | Por defecto verdadero. Los usuarios no se eliminan: se desactivan. | Prototipo (Usuarios) |
| intentos_fallidos | Entero | Sí | No | ≥ 0; por defecto 0; vuelve a 0 al iniciar sesión correctamente. | RNF §2.1 |
| bloqueado_hasta | Fecha y hora | No | No | Se asigna (ahora + 15 min) al llegar a 5 intentos fallidos. | RNF §2.1 |

Más `creado_en` y `actualizado_en`.

### 2.3. `auditoria`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador del evento. | — |
| fecha_hora | Fecha y hora | Sí | No | Momento del evento; la asigna el sistema. | RNF §2.3 |
| usuario_id | Entero (FK) | No | No | Usuario que ejecuta la operación. Es nulo en un intento de inicio de sesión con un usuario inexistente. | RNF §2.3 |
| rol_id | Entero (FK) | No | No | Rol que tenía el usuario al momento del evento. | RNF §2.3 |
| operacion | Texto (lista) | Sí | No | Código de la operación (catálogo en la decisión D-17). | RNF §2.3 |
| entidad | Texto | No | No | Entidad afectada (`pedido`, `pago`, `mesa`, etc.). | RNF §2.3 |
| registro_id | Entero | No | No | Identificador del registro afectado. | RNF §2.3 |
| resultado | Texto (lista) | Sí | No | `exito` o `fallo`. | RNF §2.3 |
| autorizado_por_id | Entero (FK) | No | No | Usuario cuyo PIN autorizó la operación, si la requería. | RNF §2.3, D-08 |
| detalle | Texto | No | No | Descripción breve (máx. 300 caracteres). **Prohibido** incluir contraseñas, PIN o datos de tarjetas. | RNF §2.3 |

Registro inmutable: no tiene `actualizado_en` y nunca se modifica ni se elimina.

### 2.4. `mesa`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador de la mesa. | — |
| numero | Entero | Sí | Sí | Número visible de la mesa; > 0. | RF-04 |
| capacidad | Entero | Sí | No | Número de personas; > 0. | Prototipo (Mesas) |
| estado | Texto (lista) | Sí | No | `libre`, `ocupada`, `reservada`. Por defecto `libre`. | RF-04, RF-05, RF-26, RF-27 |

Más `creado_en` y `actualizado_en`. Catálogo cargado en el seed (D-13).

### 2.5. `producto`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador del producto. | — |
| nombre | Texto | Sí | Sí | Entre 2 y 100 caracteres. | RF-01 |
| categoria | Texto (lista) | Sí | No | `entradas`, `fondos`, `bebidas`, `postres`. | Prototipo (Nueva comanda) |
| precio | Decimal | Sí | No | Precio de venta vigente **con IGV incluido**; > 0. | RF-11 |
| activo | Booleano | Sí | No | Por defecto verdadero. Solo los productos activos se pueden pedir. | RF-01 |

Más `creado_en` y `actualizado_en`. Catálogo cargado en el seed (D-13).

### 2.6. `receta`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| producto_id | Entero (FK) | Sí | Sí* | Producto que se prepara. | RF-16 |
| insumo_id | Entero (FK) | Sí | Sí* | Insumo que consume. | RF-16 |
| cantidad | Decimal | Sí | No | Cantidad del insumo por **una unidad** del producto, en la unidad de medida del insumo; > 0. | RF-16 |

\* La combinación (`producto_id`, `insumo_id`) es única y forma la clave primaria. Un producto sin receta (por ejemplo, una bebida embotellada que no se controla como insumo) no descuenta inventario.

### 2.7. `pedido`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Número de comanda. | RF-01 |
| mesa_id | Entero (FK) | Sí | No | Mesa actual del pedido; cambia al trasladarlo. | RF-01, RF-06 |
| mesero_id | Entero (FK) | Sí | No | Usuario que registró el pedido (rol mesero o administrador). Permite que cada mesero vea solo sus mesas. | RF-01, RF-02 |
| estado | Texto (lista) | Sí | No | Ciclo de vida: `abierto`, `cerrado`, `anulado`. Por defecto `abierto`. | RF-01, RNF §2.3 |
| enviado_en | Fecha y hora | No | No | Primer envío a cocina. | RF-08, RNF-03 |
| cerrado_en | Fecha y hora | No | No | Momento en que se pagó por completo. | RF-07, RF-14 |

Más `creado_en` y `actualizado_en`. El estado de **preparación** del pedido (Registrado, En Preparación, Listo o Entregado) no se guarda: se calcula a partir de sus detalles (D-05).

### 2.8. `detalle_pedido`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador de la línea. | — |
| pedido_id | Entero (FK) | Sí | No | Pedido al que pertenece. | RF-01 |
| producto_id | Entero (FK) | Sí | No | Producto pedido; debe estar activo. | RF-01 |
| cantidad | Entero | Sí | No | Entre 1 y 99. | RF-01 |
| precio_unitario | Decimal | Sí | No | Copia del precio del producto al registrar la línea (precio vigente); > 0. | RF-11 |
| observacion | Texto | No | No | Indicación para cocina (máx. 200 caracteres). | RF-01 |
| estado | Texto (lista) | Sí | No | `registrado`, `en_preparacion`, `listo`, `entregado`, `anulado`. Por defecto `registrado`. | RF-03, RF-08 a RF-10 |
| enviado_en | Fecha y hora | No | No | Envío a cocina (temporizador del KDS). | RF-08 |
| listo_en | Fecha y hora | No | No | Momento en que cocina lo marcó como listo. | RF-09 |
| entregado_en | Fecha y hora | No | No | Momento en que el mesero lo entregó; dispara el descuento PEPS. | RF-10, RF-16 |

Más `creado_en` y `actualizado_en`.

**Transiciones válidas:** `registrado → en_preparacion → listo → entregado`. Anular (`anulado`) solo es posible antes de `entregado`; si el producto ya fue enviado a cocina, requiere PIN. Agregar un producto **nuevo** a un pedido abierto no requiere PIN: entra como `registrado` y se envía a cocina por separado (D-19).

### 2.9. `cuenta`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador de la cuenta. | — |
| pedido_id | Entero (FK) | Sí | Sí | Pedido que se cobra (relación 1:1). | RF-11 |
| tasa_impuesto | Decimal | Sí | No | Tasa de IGV aplicada, en porcentaje; por defecto 18.00; entre 0 y 100. | RF-11, D-11 |
| descuento_monto | Decimal | Sí | No | ≥ 0; por defecto 0; no puede superar el total de los productos. | RF-11 |
| descuento_motivo | Texto | No | No | Obligatorio si `descuento_monto` > 0 (máx. 200 caracteres). | RF-11 |
| descuento_autorizado_por_id | Entero (FK) | No | No | Administrador que autorizó el descuento con su PIN; obligatorio si `descuento_monto` > 0. | RF-11, matriz |
| estado | Texto (lista) | Sí | No | `abierta`, `pagada`, `anulada`. Por defecto `abierta`. | RF-14 |
| pagada_en | Fecha y hora | No | No | Momento en que el saldo llegó a 0. | RF-07, RF-14 |

Más `creado_en` y `actualizado_en`.

**Valores calculados (no se guardan, D-09):**
- `total` = Σ(`cantidad` × `precio_unitario`) de los detalles no anulados − `descuento_monto`
- `impuesto_incluido` = `total` × `tasa_impuesto` / (100 + `tasa_impuesto`)
- `subtotal_sin_impuesto` = `total` − `impuesto_incluido`
- `saldo` = `total` − Σ(`pago.monto`)

Las propinas se suman aparte y no afectan el saldo.

### 2.10. `pago`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador del pago. | — |
| cuenta_id | Entero (FK) | Sí | No | Cuenta a la que abona. | RF-12, RF-13 |
| turno_caja_id | Entero (FK) | Sí | No | Turno de caja **abierto** en el que se registra. Identifica al cajero responsable. | RF-21 |
| metodo | Texto (lista) | Sí | No | `efectivo`, `tarjeta`, `transferencia_qr`. | RF-12, Análisis §6.3 |
| monto | Decimal | Sí | No | > 0; no puede superar el saldo pendiente (lo valida el backend). | RF-12, RF-13 |
| propina | Decimal | Sí | No | ≥ 0; por defecto 0; se ingresa manualmente. | RF-11 |
| referencia | Texto | No | No | Número de operación del POS externo o de la transferencia (máx. 50 caracteres). Obligatorio si el método es `tarjeta` o `transferencia_qr`; opcional en `efectivo` (D-23). La combinación (`metodo`, `referencia`) no se repite, para no registrar dos veces el mismo voucher (D-25). | RF-13 |
| fecha_hora | Fecha y hora | Sí | No | Momento del registro. | RF-13 |

### 2.11. `pago_detalle`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| pago_id | Entero (FK) | Sí | Sí* | Pago que cubre el producto. | RF-12 |
| detalle_pedido_id | Entero (FK) | Sí | Sí | Línea del pedido pagada. Cada línea puede pagarse **una sola vez**. | RF-12 |

\* (`pago_id`, `detalle_pedido_id`) forma la clave primaria. Solo se usa en la división por productos; en la división por monto el pago no tiene filas aquí. Se asignan líneas completas: una línea con cantidad 2 no se reparte entre dos pagos (D-24).

### 2.12. `insumo`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador del insumo. | — |
| nombre | Texto | Sí | Sí | Entre 2 y 100 caracteres. | RF-15 |
| unidad_medida | Texto (lista) | Sí | No | `kg`, `g`, `l`, `ml`, `unidad`. | RF-15 |
| stock_actual | Decimal | Sí | No | ≥ 0; por defecto 0. Valor redundante controlado (D-06). | RF-15 |
| stock_minimo | Decimal | Sí | No | ≥ 0; por defecto 0. Activa la alerta de stock bajo. | DISENO_FRONTEND §5 |
| activo | Booleano | Sí | No | Por defecto verdadero. | RF-15 |

Más `creado_en` y `actualizado_en`. Catálogo cargado en el seed (D-13).

### 2.13. `movimiento_inventario`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador del movimiento. | — |
| insumo_id | Entero (FK) | Sí | No | Insumo afectado. | RF-18 |
| tipo | Texto (lista) | Sí | No | `entrada`, `salida`, `ajuste`. | RF-18 |
| motivo | Texto (lista) | No | No | `merma`, `desperdicio`, `correccion`. Obligatorio si `tipo` = `ajuste`. | RF-17 |
| cantidad | Decimal | Sí | No | Distinta de 0. `entrada` > 0; `salida` < 0; `ajuste` puede ser positivo o negativo. | RF-16 a RF-18 |
| costo_unitario | Decimal | No | No | Costo de la capa PEPS afectada; ≥ 0. | RF-16, RF-19 |
| detalle_recepcion_id | Entero (FK) | No | No | Capa PEPS que el movimiento crea (entrada) o consume (salida o ajuste). Obligatorio en las entradas. | RF-16, RF-19 |
| detalle_pedido_id | Entero (FK) | No | No | Producto entregado que originó la salida. Obligatorio si `tipo` = `salida`. | RF-16, RF-18 |
| usuario_id | Entero (FK) | Sí | No | Responsable: el mesero que entregó (salida), el que registró la recepción (entrada) o el que solicitó el ajuste. | RF-18 |
| autorizado_por_id | Entero (FK) | No | No | Administrador que autorizó con su PIN. Obligatorio si `tipo` = `ajuste`. | RF-17 |
| observacion | Texto | No | No | Máx. 200 caracteres. | RF-17 |
| fecha_hora | Fecha y hora | Sí | No | Momento del movimiento. | RF-18 |

Registro inmutable: no se modifica ni se elimina. Una salida que consume dos capas PEPS genera **dos movimientos**, uno por capa (D-06).

### 2.14. `proveedor`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador del proveedor. | — |
| nombre | Texto | Sí | Sí | Razón social o nombre comercial; entre 3 y 120 caracteres. Único sin distinguir mayúsculas y minúsculas. | RF-19 |

Más `creado_en`. Se crea desde el formulario de recepción si todavía no existe.

### 2.15. `recepcion`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador de la recepción. | RF-19 |
| proveedor_id | Entero (FK) | Sí | No | Proveedor que entrega. | RF-19 |
| tipo_documento | Texto (lista) | Sí | No | `factura`, `remision`. | RF-19 |
| numero_documento | Texto | Sí | Sí* | Número del documento (máx. 30 caracteres). | RF-19, RF-20 |
| fecha_recepcion | Fecha | Sí | No | No puede ser posterior a la fecha actual. | RF-20 |
| usuario_id | Entero (FK) | Sí | No | Usuario que registró la recepción. | RF-19 |

Más `creado_en`. \* La combinación (`proveedor_id`, `tipo_documento`, `numero_documento`) no se repite, para evitar registrar dos veces la misma factura. El total no se guarda: es Σ(`cantidad` × `costo_unitario`) de sus detalles.

### 2.16. `detalle_recepcion`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador de la línea (y de la capa PEPS). | — |
| recepcion_id | Entero (FK) | Sí | Sí* | Recepción a la que pertenece. | RF-19 |
| insumo_id | Entero (FK) | Sí | Sí* | Insumo recibido. | RF-19 |
| cantidad | Decimal | Sí | No | Cantidad recibida en la unidad del insumo; > 0. | RF-19 |
| costo_unitario | Decimal | Sí | No | Costo por unidad de medida; ≥ 0. | RF-19 |
| cantidad_disponible | Decimal | Sí | No | Saldo de la capa PEPS; inicia igual a `cantidad`; ≥ 0. Puede superar `cantidad` solo por un ajuste positivo (D-21). | RF-16, D-06 |

\* Un insumo aparece una sola vez por recepción.

### 2.17. `turno_caja`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador del turno. | — |
| cajero_id | Entero (FK) | Sí | Sí* | Usuario que abre y cierra el turno (rol cajero o administrador). | RF-21, RF-22 |
| fecha | Fecha | Sí | Sí* | Fecha de la jornada. | RF-21 |
| turno | Texto (lista) | Sí | Sí* | `manana`, `tarde`, `noche`. | RF-21, Análisis §4.7 |
| fondo_inicial | Decimal | Sí | No | Efectivo con el que se abre la caja; ≥ 0. | Matriz (apertura de caja) |
| estado | Texto (lista) | Sí | No | `abierto`, `cuadrado`, `observado`, `conciliado`. Por defecto `abierto`. | RF-22, RF-23 |
| abierto_en | Fecha y hora | Sí | No | Momento de la apertura. | Matriz |
| cerrado_en | Fecha y hora | No | No | Momento del cierre ciego; desde aquí no se aceptan pagos en este turno. | RF-22 |
| conciliado_por_id | Entero (FK) | No | No | Administrador que aprobó o saldó la diferencia. | RF-23 |
| conciliado_en | Fecha y hora | No | No | Momento de la conciliación. | RF-23 |
| observacion_conciliacion | Texto | No | No | Explicación del administrador (máx. 300 caracteres). | RF-23 |

Más `actualizado_en`. \* Un cajero tiene un solo turno por fecha y turno, y solo un turno `abierto` a la vez.

### 2.18. `arqueo_caja`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| turno_caja_id | Entero (FK) | Sí | Sí* | Turno al que pertenece el arqueo. | RF-22 |
| metodo_pago | Texto (lista) | Sí | Sí* | `efectivo`, `tarjeta`, `transferencia_qr`. | RF-22 |
| monto_declarado | Decimal | Sí | No | Monto que contó el cajero **sin ver el esperado**; ≥ 0. | RF-22 |
| monto_esperado | Decimal | Sí | No | Monto según el sistema, calculado y congelado al momento del cierre; ≥ 0. Es Σ(`monto` + `propina`) de los pagos del turno con ese método; en `efectivo` se suma además el `fondo_inicial` (D-20). Nunca se muestra al cajero antes de declarar. | RF-22, RF-23 |

\* (`turno_caja_id`, `metodo_pago`) forma la clave primaria. La diferencia (`monto_declarado` − `monto_esperado`) se calcula: si alguna es distinta de 0, el turno queda `observado`; si todas son 0, queda `cuadrado`.

### 2.19. `reserva`

| Atributo | Tipo | Oblig. | Único | Regla o descripción | Req. |
|---|---|---|---|---|---|
| id | Entero | Sí | Sí | Identificador de la reserva. | RF-24 |
| nombre_cliente | Texto | Sí | No | Entre 3 y 100 caracteres. | RF-24 |
| telefono_cliente | Texto | Sí | No | Entre 7 y 15 caracteres: dígitos, espacios o guiones. | RF-24 |
| numero_personas | Entero | Sí | No | > 0; no debe superar la capacidad de la mesa asignada (lo valida el backend). | RF-24 |
| fecha | Fecha | Sí | No | No puede ser anterior a la fecha actual al registrar. | RF-24 |
| hora | Hora | Sí | No | Hora de llegada prevista (HH:MM). | RF-24 |
| mesa_id | Entero (FK) | No | No | Mesa asignada manualmente; puede asignarse después. | RF-25, Análisis §4.8 |
| estado | Texto (lista) | Sí | No | `confirmada`, `atendida` (check-in realizado), `no_show`, `cancelada` (el cliente avisó que no vendrá). Por defecto `confirmada`. `no_show` y `cancelada` liberan la mesa (D-22). | RF-24, RF-27, RF-28, RNF §2.3 |
| registrado_por_id | Entero (FK) | Sí | No | Usuario que registró la reserva (rol mesero o administrador). | RF-24 |
| checkin_en | Fecha y hora | No | No | Llegada del cliente; obligatorio si el estado es `atendida`. | RF-27 |

Más `creado_en` y `actualizado_en`.

### 2.20. Correspondencia formulario → atributo

Cada campo de los formularios del prototipo corresponde a un atributo. Las filas marcadas con **(nuevo)** son campos o formularios que se agregarán al prototipo en la Actividad 4, según las decisiones acordadas.

| Pantalla / formulario | Campo | Atributo |
|---|---|---|
| Inicio de sesión | Usuario | `usuario.username` |
| Inicio de sesión | Contraseña | se verifica contra `usuario.password_hash` |
| Inicio de sesión | Rol de prueba | No se guarda: solo existe en la simulación del prototipo |
| Nueva comanda | Mesa | `pedido.mesa_id` |
| Nueva comanda | Productos | `detalle_pedido.producto_id` (precio copiado a `precio_unitario`) |
| Nueva comanda | Cantidad − / + **(nuevo)** | `detalle_pedido.cantidad` |
| Nueva comanda | Observación por producto **(nuevo; reemplaza la observación general)** | `detalle_pedido.observacion` |
| Modificar pedido (PIN) **(nuevo)** | Productos, cantidades, observaciones | `detalle_pedido.*` |
| Modal de PIN | PIN | se verifica contra `usuario.pin_hash`; se registra en `auditoria.autorizado_por_id` |
| Mesas | Filtro por estado | `mesa.estado` |
| Mesas | Botones "Asignar mesa" y "Liberar mesa" | `mesa.estado` |
| Trasladar pedido **(nuevo)** | Mesa destino | `pedido.mesa_id` |
| Cocina (KDS) | Botón "Listo" | `detalle_pedido.estado`, `detalle_pedido.listo_en` |
| Pedidos | Botón "Entregar" **(movido desde Cocina)** | `detalle_pedido.estado`, `detalle_pedido.entregado_en` |
| Cobrar | Monto | `pago.monto` |
| Cobrar | Método | `pago.metodo` |
| Cobrar | N.º de referencia (POS) | `pago.referencia` |
| Cobrar | Propina **(nuevo)** | `pago.propina` |
| Cobrar | Productos a pagar (división por productos) **(nuevo)** | `pago_detalle.detalle_pedido_id` |
| Aplicar descuento (PIN) | Monto y motivo **(nuevo)** | `cuenta.descuento_monto`, `cuenta.descuento_motivo`, `cuenta.descuento_autorizado_por_id` |
| Apertura de caja **(nuevo)** | Turno | `turno_caja.turno` |
| Apertura de caja **(nuevo)** | Fondo inicial | `turno_caja.fondo_inicial` |
| Cierre de caja | Efectivo contado | `arqueo_caja.monto_declarado` (`metodo_pago` = `efectivo`) |
| Cierre de caja | Tarjetas / POS | `arqueo_caja.monto_declarado` (`metodo_pago` = `tarjeta`) |
| Cierre de caja | Transferencias / QR | `arqueo_caja.monto_declarado` (`metodo_pago` = `transferencia_qr`) |
| Conciliación (Administrador) **(nuevo)** | Observación | `turno_caja.observacion_conciliacion` |
| Ajuste de stock (PIN) **(nuevo)** | Insumo, motivo, cantidad, observación | `movimiento_inventario.insumo_id`, `motivo`, `cantidad`, `observacion` |
| Registrar recepción | Proveedor | `recepcion.proveedor_id` (o un `proveedor.nombre` nuevo) |
| Registrar recepción | Tipo de documento **(nuevo)** | `recepcion.tipo_documento` |
| Registrar recepción | N.º factura / remisión | `recepcion.numero_documento` |
| Registrar recepción | Fecha **(nuevo)** | `recepcion.fecha_recepcion` |
| Registrar recepción | Líneas: insumo, cantidad, costo **(nuevo)** | `detalle_recepcion.insumo_id`, `cantidad`, `costo_unitario` |
| Nueva reserva | Nombre del cliente | `reserva.nombre_cliente` |
| Nueva reserva | Teléfono | `reserva.telefono_cliente` |
| Nueva reserva | N.º de personas | `reserva.numero_personas` |
| Nueva reserva | Fecha | `reserva.fecha` |
| Nueva reserva | Hora | `reserva.hora` |
| Nueva reserva | Mesa (opcional) **(nuevo)** | `reserva.mesa_id` |
| Reservas | Botón "Check-in" | `reserva.estado`, `reserva.checkin_en`, `mesa.estado` |
| Reservas | Botón "Cancelar" **(nuevo)** | `reserva.estado` (`cancelada`), `mesa.estado` |
| Reservas | Botón "No Show" **(nuevo)** | `reserva.estado` (`no_show`), `mesa.estado` (D-30) |
| Crear usuario | Nombre completo | `usuario.nombre_completo` |
| Crear usuario | Nombre de usuario | `usuario.username` |
| Crear usuario | Rol | `usuario.rol_id` |
| Crear usuario | Contraseña temporal | `usuario.password_hash` |
| Crear usuario | PIN (solo administrador y cajero) **(nuevo)** | `usuario.pin_hash` |
| Editar usuario | Estado activo / inactivo | `usuario.activo` |
| Auditoría | Filtros por fecha, usuario y resultado | `auditoria.fecha_hora`, `usuario_id`, `resultado` |

---

## 3. Relaciones y cardinalidades

| N.º | Relación | Cardinalidad | Lectura | Req. |
|---|---|---|---|---|
| R-01 | `rol` – `usuario` | 1:N | Un rol agrupa cero o muchos usuarios; cada usuario tiene exactamente un rol. | RNF §2.2 |
| R-02 | `usuario` – `auditoria` (ejecuta) | 1:N | Un usuario ejecuta cero o muchos eventos; un evento lo ejecuta cero o un usuario. | RNF §2.3 |
| R-03 | `usuario` – `auditoria` (autoriza) | 1:N | Un usuario autoriza con PIN cero o muchos eventos. | RNF §2.3 |
| R-04 | `rol` – `auditoria` | 1:N | Cada evento guarda cero o un rol del ejecutor. | RNF §2.3 |
| R-05 | `mesa` – `pedido` | 1:N | Una mesa tiene cero o muchos pedidos en el tiempo (como máximo uno `abierto` a la vez); cada pedido está en exactamente una mesa. | RF-01, RF-06 |
| R-06 | `usuario` – `pedido` | 1:N | Un mesero registra cero o muchos pedidos. | RF-01, RF-02 |
| R-07 | `pedido` – `detalle_pedido` | 1:N | Un pedido tiene uno o muchos productos; cada línea pertenece a un pedido. | RF-01 |
| R-08 | `producto` – `detalle_pedido` | 1:N | Un producto aparece en cero o muchas líneas de pedido. | RF-01 |
| R-09 | `producto` – `insumo` | **N:M → `receta`** | Un producto usa cero o muchos insumos y un insumo se usa en cero o muchos productos. | RF-16 |
| R-10 | `pedido` – `cuenta` | 1:1 | Cada pedido tiene exactamente una cuenta y cada cuenta corresponde a un pedido. | RF-11 |
| R-11 | `usuario` – `cuenta` (autoriza descuento) | 1:N | Un administrador autoriza cero o muchos descuentos. | RF-11 |
| R-12 | `cuenta` – `pago` | 1:N | Una cuenta recibe cero o muchos pagos parciales; cada pago abona a una cuenta. | RF-12 |
| R-13 | `turno_caja` – `pago` | 1:N | Un turno registra cero o muchos pagos; cada pago pertenece a un turno. | RF-21 |
| R-14 | `pago` – `detalle_pedido` | 1:N (implementada con la entidad asociativa `pago_detalle`) | Un pago cubre cero o muchas líneas; cada línea se paga en cero o un pago. | RF-12, D-10 |
| R-15 | `usuario` – `turno_caja` (cajero) | 1:N | Un cajero abre cero o muchos turnos. | RF-21 |
| R-16 | `usuario` – `turno_caja` (concilia) | 1:N | Un administrador concilia cero o muchos turnos. | RF-23 |
| R-17 | `turno_caja` – `arqueo_caja` | 1:N | Un turno tiene cero (mientras está abierto) o tres arqueos (uno por método). | RF-22 |
| R-18 | `proveedor` – `recepcion` | 1:N | Un proveedor entrega cero o muchas recepciones. | RF-19 |
| R-19 | `usuario` – `recepcion` | 1:N | Un usuario registra cero o muchas recepciones. | RF-19 |
| R-20 | `recepcion` – `detalle_recepcion` | 1:N | Una recepción tiene uno o muchos insumos. | RF-19 |
| R-21 | `insumo` – `detalle_recepcion` | 1:N | Un insumo tiene cero o muchas capas de ingreso. | RF-19 |
| R-22 | `insumo` – `movimiento_inventario` | 1:N | Un insumo tiene cero o muchos movimientos. | RF-18 |
| R-23 | `detalle_recepcion` – `movimiento_inventario` | 1:N | Una capa PEPS tiene cero o muchos movimientos (su entrada y los consumos). | RF-16 |
| R-24 | `detalle_pedido` – `movimiento_inventario` | 1:N | La entrega de un producto genera cero o muchas salidas (una por insumo y capa). | RF-16 |
| R-25 | `usuario` – `movimiento_inventario` (responsable / autoriza) | 1:N | Un usuario es responsable de, o autoriza, cero o muchos movimientos. | RF-17, RF-18 |
| R-26 | `mesa` – `reserva` | 1:N | Una mesa tiene cero o muchas reservas; una reserva tiene cero o una mesa asignada. | RF-25, RF-26 |
| R-27 | `usuario` – `reserva` | 1:N | Un usuario registra cero o muchas reservas. | RF-24 |

**Relación N:M resuelta:** R-09 mediante `receta`, cuyo atributo `cantidad` pertenece al vínculo producto–insumo. R-14 es 1:N y usa `pago_detalle` como entidad asociativa por las razones de D-10. No quedan relaciones N:M sin entidad intermedia.

---

## 4. Diagrama entidad-relación

Para validarlo, pegar el bloque en [mermaid.live](https://mermaid.live) o verlo en VS Code con la extensión Markdown Preview Mermaid Support (Ctrl+Shift+V).

```mermaid
erDiagram
    rol ||--o{ usuario : agrupa
    usuario ||--o{ auditoria : ejecuta
    usuario |o--o{ auditoria : autoriza
    rol |o--o{ auditoria : "rol del evento"

    mesa ||--o{ pedido : "se atiende en"
    usuario ||--o{ pedido : registra
    pedido ||--|{ detalle_pedido : contiene
    producto ||--o{ detalle_pedido : "se pide en"
    producto ||--o{ receta : "se prepara con"
    insumo ||--o{ receta : "forma parte de"

    pedido ||--|| cuenta : "se cobra en"
    usuario |o--o{ cuenta : "autoriza descuento"
    cuenta ||--o{ pago : recibe
    turno_caja ||--o{ pago : registra
    pago ||--o{ pago_detalle : cubre
    detalle_pedido ||--o| pago_detalle : "se paga en"

    usuario ||--o{ turno_caja : abre
    usuario |o--o{ turno_caja : concilia
    turno_caja ||--o{ arqueo_caja : declara

    proveedor ||--o{ recepcion : entrega
    usuario ||--o{ recepcion : "registra recepcion"
    recepcion ||--|{ detalle_recepcion : incluye
    insumo ||--o{ detalle_recepcion : "ingresa en"

    insumo ||--o{ movimiento_inventario : registra
    detalle_recepcion |o--o{ movimiento_inventario : "capa PEPS"
    detalle_pedido |o--o{ movimiento_inventario : "origina salida"
    usuario ||--o{ movimiento_inventario : "responsable de"
    usuario |o--o{ movimiento_inventario : "autoriza ajuste"

    mesa |o--o{ reserva : "se asigna a"
    usuario ||--o{ reserva : "registra reserva"

    rol {
        int id PK
        string nombre UK
        string descripcion
    }
    usuario {
        int id PK
        int rol_id FK
        string nombre_completo
        string username UK
        string password_hash
        string pin_hash
        boolean activo
        int intentos_fallidos
        datetime bloqueado_hasta
        datetime creado_en
        datetime actualizado_en
    }
    auditoria {
        int id PK
        datetime fecha_hora
        int usuario_id FK
        int rol_id FK
        string operacion
        string entidad
        int registro_id
        string resultado
        int autorizado_por_id FK
        string detalle
    }
    mesa {
        int id PK
        int numero UK
        int capacidad
        string estado
        datetime creado_en
        datetime actualizado_en
    }
    producto {
        int id PK
        string nombre UK
        string categoria
        decimal precio
        boolean activo
        datetime creado_en
        datetime actualizado_en
    }
    receta {
        int producto_id PK, FK
        int insumo_id PK, FK
        decimal cantidad
    }
    pedido {
        int id PK
        int mesa_id FK
        int mesero_id FK
        string estado
        datetime enviado_en
        datetime cerrado_en
        datetime creado_en
        datetime actualizado_en
    }
    detalle_pedido {
        int id PK
        int pedido_id FK
        int producto_id FK
        int cantidad
        decimal precio_unitario
        string observacion
        string estado
        datetime enviado_en
        datetime listo_en
        datetime entregado_en
        datetime creado_en
        datetime actualizado_en
    }
    cuenta {
        int id PK
        int pedido_id FK, UK
        decimal tasa_impuesto
        decimal descuento_monto
        string descuento_motivo
        int descuento_autorizado_por_id FK
        string estado
        datetime pagada_en
        datetime creado_en
        datetime actualizado_en
    }
    pago {
        int id PK
        int cuenta_id FK
        int turno_caja_id FK
        string metodo
        decimal monto
        decimal propina
        string referencia
        datetime fecha_hora
    }
    pago_detalle {
        int pago_id PK, FK
        int detalle_pedido_id PK, FK, UK
    }
    insumo {
        int id PK
        string nombre UK
        string unidad_medida
        decimal stock_actual
        decimal stock_minimo
        boolean activo
        datetime creado_en
        datetime actualizado_en
    }
    movimiento_inventario {
        int id PK
        int insumo_id FK
        string tipo
        string motivo
        decimal cantidad
        decimal costo_unitario
        int detalle_recepcion_id FK
        int detalle_pedido_id FK
        int usuario_id FK
        int autorizado_por_id FK
        string observacion
        datetime fecha_hora
    }
    proveedor {
        int id PK
        string nombre UK
        datetime creado_en
    }
    recepcion {
        int id PK
        int proveedor_id FK
        string tipo_documento
        string numero_documento
        date fecha_recepcion
        int usuario_id FK
        datetime creado_en
    }
    detalle_recepcion {
        int id PK
        int recepcion_id FK
        int insumo_id FK
        decimal cantidad
        decimal costo_unitario
        decimal cantidad_disponible
    }
    turno_caja {
        int id PK
        int cajero_id FK
        date fecha
        string turno
        decimal fondo_inicial
        string estado
        datetime abierto_en
        datetime cerrado_en
        int conciliado_por_id FK
        datetime conciliado_en
        string observacion_conciliacion
        datetime actualizado_en
    }
    arqueo_caja {
        int turno_caja_id PK, FK
        string metodo_pago PK
        decimal monto_declarado
        decimal monto_esperado
    }
    reserva {
        int id PK
        string nombre_cliente
        string telefono_cliente
        int numero_personas
        date fecha
        time hora
        int mesa_id FK
        string estado
        int registrado_por_id FK
        datetime checkin_en
        datetime creado_en
        datetime actualizado_en
    }
```

---

## 5. Matriz CRUD proceso-entidad

**C** = crear, **R** = leer, **U** = actualizar, **D** = eliminar. Las entidades están en las filas y los procesos en las columnas, para que la tabla sea legible con 19 entidades.

| Entidad | Inicio de sesión | 1. Pedidos | 2. Mesas | 3. Preparación y entrega | 4. Cuentas y pagos | 5. Inventario | 6. Compras | 7. Cierre de caja | 8. Reservas | Gestión de usuarios | Consulta de auditoría |
|---|---|---|---|---|---|---|---|---|---|---|---|
| rol | R | | | | | | | | | R | |
| usuario | R U | R | | | R | R | R | R | | C R U | R |
| auditoria | C | C | C | C | C | C | C | C | C | C | R |
| mesa | | R U | R U | | U | | | | R U | | |
| producto | | R | | | | | | | | | |
| receta | | | | R | | | | | | | |
| pedido | | C R U | R U | R | R U | | | | | | |
| detalle_pedido | | C R U | | R U | R | R | | | | | |
| cuenta | | C | R | | R U | | | | | | |
| pago | | | | | C R | | | R | | | |
| pago_detalle | | | | | C R | | | | | | |
| insumo | | | | R U | | R U | R U | | | | |
| movimiento_inventario | | | | C | | C R | C | | | | |
| proveedor | | | | | | | C R | | | | |
| recepcion | | | | | | | C R | | | | |
| detalle_recepcion | | | | R U | | R U | C R | | | | |
| turno_caja | | | | | R | | | C R U | | | |
| arqueo_caja | | | | | | | | C R U | | | |
| reserva | | | R | | | | | | C R U | | |

**Notas de la matriz:**
- **Inicio de sesión:** lee el usuario y su rol; actualiza `intentos_fallidos` y `bloqueado_hasta`; registra el inicio y el cierre de sesión en auditoría.
- **1. Pedidos:** al registrar el primer pedido de una mesa se crea también su cuenta y la mesa pasa a `ocupada` (D-03). Lee `usuario` para validar el PIN en las modificaciones posteriores al envío.
- **2. Mesas:** el traslado actualiza `pedido.mesa_id` y el estado de las dos mesas. Lee las reservas para mostrar las mesas reservadas.
- **3. Preparación y entrega:** al marcar un producto como `entregado`, se lee su receta, se consumen las capas PEPS (`detalle_recepcion.cantidad_disponible`), se crean las salidas y se actualiza `insumo.stock_actual`, todo en una sola transacción (RNF-06).
- **4. Cuentas y pagos:** cuando el saldo llega a 0, se actualiza la cuenta (`pagada`), el pedido (`cerrado`) y la mesa (`libre`) en una sola transacción (D-03). Lee el turno de caja abierto del cajero.
- **5. Inventario:** el ajuste crea un movimiento, actualiza el stock y consume capas PEPS (ajuste negativo) o incrementa la capa más reciente (ajuste positivo, D-21).
- **6. Compras:** la recepción crea las capas PEPS, crea los movimientos de entrada y actualiza el stock.
- **7. Cierre de caja:** lee los pagos del turno para calcular y congelar el monto esperado.
- **8. Reservas:** el check-in, el No Show y la cancelación actualizan la reserva y la mesa; el cambio automático a `reservada` 2 horas antes también actualiza la mesa.
- **Catálogos sin proceso de creación** (`rol`, `mesa`, `producto`, `receta`, `insumo`): en la versión 1 se cargan desde `seed.sql`, porque ningún requisito funcional pide administrarlos desde la aplicación (D-13).
- **Columna D vacía:** ningún proceso elimina registros. Las bajas se manejan con estados (`anulado`, `activo = falso`) para conservar la trazabilidad que exige la auditoría (D-14).

**Verificación de las reglas de la matriz:**

| Regla | Resultado |
|---|---|
| Cada proceso opera sobre al menos una entidad | Cumple: los 8 procesos, más el inicio de sesión, la gestión de usuarios y la auditoría. |
| Cada entidad tiene al menos un proceso que la crea | Cumple, salvo los 5 catálogos cargados desde el seed (justificado en D-13). |
| Toda operación que modifica datos se registra en auditoría | Cumple: todos los procesos tienen **C** en `auditoria`. |

---

## 6. Decisiones de diseño y preguntas pendientes

### 6.1. Verificación de la tercera forma normal (3FN)

- **1FN:** todos los atributos son atómicos. Los montos de cierre por método de pago, que podrían haber sido columnas repetidas (`declarado_efectivo`, `declarado_tarjeta`, …), se separaron en `arqueo_caja`.
- **2FN:** las entidades con clave compuesta (`receta`, `pago_detalle`, `arqueo_caja`) no tienen atributos que dependan solo de una parte de la clave.
- **3FN:** no hay dependencias transitivas, con las excepciones justificadas de la tabla siguiente. Por ejemplo, el cajero de un pago no se guarda en `pago` porque se obtiene a través de `turno_caja`.

| Atributo | ¿Por qué parece redundante? | Justificación |
|---|---|---|
| `insumo.stock_actual` | Puede calcularse sumando `detalle_recepcion.cantidad_disponible`. | Excepción deliberada para la consulta rápida de existencias y las alertas (RNF-04, menos de 3 s). Se actualiza **solo** dentro de la misma transacción que modifica las capas PEPS. |
| `detalle_pedido.precio_unitario` | El precio está en `producto`. | No es redundante: es el precio **histórico** al momento del pedido. Si la carta cambia, la cuenta no debe cambiar (RF-11, "precios vigentes"). |
| `cuenta.tasa_impuesto` | Hoy siempre es 18 %. | No es redundante: conserva la tasa con la que se emitió cada cuenta si la tasa cambia en el futuro. |
| `arqueo_caja.monto_esperado` | Puede calcularse desde los pagos del turno. | Excepción deliberada: RF-22 exige **congelar** las operaciones del periodo al cerrar; el valor guardado es la evidencia de la conciliación. |
| `mesa.estado` | Podría deducirse de los pedidos y reservas. | El estado `reservada` depende de la hora (2 h antes) y el mapa de mesas se consulta constantemente (RNF-04). Se guarda y lo mantiene el backend. |
| `auditoria.rol_id` | Puede obtenerse desde `usuario.rol_id`. | No es redundante: guarda el rol **en el momento del evento** (RNF §2.3), aunque el rol del usuario cambie después. |

### 6.2. Decisiones de diseño acordadas

| ID | Decisión |
|---|---|
| D-01 | **Roles.** Se mantienen los 4 roles fijos: el Recepcionista o anfitrión opera con el rol `mesero` y el Encargado de almacén/compras con el rol `cocina_almacen`. Todo mesero puede registrar reservas y hacer check-in en la versión 1. |
| D-02 | **Entrega.** El estado `entregado` lo marca el mesero (o el administrador) desde la pantalla de Pedidos. Cocina solo marca `listo`. |
| D-03 | **Mesas y cuentas.** Al registrar el primer pedido de una mesa libre se crea su cuenta y la mesa pasa a `ocupada`. Cuando el saldo de la cuenta llega a 0, la cuenta pasa a `pagada`, el pedido a `cerrado` y la mesa a `libre`, en una sola transacción. El cajero no gestiona mesas manualmente; el mesero puede liberar a mano una mesa sin consumo. |
| D-04 | **Visibilidad de cuentas.** El mesero consulta las cuentas en modo de solo lectura; solo el cajero y el administrador registran pagos (matriz de autorización). |
| D-05 | **Estado del pedido.** `pedido.estado` representa el ciclo de vida (`abierto`, `cerrado`, `anulado`). El avance de preparación se guarda por producto en `detalle_pedido.estado`, y el estado general que muestra la interfaz se calcula: el estado menos avanzado entre sus productos no anulados. |
| D-06 | **PEPS sin lotes.** Cada `detalle_recepcion` es una capa de costo con `cantidad_disponible`. Las salidas consumen primero la capa más antigua y generan un movimiento por capa. No se registran números de lote ni fechas de vencimiento (Análisis §4.5). El seed incluye una recepción de "Inventario inicial" para que existan capas desde el comienzo. |
| D-07 | **Cliente.** No es una entidad: su nombre y teléfono se guardan en `reserva`. |
| D-08 | **PIN como autorización de un superior.** El usuario con la sesión inicia la acción y un usuario con autoridad (administrador o cajero, según la regla) ingresa **su** PIN. Se registran ambos: quien ejecuta (`usuario_id`) y quien autoriza (`autorizado_por_id`). Aplica a modificar o anular productos ya enviados (administrador o cajero), descuentos (solo administrador) y ajustes de inventario (solo administrador). |
| D-09 | **Totales calculados.** El total, el impuesto incluido y el saldo de la cuenta, y el total de una recepción, no se guardan: se calculan a partir de sus detalles. |
| D-10 | **División de cuenta.** *Por monto:* varios pagos parciales sin filas en `pago_detalle`. *Por productos:* el pago se asocia a líneas completas de `detalle_pedido` mediante `pago_detalle`; cada línea se paga una sola vez, por lo que la relación es 1:N. Se usa una entidad asociativa en lugar de una clave foránea `pago_id` en `detalle_pedido` por tres razones: (1) **separación de procesos:** cobrar no modifica las filas que gestiona cocina; (2) **sin columnas mayormente nulas:** la mayoría de pagos (cuenta completa o división por monto) no asocia productos, y la tabla solo tiene filas cuando se usa la división por productos; (3) **extensibilidad:** si en el futuro se permite pagar parte de una línea, basta con agregar `cantidad` a `pago_detalle` y quitar la restricción de unicidad, con lo que pasa a ser una N:M real sin rediseñar el esquema. |
| D-11 | **Impuesto.** IGV de **18 %**, con los precios de la carta **incluyendo** el impuesto, que se muestra desglosado en la cuenta. La tasa se guarda en cada cuenta. |
| D-12 | **Categorías de producto.** Son un atributo de lista (`entradas`, `fondos`, `bebidas`, `postres`), no una entidad. |
| D-13 | **Catálogos desde el seed.** `rol`, `mesa`, `producto`, `receta` e `insumo` se cargan en `seed.sql`; ningún requisito funcional de la versión 1 pide administrarlos desde la aplicación. `proveedor` sí se crea desde la recepción. |
| D-14 | **Sin eliminación física.** Ningún proceso elimina registros: se usan estados (`anulado`, `no_show`) o `activo = falso`. Las claves foráneas usarán `ON DELETE RESTRICT` en el modelo físico. |
| D-15 | **Stock insuficiente.** Si al marcar un producto como `entregado` no hay stock suficiente para su receta, la operación se **rechaza completa** (RNF-06): el producto no cambia de estado y no se descuenta nada. El backend responde con un error de conflicto (`STOCK_INSUFICIENTE`) y el administrador corrige el stock con un ajuste autorizado. |
| D-16 | **Sesión.** Se manejará con un token emitido por el backend (Laboratorio 5); la caducidad por 30 minutos de inactividad y el cierre de sesión se resuelven allí, sin una tabla de sesiones en esta etapa. |
| D-17 | **Catálogo de operaciones de auditoría.** `iniciar_sesion`, `cerrar_sesion`, `crear_pedido`, `modificar_pedido`, `anular_pedido`, `enviar_cocina`, `marcar_listo`, `marcar_entregado`, `asignar_mesa`, `trasladar_pedido`, `liberar_mesa`, `registrar_pago`, `aplicar_descuento`, `ajustar_inventario`, `registrar_recepcion`, `abrir_caja`, `cerrar_caja`, `conciliar_caja`, `crear_reserva`, `checkin_reserva`, `no_show_reserva`, `cancelar_reserva`, `crear_usuario`, `modificar_usuario`. |
| D-18 | **Pagos y turno de caja.** Un pago solo puede registrarse si quien lo registra tiene un turno de caja `abierto`; el pago queda asociado a ese turno para el cierre (RF-21). |
| D-19 | **Agregar productos (resuelve P-01).** Agregar un producto nuevo a un pedido abierto no requiere PIN: entra como `registrado` y se envía a cocina por separado. El PIN solo se exige para modificar o retirar productos que ya salieron del estado `registrado`. |
| D-20 | **Monto esperado del cierre (resuelve P-02).** Por cada método: Σ(`monto` + `propina`) de los pagos del turno; en `efectivo` se suma además el `fondo_inicial`. |
| D-21 | **Ajuste positivo de inventario (resuelve P-03).** Se suma a la capa PEPS más reciente del insumo y toma su costo unitario. Un ajuste negativo consume capas desde la más antigua, igual que una salida. |
| D-22 | **Cancelación de reservas (resuelve P-04).** Se agrega el estado `cancelada` para cuando el cliente avisa que no vendrá; libera la mesa igual que el No Show y se registra en auditoría (`cancelar_reserva`). |
| D-23 | **Referencia de pago (resuelve P-05).** Obligatoria para `tarjeta` y `transferencia_qr`; opcional en `efectivo`. |
| D-24 | **División por productos (resuelve P-06).** Se asignan líneas completas de `detalle_pedido`; para repartir una línea entre varias personas se usa la división por monto. |
| D-25 | **Referencia de pago única (Propuesta IA, confirmada por el equipo).** No se puede registrar dos veces la misma referencia con el mismo método de pago. Evita duplicar un voucher del POS o una transferencia y responde al caso "pago duplicado" (409) del contrato. |
| D-26 | **Modificación de productos enviados a cocina (aclara D-08).** La matriz indica "Mesero: No" porque el mesero no puede hacerlo **por sí solo**. El mesero (o el administrador o cajero) inicia la operación, pero solo se acepta si incluye el PIN válido de un administrador o cajero. Se registran quien ejecuta y quien autoriza. |
| D-27 | **PIN de los descuentos (aclara D-08).** Pueden aplicar un descuento el administrador y el cajero, pero el PIN debe ser siempre **de un administrador** (RF-11 prevalece sobre la matriz, que es menos específica). Un PIN de cajero se rechaza. |
| D-28 | **Consulta y división de cuentas (aclara D-04 y D-10).** El mesero solo consulta cuentas. La división no es una operación independiente: se concreta al registrar cada pago (por monto, o por productos con `pago_detalle`), que solo hacen el cajero y el administrador. Es una diferencia documentada respecto de la fila "Consultar y dividir cuentas" de la matriz. |
| D-29 | **Ajuste de inventario.** Solo el administrador lo ejecuta y lo confirma reingresando **su propio** PIN (RF-17). En ese caso `usuario_id` y `autorizado_por_id` son el mismo administrador. |
| D-30 | **No Show (RF-28).** Lo marca una tarea automática del backend a los 15 minutos de tolerancia. También puede marcarlo manualmente un mesero o el administrador, pero solo cuando ya pasaron los 15 minutos desde la hora de la reserva. En ambos casos se libera la mesa y se registra en auditoría (`no_show_reserva`). |
| D-31 | **Visibilidad del cierre ciego (RF-22, RF-23).** Mientras el turno está abierto, el cajero nunca ve el monto esperado. Después de declarar y cerrar, ve el estado resultante (`cuadrado` u `observado`) y la diferencia por método, porque los montos ya quedaron congelados. Lo mismo aplica a la sumatoria de pagos por método de RF-21: mientras el turno está abierto, el cajero consulta la lista de sus pagos, pero no los totales por método, porque revelarían el monto esperado. El administrador ve siempre el esperado, los totales y las diferencias. |
| D-32 | **Monto en la división por productos.** Cuando un pago se asocia a productos, su monto es la suma de esas líneas (`cantidad` × `precio_unitario`). Si la cuenta tiene descuento y esa suma supera el saldo, el pago se limita al saldo; así el descuento se refleja en el pago que cierra la cuenta y el saldo nunca queda negativo. |
| D-33 | **Cierre de la cuenta con productos pendientes.** No se acepta el pago que deja el saldo en 0 si el pedido tiene productos que no están `entregado` ni `anulado`. Evita cerrar un pedido mientras cocina todavía prepara algo, lo que dejaría productos sin poder entregarse ni descontar inventario. |
| D-34 | **Longitud mínima de la contraseña (Propuesta IA aprobada).** Toda contraseña nueva o restablecida tiene al menos 8 caracteres. Complementa el hash seguro de RNF-10. |
| D-35 | **Protección del administrador (Propuesta IA aprobada).** Un administrador no puede desactivarse ni quitarse el rol de administrador a sí mismo. Evita que el sistema quede sin nadie que pueda gestionar usuarios. |

### 6.3. Reglas que la base de datos no puede garantizar por completo

Se documentan para que el backend las valide en el Laboratorio 5:

1. Las transiciones de estado válidas de `detalle_pedido`, `mesa`, `reserva` y `turno_caja`.
2. Modificar o anular productos ya enviados a cocina exige un PIN válido de administrador o cajero; los descuentos y ajustes, de administrador. Agregar productos nuevos no lo exige (D-19).
3. El descuento PEPS atómico y el rechazo por stock insuficiente (D-15).
4. Que el monto de un pago no supere el saldo pendiente.
5. Que `pin_hash` exista para los usuarios con rol administrador o cajero.
6. El cambio automático de mesa a `reservada` 2 horas antes y el `no_show` a los 15 minutos de tolerancia (RF-26, RF-28).
7. Que el número de personas de una reserva no supere la capacidad de la mesa asignada.
8. Que un mesero solo consulte los pedidos de sus mesas (RF-02).
9. El bloqueo de 15 minutos tras 5 intentos fallidos de inicio de sesión.
10. Que el PIN de un descuento sea de un administrador (D-27) y que el de un ajuste sea del mismo administrador que lo ejecuta (D-29).
11. Que el No Show manual solo se acepte pasados 15 minutos de la hora de la reserva (D-30).
12. Que el monto esperado del cierre no se entregue al cajero antes de cerrar su turno (D-31).
13. El monto de los pagos por productos (D-32) y el rechazo del pago final si quedan productos pendientes (D-33).
14. La longitud mínima de 8 caracteres de la contraseña (D-34) y que un administrador no se desactive ni se quite el rol a sí mismo (D-35).

### 6.4. Preguntas resueltas

Las preguntas planteadas durante la revisión del modelo fueron respondidas por el equipo y se incorporaron como decisiones.

| ID | Pregunta | Decisión |
|---|---|---|
| P-01 | ¿Agregar un producto nuevo a un pedido ya enviado a cocina requiere PIN? | No (D-19). |
| P-02 | ¿El monto esperado del cierre incluye propinas y fondo inicial? | Sí (D-20). |
| P-03 | ¿Qué capa PEPS afecta un ajuste positivo? | La más reciente, con su costo (D-21). |
| P-04 | ¿Se agrega el estado `cancelada` a las reservas? | Sí (D-22). |
| P-05 | ¿La referencia es obligatoria en tarjeta y transferencia/QR? | Sí; opcional en efectivo (D-23). |
| P-06 | ¿Se puede pagar parte de una línea en la división por productos? | No en la versión 1; se usa la división por monto (D-24). |

No quedan preguntas pendientes.

---

## 7. Modelo físico

**Motor:** PostgreSQL 17 · **Scripts:** `database/schema.sql`, `database/seed.sql` y `database/pruebas_negativas.sql`.
Los scripts se probaron sobre una base vacía: `schema.sql` y `seed.sql` se ejecutan sin errores (también al ejecutarlos por segunda vez). Las evidencias de las pruebas negativas (`pruebas_negativas.sql`) se presentan en el informe del laboratorio.

### 7.1. Decisiones generales

| Aspecto | Decisión | Justificación |
|---|---|---|
| Identificadores | `INTEGER GENERATED ALWAYS AS IDENTITY` | Estándar SQL; a diferencia de `SERIAL`, impide insertar identificadores manuales por error. |
| Dinero | `NUMERIC(10,2)` | Exactitud decimal; `FLOAT` y `REAL` producen errores de redondeo. |
| Cantidades de insumo | `NUMERIC(10,3)` | Se manejan kg y litros con fracciones (0.080 kg de limón). |
| Costos unitarios PEPS | `NUMERIC(12,4)` | El costo por gramo o mililitro puede tener fracciones de céntimo. |
| Fechas y horas de registro | `TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP` | Guarda el instante con zona horaria. El servidor EC2 trabaja en UTC y el restaurante en Lima (UTC−5): con `TIMESTAMPTZ` la hora se muestra siempre correcta. |
| Fecha y hora de reserva | `DATE` + `TIME` | Son la fecha y la hora "de calendario" que dice el cliente, sin conversión de zona. |
| Listas de valores | `VARCHAR(n)` + `CHECK (... IN (...))` | Más fácil de modificar que un `ENUM` (agregar un valor no exige `ALTER TYPE`) y el error indica la restricción violada. |
| Enteros pequeños | `SMALLINT` | Número y capacidad de mesa, cantidad por línea, intentos fallidos y personas. |
| Eliminación | `ON DELETE RESTRICT` en todas las claves foráneas | D-14: ningún proceso elimina registros. Incluso las tablas de composición (`detalle_pedido`, `detalle_recepcion`, `arqueo_caja`, `pago_detalle`, `receta`), candidatas habituales a `CASCADE`, usan `RESTRICT` para que un borrado accidental no destruya historial auditado. `RESTRICT` se verifica de inmediato, a diferencia de `NO ACTION`, que lo difiere al final de la sentencia. |
| Timestamps automáticos | Trigger `fn_actualizar_timestamp()` | Mantiene `actualizado_en` sin depender del backend. |
| Tablas inmutables | Trigger `fn_bloquear_modificacion()` | `auditoria` y `movimiento_inventario` solo admiten inserción (RNF §2.3, RF-18). |

### 7.2. Tipos de datos por tabla

| Tabla | Columnas (tipo PostgreSQL) |
|---|---|
| `rol` | id `INTEGER` PK · nombre `VARCHAR(20)` · descripcion `VARCHAR(200)` |
| `usuario` | id `INTEGER` PK · rol_id `INTEGER` FK · nombre_completo `VARCHAR(100)` · username `VARCHAR(30)` · password_hash `VARCHAR(255)` · pin_hash `VARCHAR(255)` · activo `BOOLEAN` · intentos_fallidos `SMALLINT` · bloqueado_hasta `TIMESTAMPTZ` · creado_en, actualizado_en `TIMESTAMPTZ` |
| `auditoria` | id `INTEGER` PK · fecha_hora `TIMESTAMPTZ` · usuario_id, rol_id, autorizado_por_id `INTEGER` FK · operacion `VARCHAR(30)` · entidad `VARCHAR(30)` · registro_id `INTEGER` · resultado `VARCHAR(10)` · detalle `VARCHAR(300)` |
| `mesa` | id `INTEGER` PK · numero, capacidad `SMALLINT` · estado `VARCHAR(10)` · creado_en, actualizado_en `TIMESTAMPTZ` |
| `producto` | id `INTEGER` PK · nombre `VARCHAR(100)` · categoria `VARCHAR(10)` · precio `NUMERIC(10,2)` · activo `BOOLEAN` · creado_en, actualizado_en `TIMESTAMPTZ` |
| `insumo` | id `INTEGER` PK · nombre `VARCHAR(100)` · unidad_medida `VARCHAR(10)` · stock_actual, stock_minimo `NUMERIC(10,3)` · activo `BOOLEAN` · creado_en, actualizado_en `TIMESTAMPTZ` |
| `receta` | producto_id, insumo_id `INTEGER` PK/FK · cantidad `NUMERIC(10,3)` |
| `pedido` | id `INTEGER` PK · mesa_id, mesero_id `INTEGER` FK · estado `VARCHAR(10)` · enviado_en, cerrado_en, creado_en, actualizado_en `TIMESTAMPTZ` |
| `detalle_pedido` | id `INTEGER` PK · pedido_id, producto_id `INTEGER` FK · cantidad `SMALLINT` · precio_unitario `NUMERIC(10,2)` · observacion `VARCHAR(200)` · estado `VARCHAR(15)` · enviado_en, listo_en, entregado_en, creado_en, actualizado_en `TIMESTAMPTZ` |
| `cuenta` | id `INTEGER` PK · pedido_id `INTEGER` FK UNIQUE · tasa_impuesto `NUMERIC(5,2)` · descuento_monto `NUMERIC(10,2)` · descuento_motivo `VARCHAR(200)` · descuento_autorizado_por_id `INTEGER` FK · estado `VARCHAR(10)` · pagada_en, creado_en, actualizado_en `TIMESTAMPTZ` |
| `turno_caja` | id `INTEGER` PK · cajero_id, conciliado_por_id `INTEGER` FK · fecha `DATE` · turno `VARCHAR(10)` · fondo_inicial `NUMERIC(10,2)` · estado `VARCHAR(10)` · abierto_en, cerrado_en, conciliado_en, actualizado_en `TIMESTAMPTZ` · observacion_conciliacion `VARCHAR(300)` |
| `pago` | id `INTEGER` PK · cuenta_id, turno_caja_id `INTEGER` FK · metodo `VARCHAR(20)` · monto, propina `NUMERIC(10,2)` · referencia `VARCHAR(50)` · fecha_hora `TIMESTAMPTZ` |
| `pago_detalle` | pago_id `INTEGER` PK/FK · detalle_pedido_id `INTEGER` PK/FK UNIQUE |
| `arqueo_caja` | turno_caja_id `INTEGER` PK/FK · metodo_pago `VARCHAR(20)` PK · monto_declarado, monto_esperado `NUMERIC(10,2)` |
| `proveedor` | id `INTEGER` PK · nombre `VARCHAR(120)` · creado_en `TIMESTAMPTZ` |
| `recepcion` | id `INTEGER` PK · proveedor_id, usuario_id `INTEGER` FK · tipo_documento `VARCHAR(10)` · numero_documento `VARCHAR(30)` · fecha_recepcion `DATE` · creado_en `TIMESTAMPTZ` |
| `detalle_recepcion` | id `INTEGER` PK · recepcion_id, insumo_id `INTEGER` FK · cantidad, cantidad_disponible `NUMERIC(10,3)` · costo_unitario `NUMERIC(12,4)` |
| `movimiento_inventario` | id `INTEGER` PK · insumo_id, detalle_recepcion_id, detalle_pedido_id, usuario_id, autorizado_por_id `INTEGER` FK · tipo `VARCHAR(10)` · motivo `VARCHAR(15)` · cantidad `NUMERIC(10,3)` · costo_unitario `NUMERIC(12,4)` · observacion `VARCHAR(200)` · fecha_hora `TIMESTAMPTZ` |
| `reserva` | id `INTEGER` PK · nombre_cliente `VARCHAR(100)` · telefono_cliente `VARCHAR(15)` · numero_personas `SMALLINT` · fecha `DATE` · hora `TIME` · mesa_id, registrado_por_id `INTEGER` FK · estado `VARCHAR(10)` · checkin_en, creado_en, actualizado_en `TIMESTAMPTZ` |

### 7.3. Reglas de negocio convertidas en restricciones

| Regla de negocio | Restricción en PostgreSQL | Req. |
|---|---|---|
| La contraseña y el PIN nunca se guardan en texto plano | `CHECK (password_hash ~ '^(\$2[aby]\$\|\$argon2)')`: solo acepta hashes bcrypt o Argon2 | RNF-10 |
| El nombre de usuario no se repite y tiene formato válido | `UNIQUE` + `CHECK (username ~ '^[a-z0-9._]{3,30}$')` | RNF §2.1 |
| Una mesa tiene como máximo un pedido abierto | Índice único parcial `ux_pedido_abierto_por_mesa ... WHERE estado = 'abierto'` | RF-05, RF-06 |
| Solo se aceptan los estados definidos | `CHECK (estado IN (...))` en mesa, pedido, detalle_pedido, cuenta, turno_caja y reserva | RF-04, RF-08 a RF-10 |
| Los tiempos de un producto son coherentes con su estado | `ck_detalle_enviado`, `ck_detalle_listo`, `ck_detalle_entregado`, `ck_detalle_cronologia` | RF-08 a RF-10 |
| Cantidad pedida entre 1 y 99; precios mayores que cero | `CHECK` | RF-01, RF-11 |
| Una cuenta por pedido | `UNIQUE (pedido_id)` en `cuenta` | RF-11 |
| Todo descuento exige motivo y administrador que lo autorice | `ck_cuenta_descuento_autorizado` | RF-11 |
| El monto de un pago es mayor que cero; la propina no es negativa | `CHECK (monto > 0)`, `CHECK (propina >= 0)` | RF-12 |
| Tarjeta y transferencia exigen referencia | `ck_pago_referencia` | RF-13, D-23 |
| No se registra dos veces el mismo voucher | Índice único parcial `ux_pago_referencia (metodo, referencia)` | D-25 |
| Cada línea del pedido se paga una sola vez | `UNIQUE (detalle_pedido_id)` en `pago_detalle` | D-24 |
| Un cajero tiene un solo turno abierto y no repite turno en la misma fecha | Índice único parcial `ux_turno_abierto_por_cajero` + `UNIQUE (cajero_id, fecha, turno)` | RF-21 |
| Un turno abierto no tiene cierre; uno conciliado registra al administrador | `ck_turno_cierre`, `ck_turno_conciliado` | RF-22, RF-23 |
| El stock nunca es negativo | `CHECK (stock_actual >= 0)` y `CHECK (cantidad_disponible >= 0)` | RNF-06, D-15 |
| Cada tipo de movimiento lleva sus referencias obligatorias | `ck_movimiento_por_tipo` (entrada → capa; salida → capa y producto entregado; ajuste → motivo y administrador) | RF-16 a RF-18 |
| La misma factura de un proveedor no se registra dos veces | `UNIQUE (proveedor_id, tipo_documento, numero_documento)` | RF-19 |
| Una recepción no tiene fecha futura | `CHECK (fecha_recepcion <= CURRENT_DATE)` | RF-20 |
| Proveedor sin duplicados por mayúsculas | Índice único sobre `lower(nombre)` | RF-19 |
| Una mesa no tiene dos reservas confirmadas a la misma fecha y hora | Índice único parcial `ux_reserva_mesa_horario ... WHERE estado = 'confirmada'` | RF-24 |
| Una reserva atendida registra el check-in | `ck_reserva_checkin` | RF-27 |
| La auditoría y los movimientos no se modifican ni se eliminan | Triggers `tg_auditoria_inmutable` y `tg_movimiento_inmutable` | RNF §2.3, RF-18 |
| No se elimina un registro con dependencias | `ON DELETE RESTRICT` en todas las claves foráneas | D-14 |

### 7.4. Claves foráneas

Todas usan `ON DELETE RESTRICT` (justificación en 7.1).

| Tabla | Clave foránea → tabla referenciada |
|---|---|
| `usuario` | rol_id → rol |
| `auditoria` | usuario_id → usuario · rol_id → rol · autorizado_por_id → usuario |
| `receta` | producto_id → producto · insumo_id → insumo |
| `pedido` | mesa_id → mesa · mesero_id → usuario |
| `detalle_pedido` | pedido_id → pedido · producto_id → producto |
| `cuenta` | pedido_id → pedido · descuento_autorizado_por_id → usuario |
| `turno_caja` | cajero_id → usuario · conciliado_por_id → usuario |
| `pago` | cuenta_id → cuenta · turno_caja_id → turno_caja |
| `pago_detalle` | pago_id → pago · detalle_pedido_id → detalle_pedido |
| `arqueo_caja` | turno_caja_id → turno_caja |
| `recepcion` | proveedor_id → proveedor · usuario_id → usuario |
| `detalle_recepcion` | recepcion_id → recepcion · insumo_id → insumo |
| `movimiento_inventario` | insumo_id → insumo · detalle_recepcion_id → detalle_recepcion · detalle_pedido_id → detalle_pedido · usuario_id → usuario · autorizado_por_id → usuario |
| `reserva` | mesa_id → mesa · registrado_por_id → usuario |

### 7.5. Índices

PostgreSQL crea índices automáticamente para las claves primarias y las restricciones `UNIQUE`, pero **no para las claves foráneas**. Se agregan los siguientes para las búsquedas de los formularios:

| Índice | Tabla (columnas) | Tipo | Búsqueda que acelera |
|---|---|---|---|
| `ux_pedido_abierto_por_mesa` | pedido (mesa_id) WHERE estado = 'abierto' | Único parcial | Regla de un pedido abierto por mesa; buscar el pedido activo de una mesa |
| `ux_turno_abierto_por_cajero` | turno_caja (cajero_id) WHERE estado = 'abierto' | Único parcial | Regla de un turno abierto; obtener el turno del cajero al cobrar |
| `ux_pago_referencia` | pago (metodo, referencia) WHERE referencia IS NOT NULL | Único parcial | Evitar vouchers duplicados |
| `ux_reserva_mesa_horario` | reserva (mesa_id, fecha, hora) WHERE estado = 'confirmada' | Único parcial | Evitar reservas duplicadas |
| `ux_proveedor_nombre` | proveedor (lower(nombre)) | Único sobre expresión | Buscar proveedor al registrar una recepción |
| `ix_usuario_rol` | usuario (rol_id) | B-tree | Listado de usuarios por rol |
| `ix_auditoria_fecha`, `ix_auditoria_usuario` | auditoria (fecha_hora DESC), (usuario_id, fecha_hora DESC) | B-tree | Filtros de la pantalla de auditoría |
| `ix_receta_insumo` | receta (insumo_id) | B-tree | ¿Qué productos usan este insumo? |
| `ix_pedido_mesero_estado`, `ix_pedido_estado` | pedido (mesero_id, estado), (estado) | B-tree | "Mis pedidos" del mesero (RF-02) y filtros por estado |
| `ix_detalle_pedido_pedido`, `ix_detalle_pedido_producto` | detalle_pedido (pedido_id), (producto_id) | B-tree | Detalle de una comanda |
| `ix_detalle_pedido_kds` | detalle_pedido (estado, enviado_en) WHERE estado IN ('en_preparacion', 'listo') | Parcial | Pantalla de cocina (RNF-03: menos de 2 s) |
| `ix_pago_cuenta`, `ix_pago_turno` | pago (cuenta_id), (turno_caja_id) | B-tree | Saldo de una cuenta (RF-14) y sumatoria del turno (RF-21) |
| `ix_recepcion_proveedor`, `ix_recepcion_fecha` | recepcion (proveedor_id), (fecha_recepcion DESC) | B-tree | Consulta de recepciones por proveedor o fecha (RF-20) |
| `ix_detalle_recepcion_recep` | detalle_recepcion (recepcion_id) | B-tree | Detalle de una recepción |
| `ix_capa_peps` | detalle_recepcion (insumo_id, id) WHERE cantidad_disponible > 0 | Parcial | Capa PEPS más antigua con saldo (RF-16) |
| `ix_movimiento_insumo_fecha`, `ix_movimiento_detalle_ped` | movimiento_inventario (insumo_id, fecha_hora DESC), (detalle_pedido_id) | B-tree | Historial de un insumo (RF-18) |
| `ix_reserva_fecha_hora`, `ix_reserva_mesa` | reserva (fecha, hora), (mesa_id) | B-tree | Reservas del día y próximas (RF-25) |

### 7.6. Reglas que validará el backend (Laboratorio 5)

Estas reglas no pueden garantizarse por completo con restricciones, porque dependen de otras tablas, del rol del usuario o de la hora actual:

| N.º | Regla | Por qué no es una restricción |
|---|---|---|
| 1 | Transiciones de estado válidas (`registrado → en_preparacion → listo → entregado`, etc.) | Un `CHECK` ve solo la fila nueva, no el estado anterior. |
| 2 | PIN válido para modificar productos enviados (administrador o cajero), descuentos y ajustes (administrador) | El PIN se compara con un hash y depende del rol de otro usuario. |
| 3 | Descuento PEPS atómico al entregar y rechazo por stock insuficiente (`STOCK_INSUFICIENTE`) | Recorre recetas y capas de varias tablas en una transacción (RNF-06, D-15). La base sí impide que el stock quede negativo. |
| 4 | El monto de un pago no supera el saldo pendiente; al llegar a 0 se cierran cuenta, pedido y mesa | Requiere sumar los pagos y los detalles de otras tablas (D-03). |
| 5 | Las líneas de `pago_detalle` pertenecen al mismo pedido que la cuenta del pago | Compara datos de tres tablas. |
| 6 | `pin_hash` obligatorio para administrador y cajero | Depende del rol, que está en otra tabla. |
| 7 | Solo se registran pagos en el turno abierto del propio usuario | Depende del usuario autenticado. |
| 8 | Cálculo y congelamiento de `monto_esperado`; estado `cuadrado` u `observado` según la diferencia | Requiere sumar los pagos del turno (D-20). |
| 9 | Mesa en `reservada` 2 horas antes; `no_show` a los 15 minutos de tolerancia | Depende del paso del tiempo (tarea programada) (RF-26, RF-28). |
| 10 | La fecha de una reserva no es anterior a hoy al registrarla | Un `CHECK (fecha >= CURRENT_DATE)` dejaría de cumplirse al día siguiente y haría fallar la restauración de los backups (RNF-13). |
| 11 | El número de personas no supera la capacidad de la mesa | Compara con otra tabla. |
| 12 | Un mesero solo consulta los pedidos de sus mesas | Depende del usuario autenticado (RF-02, RNF-11). |
| 13 | Bloqueo de 15 minutos tras 5 intentos fallidos y caducidad de la sesión a los 30 minutos | Lógica de autenticación (RNF §2.1). |
| 14 | Solo se piden productos activos y su precio se copia a `precio_unitario` | Compara con otra tabla. |
| 15 | El PIN de un descuento pertenece a un administrador (D-27); el de un ajuste, al mismo administrador que lo ejecuta (D-29); el de una modificación de productos enviados, a un administrador o cajero (D-26) | El PIN se compara con un hash y depende del rol de otro usuario. |
| 16 | El No Show manual solo se acepta pasados 15 minutos de la hora de la reserva (D-30) | Depende de la hora actual. |
| 17 | El monto esperado del cierre y los totales por método no se entregan al cajero mientras su turno está abierto (D-31) | Es una regla de visibilidad de la API, no de almacenamiento. |
| 18 | Monto de un pago por productos y rechazo del pago final con productos pendientes (D-32, D-33) | Suma líneas y revisa estados de otra tabla. |
| 19 | Contraseña de 8 caracteres como mínimo (D-34) | La base solo recibe el hash: la longitud original ya no puede verificarse. |
| 20 | Un administrador no se desactiva ni se quita el rol a sí mismo (D-35) | Depende del usuario autenticado. |

### 7.7. Ajustes respecto del modelo lógico

| Ajuste | Motivo |
|---|---|
| `detalle_recepcion.cantidad_disponible` solo exige ≥ 0 (no ≤ `cantidad`) | Un ajuste positivo se suma a la capa más reciente (D-21) y puede dejarla por encima de lo recibido. |
| Índice único `ux_pago_referencia` (D-25, Propuesta IA confirmada) | Evita registrar dos veces el mismo voucher o transferencia. |
| Unicidad de `proveedor.nombre` sin distinguir mayúsculas | Evita duplicados como "Abarrotes Lima" y "ABARROTES LIMA". |
| Uso de `SMALLINT` en valores pequeños | Ahorro de espacio sin cambiar el significado. |

### 7.8. Datos de prueba (`seed.sql`)

Representan la jornada del 10/11/2026 hacia las 12:45. Todos los nombres son ficticios y las contraseñas y los PIN son hashes bcrypt.

| Tabla | Registros | Contenido |
|---|---|---|
| rol | 4 | Los 4 roles fijos (el enunciado pide 2 como mínimo; el proyecto tiene 4, D-01) |
| usuario | 6 | admin, cajero1, cajero2 (inactiva), mesero1, mesero2, cocina1 |
| mesa | 10 | 5 libres, 4 ocupadas (con pedido abierto) y 2 reservadas |
| producto / insumo / receta | 12 / 12 / 28 | Carta, ingredientes y escandallos (los postres no tienen receta) |
| pedido / detalle_pedido | 6 / 17 | 4 pedidos abiertos con productos en todos los estados y 2 cerrados |
| cuenta / pago / pago_detalle | 6 / 5 / 3 | Pago parcial, división por productos y pago con descuento y propina |
| turno_caja / arqueo_caja | 5 / 12 | Turnos cuadrados, observado, conciliado y uno abierto |
| proveedor / recepcion / detalle_recepcion | 5 / 5 / 23 | Incluye la carga de inventario inicial (D-06) |
| movimiento_inventario | 47 | 23 entradas, 23 salidas PEPS y 1 ajuste por merma |
| reserva | 7 | Confirmadas, atendida, no show y cancelada |
| auditoria | 20 | Eventos de éxito y de fallo, con y sin autorización por PIN |

El seed calcula al final el saldo de cada capa PEPS y el stock de cada insumo a partir de los movimientos, por lo que el stock siempre coincide con el historial. Limón y ají amarillo quedan bajo su stock mínimo, para probar la alerta.
