# Contrato de comunicación frontend-backend

**Proyecto:** RestaurantFlow – Sistema de Gestión de Restaurantes
**Documento:** Contrato de la API REST entre el frontend y el backend
**Versión:** 1.0
**Fecha:** Noviembre 2026

**Documentos de entrada:**
- REQUISITOS_FUNCIONALES.md (v2.1): RF-01 a RF-28
- REQUISITOS_NO_FUNCIONALES.md (v1.1): RNF-01 a RNF-13, §2 Ciberseguridad y §3 Matriz de autorización
- MODELO_DATOS.md (v1.3): entidades, atributos y decisiones D-01 a D-35
- DISENO_FRONTEND.md (v1.0) y prototipo navegable (`frontend/`)

**Especificación OpenAPI:** `docs/openapi.yaml` (OpenAPI 3.0.3) contiene los mismos endpoints en formato estándar, para revisarlos en Swagger Editor. Si este documento cambia, se debe regenerar.

**Alcance:** este documento define **qué** pide el frontend y **qué** responde el backend. No implementa el servidor. En la Actividad 4 de este laboratorio (Laboratorio 13) el contrato se simula con JSON Server; en el Laboratorio 5 lo implementa el backend real sin cambiar las pantallas.

---

## 1. Convenciones generales

### 1.1. URL base

| Entorno | URL base | Uso |
|---|---|---|
| API simulada | `http://localhost:3000` | Laboratorio 13, Actividad 4 (JSON Server) |
| Backend real | `https://<dominio>/api` | Laboratorio 5 (EC2, INFRAESTRUCTURA.md) |

La URL base se define **en un solo archivo de configuración** del frontend. Ninguna pantalla escribe la dirección completa.

### 1.2. Rutas

- Recursos en **plural**, en **minúsculas** y **sin verbos**: `/pedidos`, `/reservas`. Los nombres de varias palabras van en kebab-case: `/detalles-pedido`, `/turnos-caja`, `/movimientos-inventario`.
- Excepción: `/auditoria` se mantiene en singular, como en el enunciado, porque es un sustantivo colectivo (el registro de auditoría).
- **Cambios de estado** (enviar a cocina, marcar listo, entregar, check-in, cancelar, liberar mesa): se hacen con `PATCH` sobre el recurso, enviando el nuevo `estado`. El backend valida la transición (MODELO_DATOS §2.8) y responde `409 TRANSICION_INVALIDA` si no corresponde.
- **Acciones que afectan a varios registros a la vez** se modelan como un recurso sustantivo que se crea con `POST`, para que la operación sea atómica:
  - `POST /pedidos/{id}/envios-cocina`: un envío pasa a cocina todas las líneas `registrado` del pedido.
  - `POST /turnos-caja/{id}/arqueos`: el cierre ciego crea los tres arqueos y cierra el turno.
  - `POST /ajustes-inventario`: un ajuste puede generar varios movimientos PEPS.
- No existe `DELETE` en ningún recurso (D-14). Las bajas se hacen con estados (`anulado`, `cancelada`) o con `activo: false`.

### 1.3. Formato de los datos

| Dato | Formato | Ejemplo |
|---|---|---|
| Cuerpo de peticiones y respuestas | JSON, UTF-8 (`Content-Type: application/json`) | — |
| Nombres de campos | `snake_case`, **idénticos** a los atributos de MODELO_DATOS.md | `mesa_id`, `precio_unitario` |
| Identificadores | **Opacos**: el frontend los trata como texto y nunca calcula, ordena ni convierte con ellos. El backend real usa enteros de PostgreSQL; la API simulada (JSON Server 1.0) usa texto no numérico, como indica el laboratorio. | Backend: `"id": 15` · Simulada: `"id": "ped-15"` |
| Dinero | Número con 2 decimales, nunca texto | `"monto": 45.50` |
| Cantidades de insumo | Número con hasta 3 decimales | `"cantidad": 0.080` |
| Fecha | `AAAA-MM-DD` | `"fecha": "2026-11-20"` |
| Hora | `HH:MM` (24 h) | `"hora": "19:30"` |
| Fecha y hora de registro | ISO 8601 con zona horaria | `"creado_en": "2026-11-10T12:45:00-05:00"` |
| Valores de lista | Minúsculas sin tildes, como en el modelo | `"estado": "en_preparacion"` |

### 1.4. Respuestas exitosas

| Operación | Código | Cuerpo |
|---|---|---|
| Consulta de un registro | `200 OK` | El objeto |
| Consulta de una lista | `200 OK` | Un arreglo de objetos (vacío `[]` si no hay resultados; nunca 404) |
| Creación | `201 Created` | El objeto creado, con su `id` |
| Modificación o cambio de estado | `200 OK` | El objeto actualizado |
| Cierre de sesión | `200 OK` | `{ "mensaje": "Sesión cerrada" }` |

Las respuestas pueden incluir **datos de lectura** que no son atributos de la tabla:
- **Calculados** por el servidor (D-09): `total`, `impuesto_incluido`, `saldo`, `estado_preparacion`, `diferencia`, `bajo_minimo`.
- **Descriptivos** de registros relacionados, para que la pantalla no haga peticiones adicionales: `mesa_numero`, `producto_nombre`, `mesero_nombre`, `autorizado_por_nombre`.

El frontend **nunca** envía estos campos. Si los envía, el backend los ignora.

### 1.5. Filtros y paginación

- Los filtros se envían como parámetros de consulta: `GET /reservas?fecha=2026-11-20&estado=confirmada`.
- Para filtrar por varios valores se repite el parámetro: `?estado=en_preparacion&estado=listo`.
- Los rangos de fecha usan `desde` y `hasta` (inclusive).
- Solo `GET /auditoria` se pagina, con `?pagina=1&limite=50` (es la única tabla que crece sin límite). El total de registros se devuelve en el encabezado `X-Total-Count`.
- En la API simulada (Laboratorio 13, Actividad 4), la capa de servicios del frontend traduce estos parámetros a la sintaxis de JSON Server 1.0 (`_page`, `_per_page`, `campo:gte`, `campo:lte`). Las pantallas siempre usan los nombres de este contrato.

### 1.6. Autenticación

1. El usuario inicia sesión con `POST /auth/login` (usuario y contraseña).
2. El backend devuelve un **token** y los datos públicos del usuario y su rol.
3. El frontend guarda el token **en memoria o en `sessionStorage`**, nunca en el código ni en `localStorage`, y lo envía en todas las demás peticiones:

```
Authorization: Bearer <token>
```

4. La sesión caduca tras **30 minutos de inactividad** (RNF §2.1). Cada petición válida renueva el plazo. Al vencer, el backend responde `401 SESION_EXPIRADA` y el frontend vuelve al inicio de sesión.
5. Tras **5 intentos fallidos**, la cuenta se bloquea **15 minutos** (`401 CUENTA_BLOQUEADA`).
6. `POST /auth/logout` invalida el token en el servidor.

En producción toda la comunicación usa HTTPS (RNF-10).

### 1.7. Autorización

- **El servidor** verifica el rol en **cada** endpoint, según la matriz de autorización (RNF §3) y las decisiones D-26 a D-31. Ocultar un botón en el frontend es solo comodidad, no seguridad (RNF-11).
- Rol sin permiso: `403 ACCESO_DENEGADO`.
- Algunos endpoints restringen además **qué registros** se ven:
  - El mesero solo ve sus pedidos y las cuentas de sus pedidos (RF-02).
  - El cajero solo ve sus propios turnos de caja.
  El backend filtra según el usuario del token; no depende de un parámetro enviado por el frontend.

### 1.8. Datos que el frontend NO envía

El backend los obtiene del token o los calcula. Si el frontend los envía, se ignoran:

| Dato | Origen |
|---|---|
| `mesero_id`, `usuario_id`, `registrado_por_id`, `cajero_id` | Usuario del token |
| `turno_caja_id` de un pago | Turno `abierto` del usuario del token (D-18) |
| `autorizado_por_id`, `descuento_autorizado_por_id`, `conciliado_por_id` | Usuario dueño del PIN, o el administrador del token en la conciliación |
| `precio_unitario` | Precio vigente del producto (D-09) |
| `fecha` del turno de caja, `fecha_hora` y `creado_en` | Reloj del servidor |
| `monto_esperado`, `cantidad_disponible`, `stock_actual` | Calculados por el servidor |

### 1.9. Autorización con PIN

Las operaciones que exigen PIN lo reciben en el cuerpo de la misma petición, en el campo `"pin"` (texto de 4 a 6 dígitos). Así la autorización y la operación son una sola transacción.

| Operación | Quién la ejecuta | De quién debe ser el PIN | Decisión |
|---|---|---|---|
| Modificar o anular productos ya enviados a cocina | Mesero, cajero o administrador | Administrador o cajero | D-08, D-26 |
| Anular un pedido con productos enviados | Mesero, cajero o administrador | Administrador o cajero | D-08, D-26 |
| Aplicar descuento | Cajero o administrador | **Administrador** | RF-11, D-27 |
| Ajuste de inventario | Administrador | El **mismo** administrador | RF-17, D-29 |

- El PIN se compara con `usuario.pin_hash` de un usuario **activo**. Nunca se guarda ni se devuelve, ni siquiera en auditoría.
- PIN incorrecto: `403 PIN_INVALIDO`. PIN correcto pero de un rol sin autoridad: `403 PIN_SIN_AUTORIDAD`. Ambos casos se registran en auditoría con resultado `fallo`.
- La respuesta incluye `autorizado_por_id` y `autorizado_por_nombre`.

### 1.10. Datos sensibles

- **Ninguna** respuesta incluye `password_hash`, `pin_hash`, `intentos_fallidos` ni el token de otro usuario.
- `password` y `pin` solo viajan en peticiones (inicio de sesión, crear o editar usuario, operaciones con PIN) y nunca se registran en auditoría ni en los logs (RNF §2.3).
- No se reciben datos de tarjetas: solo el número de referencia del POS externo (RF-13).

---

## 2. Formato de errores

### 2.1. Estructura única

Todos los endpoints devuelven los errores con esta misma estructura:

```json
{
  "error": {
    "codigo": "RESERVA_CONFLICTO",
    "mensaje": "La mesa 4 ya tiene una reserva confirmada el 2026-11-20 a las 19:30.",
    "detalles": [
      { "campo": "hora", "mensaje": "Horario no disponible para la mesa seleccionada" }
    ]
  }
}
```

| Campo | Descripción |
|---|---|
| `codigo` | Identificador fijo en MAYÚSCULAS_CON_GUION_BAJO. El frontend decide qué hacer según este valor, nunca según el texto. |
| `mensaje` | Texto en español, comprensible para el usuario, listo para mostrarse en pantalla. |
| `detalles` | Arreglo con un elemento por campo inválido (`campo`, `mensaje`). Puede estar vacío `[]`. |

Un error `500` nunca expone trazas, consultas SQL ni nombres de tablas.

### 2.2. Códigos de estado

| Código | Significado | Cuándo se usa en RestaurantFlow |
|---|---|---|
| 400 Bad Request | Datos inválidos | Falta un campo obligatorio, formato incorrecto o valor fuera de rango. |
| 401 Unauthorized | No autenticado | Credenciales incorrectas, cuenta bloqueada, token ausente o vencido. |
| 403 Forbidden | Sin permiso | El rol no puede ejecutar la operación, o el PIN es inválido o sin autoridad. |
| 404 Not Found | No existe | El registro del `{id}` de la ruta, o uno referenciado en el cuerpo, no existe. |
| 409 Conflict | Regla de negocio | La operación es válida en formato pero contradice el estado actual (mesa ocupada, stock insuficiente, pago duplicado…). |
| 500 Internal Server Error | Error del servidor | Falla no controlada. |

### 2.3. Catálogo de códigos de error

| HTTP | `codigo` | Situación | Endpoints |
|---|---|---|---|
| 400 | `VALIDACION` | Uno o más campos inválidos (se listan en `detalles`) | Todos los `POST` y `PATCH` |
| 401 | `CREDENCIALES_INVALIDAS` | Usuario o contraseña incorrectos; mismo mensaje si el usuario no existe o está inactivo, para no revelar cuáles existen | `POST /auth/login` |
| 401 | `CUENTA_BLOQUEADA` | 5 intentos fallidos; `detalles` indica `bloqueado_hasta` | `POST /auth/login` |
| 401 | `SESION_EXPIRADA` | Token ausente, inválido o vencido por inactividad | Todos excepto el login |
| 403 | `ACCESO_DENEGADO` | El rol no tiene permiso, o el registro no pertenece al usuario | Todos excepto el login |
| 403 | `PIN_INVALIDO` | El PIN no corresponde a ningún usuario activo | Operaciones con PIN |
| 403 | `PIN_SIN_AUTORIDAD` | El PIN es válido, pero su dueño no tiene el rol requerido | Operaciones con PIN |
| 404 | `NO_ENCONTRADO` | El registro no existe (`mensaje` indica cuál) | Rutas con `{id}` y referencias del cuerpo |
| 409 | `TRANSICION_INVALIDA` | El cambio de estado no está permitido desde el estado actual | `PATCH` con `estado` |
| 409 | `MESA_NO_DISPONIBLE` | La mesa no está `libre` (asignar, abrir pedido o trasladar) | `PATCH /mesas/{id}`, `POST /pedidos`, `PATCH /pedidos/{id}` |
| 409 | `MESA_RESERVADA` | La mesa está `reservada`: primero se hace el check-in de la reserva | `PATCH /mesas/{id}`, `POST /pedidos` |
| 409 | `MESA_CON_PEDIDO` | La mesa ya tiene un pedido abierto, o no se puede liberar porque lo tiene | `POST /pedidos`, `PATCH /mesas/{id}` |
| 409 | `PRODUCTO_INACTIVO` | El producto no está disponible en la carta | `POST /pedidos`, `POST /pedidos/{id}/detalles` |
| 409 | `PEDIDO_NO_ABIERTO` | El pedido está `cerrado` o `anulado` | Endpoints de pedidos y detalles |
| 409 | `SIN_PRODUCTOS_POR_ENVIAR` | El pedido no tiene productos en estado `registrado` | `POST /pedidos/{id}/envios-cocina` |
| 409 | `PEDIDO_CON_ENTREGAS` | No se puede anular: hay productos entregados o pagos registrados | `PATCH /pedidos/{id}` |
| 409 | `STOCK_INSUFICIENTE` | No hay stock para la receta (entrega) o para el ajuste negativo; `detalles` lista los insumos | `PATCH /detalles-pedido/{id}`, `POST /ajustes-inventario` |
| 409 | `CUENTA_NO_ABIERTA` | La cuenta ya está `pagada` o `anulada` | `PATCH /cuentas/{id}`, `POST /pagos` |
| 409 | `DESCUENTO_EXCEDE_SALDO` | El descuento supera el saldo pendiente | `PATCH /cuentas/{id}` |
| 409 | `TURNO_NO_ABIERTO` | El usuario no tiene un turno de caja abierto (D-18), o el turno ya fue cerrado | `POST /pagos`, `POST /turnos-caja/{id}/arqueos` |
| 409 | `MONTO_EXCEDE_SALDO` | El monto del pago supera el saldo pendiente | `POST /pagos` |
| 409 | `MONTO_NO_COINCIDE` | En la división por productos, el monto no es la suma de las líneas (D-32) | `POST /pagos` |
| 409 | `LINEA_NO_PAGABLE` | La línea no pertenece al pedido de la cuenta, está anulada o ya fue pagada | `POST /pagos` |
| 409 | `PAGO_DUPLICADO` | Ya existe un pago con el mismo método y referencia (D-25) | `POST /pagos` |
| 409 | `PRODUCTOS_PENDIENTES` | El pago dejaría el saldo en 0, pero hay productos sin entregar (D-33) | `POST /pagos` |
| 409 | `TURNO_YA_ABIERTO` | El cajero ya tiene un turno abierto | `POST /turnos-caja` |
| 409 | `TURNO_DUPLICADO` | El cajero ya registró ese turno en la fecha | `POST /turnos-caja` |
| 409 | `PROVEEDOR_DUPLICADO` | Ya existe un proveedor con ese nombre (sin distinguir mayúsculas) | `POST /proveedores` |
| 409 | `DOCUMENTO_DUPLICADO` | El proveedor ya tiene registrado ese documento | `POST /recepciones` |
| 409 | `RESERVA_CONFLICTO` | La mesa ya tiene una reserva confirmada en esa fecha y hora | `POST /reservas`, `PATCH /reservas/{id}` |
| 409 | `CAPACIDAD_EXCEDIDA` | El número de personas supera la capacidad de la mesa | `POST /reservas`, `PATCH /reservas/{id}` |
| 409 | `RESERVA_SIN_MESA` | El check-in exige una mesa asignada | `PATCH /reservas/{id}` |
| 409 | `TOLERANCIA_NO_CUMPLIDA` | Aún no pasaron 15 minutos desde la hora de la reserva (D-30) | `PATCH /reservas/{id}` |
| 409 | `USUARIO_DUPLICADO` | El nombre de usuario ya existe | `POST /usuarios` |
| 409 | `OPERACION_NO_PERMITIDA` | El administrador intenta desactivarse o quitarse el rol a sí mismo (D-35) | `PATCH /usuarios/{id}` |
| 500 | `ERROR_INTERNO` | Falla no controlada | Todos |

### 2.4. Cómo muestra los errores el frontend

| Código | Comportamiento en la pantalla |
|---|---|
| 400 | Marca cada campo de `detalles` debajo del control correspondiente. |
| 401 | Borra el token y vuelve al inicio de sesión con el `mensaje`. |
| 403 | Muestra el `mensaje`. Con `PIN_INVALIDO` o `PIN_SIN_AUTORIDAD`, mantiene abierto el modal de PIN para reintentar. |
| 404, 409 | Muestra el `mensaje` en una alerta y recarga los datos de la pantalla, porque otro usuario pudo cambiarlos. |
| 500 o sin conexión | Muestra "No se pudo conectar con el servidor. Intente nuevamente." sin romper la página. |

---

## 3. Tabla resumen de endpoints

**Roles:** Adm = Administrador · Caj = Cajero · Mes = Mesero · Coc = Cocina/Almacén · (propios) = solo sus registros. Los errores `401` (sesión), `403` (rol) y `500` aplican a todos los endpoints con sesión y no se repiten en la tabla.

| N.º | Proceso / formulario | Acción | Método | Endpoint | Datos enviados | Respuesta | Errores específicos | Roles |
|---|---|---|---|---|---|---|---|---|
| E-01 | Inicio de sesión | Ingresar | POST | `/auth/login` | username, password | 200 + token y usuario | 400, 401 | Público |
| E-02 | Barra superior | Cerrar sesión | POST | `/auth/logout` | — | 200 + mensaje | 401 | Todos |
| E-03 | Usuarios | Listar roles (formulario) | GET | `/roles` | — | 200 + lista | — | Adm |
| E-04 | Usuarios | Listar | GET | `/usuarios?rol_id=&activo=` | — | 200 + lista | — | Adm |
| E-05 | Usuarios | Crear | POST | `/usuarios` | nombre_completo, username, rol_id, password, pin | 201 + usuario | 400, 404, 409 | Adm |
| E-06 | Usuarios | Editar / activar / desactivar | PATCH | `/usuarios/{id}` | nombre_completo, rol_id, activo, password, pin (todos opcionales) | 200 + usuario | 400, 404, 409 | Adm |
| E-07 | 2. Mesas | Listar con filtro | GET | `/mesas?estado=` | — | 200 + lista | — | Adm, Mes |
| E-08 | 2. Mesas | Asignar mesa | PATCH | `/mesas/{id}` | estado = "ocupada" | 200 + mesa | 404, 409 | Adm, Mes |
| E-09 | 2. Mesas | Liberar mesa | PATCH | `/mesas/{id}` | estado = "libre" | 200 + mesa | 404, 409 | Adm, Mes |
| E-10 | 1. Pedidos | Listar productos de la carta | GET | `/productos?categoria=&activo=true` | — | 200 + lista | — | Adm, Mes |
| E-11 | 1. Pedidos | Listar pedidos | GET | `/pedidos?estado=&mesa_id=` | — | 200 + lista | — | Adm, Caj, Mes (propios) |
| E-12 | 1. Pedidos | Ver detalle | GET | `/pedidos/{id}` | — | 200 + pedido con detalles | 404 | Adm, Caj, Mes (propios) |
| E-13 | 1. Nueva comanda | Registrar pedido | POST | `/pedidos` | mesa_id, detalles[producto_id, cantidad, observacion] | 201 + pedido | 400, 404, 409 | Adm, Mes |
| E-14 | 1. Pedidos | Agregar producto | POST | `/pedidos/{id}/detalles` | producto_id, cantidad, observacion | 201 + detalle | 400, 404, 409 | Adm, Mes (propios) |
| E-15 | 1. Pedidos | Modificar producto (sin enviar) | PATCH | `/detalles-pedido/{id}` | cantidad, observacion | 200 + detalle | 400, 404, 409 | Adm, Mes (propios) |
| E-16 | 1. Modificar pedido (PIN) | Modificar producto enviado | PATCH | `/detalles-pedido/{id}` | cantidad, observacion, pin | 200 + detalle | 400, 403, 404, 409 | Adm, Caj, Mes (con PIN de Adm o Caj) |
| E-17 | 1. Pedidos | Anular producto | PATCH | `/detalles-pedido/{id}` | estado = "anulado", pin (si ya fue enviado) | 200 + detalle | 403, 404, 409 | Adm, Mes; enviado: Adm, Caj, Mes con PIN |
| E-18 | 1. Pedidos | Enviar a cocina | POST | `/pedidos/{id}/envios-cocina` | — | 201 + envío | 404, 409 | Adm, Mes (propios) |
| E-19 | 2. Trasladar pedido | Trasladar a otra mesa | PATCH | `/pedidos/{id}` | mesa_id | 200 + pedido | 400, 404, 409 | Adm, Mes (propios) |
| E-20 | 1. Pedidos | Anular pedido | PATCH | `/pedidos/{id}` | estado = "anulado", motivo, pin (si hay envíos) | 200 + pedido | 400, 403, 404, 409 | Adm, Mes; con envíos: Adm, Caj, Mes con PIN |
| E-21 | 3. Cocina (KDS) | Ver productos pendientes | GET | `/detalles-pedido?estado=en_preparacion&estado=listo` | — | 200 + lista | — | Adm, Mes, Coc |
| E-22 | 3. Cocina (KDS) | Marcar listo | PATCH | `/detalles-pedido/{id}` | estado = "listo" | 200 + detalle | 404, 409 | Adm, Coc |
| E-23 | 3. Pedidos | Marcar entregado (descuento PEPS) | PATCH | `/detalles-pedido/{id}` | estado = "entregado" | 200 + detalle | 404, 409 | Adm, Mes (propios) |
| E-24 | 4. Cuentas | Listar cuentas | GET | `/cuentas?estado=` | — | 200 + lista | — | Adm, Caj, Mes (propios, lectura) |
| E-25 | 4. Cuentas | Ver cuenta (total, pagos, saldo) | GET | `/cuentas/{id}` | — | 200 + cuenta | 404 | Adm, Caj, Mes (propios, lectura) |
| E-26 | 4. Aplicar descuento (PIN) | Aplicar descuento | PATCH | `/cuentas/{id}` | descuento_monto, descuento_motivo, pin | 200 + cuenta | 400, 403, 404, 409 | Adm, Caj (PIN de Adm) |
| E-27 | 4. Cobrar | Registrar pago (completo, por monto o por productos) | POST | `/pagos` | cuenta_id, metodo, monto, propina, referencia, detalle_pedido_ids | 201 + pago y cuenta | 400, 404, 409 | Adm, Caj |
| E-28 | 5. Inventario | Listar insumos y alertas | GET | `/insumos?bajo_minimo=&activo=` | — | 200 + lista | — | Adm, Coc |
| E-29 | 5. Inventario | Historial de movimientos | GET | `/movimientos-inventario?insumo_id=&tipo=&desde=&hasta=` | — | 200 + lista | — | Adm, Coc |
| E-30 | 5. Ajuste de stock (PIN) | Registrar ajuste | POST | `/ajustes-inventario` | insumo_id, cantidad, motivo, observacion, pin | 201 + ajuste | 400, 403, 404, 409 | Adm (su propio PIN) |
| E-31 | 6. Compras | Buscar proveedores | GET | `/proveedores?nombre=` | — | 200 + lista | — | Adm, Coc |
| E-32 | 6. Registrar recepción | Crear proveedor nuevo | POST | `/proveedores` | nombre | 201 + proveedor | 400, 409 | Adm, Coc |
| E-33 | 6. Compras | Listar recepciones | GET | `/recepciones?proveedor_id=&numero_documento=&desde=&hasta=` | — | 200 + lista | — | Adm, Coc |
| E-34 | 6. Compras | Ver recepción | GET | `/recepciones/{id}` | — | 200 + recepción con detalles | 404 | Adm, Coc |
| E-35 | 6. Registrar recepción | Registrar ingreso de mercancía | POST | `/recepciones` | proveedor_id, tipo_documento, numero_documento, fecha_recepcion, detalles[insumo_id, cantidad, costo_unitario] | 201 + recepción | 400, 404, 409 | Adm, Coc |
| E-36 | 7. Caja | Listar turnos | GET | `/turnos-caja?estado=&fecha=&cajero_id=` | — | 200 + lista | — | Adm, Caj (propios) |
| E-37 | 7. Caja | Ver turno (pagos y arqueos) | GET | `/turnos-caja/{id}` | — | 200 + turno | 404 | Adm, Caj (propios) |
| E-38 | 7. Apertura de caja | Abrir turno | POST | `/turnos-caja` | turno, fondo_inicial | 201 + turno | 400, 409 | Adm, Caj |
| E-39 | 7. Cierre de caja | Cierre ciego | POST | `/turnos-caja/{id}/arqueos` | arqueos[metodo_pago, monto_declarado] × 3 | 201 + turno cerrado | 400, 404, 409 | Adm, Caj (propios) |
| E-40 | 7. Conciliación | Conciliar turno observado | PATCH | `/turnos-caja/{id}` | estado = "conciliado", observacion_conciliacion | 200 + turno | 400, 404, 409 | Adm |
| E-41 | 8. Reservas | Listar del día y próximas | GET | `/reservas?fecha=&desde=&estado=` | — | 200 + lista | — | Adm, Mes |
| E-42 | 8. Nueva reserva | Registrar | POST | `/reservas` | nombre_cliente, telefono_cliente, numero_personas, fecha, hora, mesa_id | 201 + reserva | 400, 404, 409 | Adm, Mes |
| E-43 | 8. Reservas | Asignar o cambiar mesa | PATCH | `/reservas/{id}` | mesa_id | 200 + reserva | 400, 404, 409 | Adm, Mes |
| E-44 | 8. Reservas | Check-in | PATCH | `/reservas/{id}` | estado = "atendida" | 200 + reserva | 404, 409 | Adm, Mes |
| E-45 | 8. Reservas | Cancelar | PATCH | `/reservas/{id}` | estado = "cancelada" | 200 + reserva | 404, 409 | Adm, Mes |
| E-46 | 8. Reservas | Marcar No Show | PATCH | `/reservas/{id}` | estado = "no_show" | 200 + reserva | 404, 409 | Adm, Mes |
| E-47 | Auditoría | Consultar | GET | `/auditoria?desde=&hasta=&usuario_id=&operacion=&resultado=&pagina=&limite=` | — | 200 + lista | 400 | Adm |

**Cobertura de los 8 procesos:** 1. Pedidos (E-10 a E-20) · 2. Mesas (E-07 a E-09, E-19) · 3. Preparación y entrega (E-21 a E-23) · 4. Cuentas y pagos (E-24 a E-27) · 5. Inventario (E-28 a E-30) · 6. Compras (E-31 a E-35) · 7. Cierre de caja (E-36 a E-40) · 8. Reservas (E-41 a E-46). Además: sesión (E-01, E-02), usuarios (E-03 a E-06) y auditoría (E-47).

**Dashboard:** no tiene endpoint propio. Sus indicadores se arman con endpoints existentes y respetan los permisos de cada rol: mesas libres (E-07), pedidos activos (E-11 con `estado=abierto`), stock bajo (E-28 con `bajo_minimo=true`) y reservas de hoy (E-41 con `fecha=` hoy). Cada rol ve solo las tarjetas de los endpoints que puede consultar.

**Procesos automáticos sin endpoint** (los ejecuta el backend y se registran en auditoría):
- El descuento PEPS al entregar se hace dentro de E-23 (RF-16).
- El cierre de cuenta, pedido y mesa cuando el saldo llega a 0 se hace dentro de E-27 (D-03).
- El cambio de mesa a `reservada` 2 horas antes (RF-26) y el `no_show` a los 15 minutos (RF-28, D-30) los hace una tarea programada.

---

## 4. Detalle por endpoint

En cada endpoint se indican los errores propios. Los errores comunes de la sección 2 (`401 SESION_EXPIRADA`, `403 ACCESO_DENEGADO`, `500 ERROR_INTERNO`) aplican siempre.

### 4.1. Sesión

#### E-01 · `POST /auth/login` · Público · RNF §2.1

```json
{ "username": "cajero1", "password": "••••••••" }
```

**200 OK**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "expira_en": "2026-11-10T13:15:00-05:00",
  "usuario": {
    "id": 2,
    "nombre_completo": "Luis Mendoza",
    "username": "cajero1",
    "rol": { "id": 2, "nombre": "cajero" }
  }
}
```

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Falta el usuario o la contraseña |
| 401 `CREDENCIALES_INVALIDAS` | Datos incorrectos, usuario inexistente o inactivo. Cada fallo suma un intento. |
| 401 `CUENTA_BLOQUEADA` | 5 intentos fallidos; `detalles: [{ "campo": "bloqueado_hasta", "mensaje": "2026-11-10T13:00:00-05:00" }]` |

Auditoría: `iniciar_sesion` con resultado `exito` o `fallo`. Si el usuario no existe, se registra con `usuario_id` nulo.

#### E-02 · `POST /auth/logout` · Todos los roles

Sin cuerpo. **200 OK** `{ "mensaje": "Sesión cerrada" }`. El token queda invalidado. Auditoría: `cerrar_sesion`.

### 4.2. Usuarios y roles

#### E-03 · `GET /roles` · Adm
**200 OK** `[ { "id": 1, "nombre": "administrador", "descripcion": "..." }, ... ]`. Alimenta el selector de rol del formulario de usuario.

#### E-04 · `GET /usuarios?rol_id=&activo=` · Adm
**200 OK**
```json
[
  {
    "id": 4, "nombre_completo": "Carla Ruiz", "username": "mesero1",
    "rol_id": 3, "rol_nombre": "mesero", "activo": true,
    "tiene_pin": false, "bloqueado_hasta": null,
    "creado_en": "2026-11-01T08:15:00-05:00"
  }
]
```
`tiene_pin` indica si el usuario tiene PIN configurado, sin revelar el valor.

#### E-05 · `POST /usuarios` · Adm
```json
{
  "nombre_completo": "Rosa Quispe",
  "username": "cajero3",
  "rol_id": 2,
  "password": "Temporal#2026",
  "pin": "4321"
}
```
**201 Created**: el usuario con el formato de E-04, sin `password` ni `pin`.

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Formato de `username` inválido; contraseña con menos de 8 caracteres; `pin` faltante para los roles administrador o cajero, o con formato distinto de 4 a 6 dígitos |
| 404 `NO_ENCONTRADO` | `rol_id` no existe |
| 409 `USUARIO_DUPLICADO` | El `username` ya existe |

Auditoría: `crear_usuario`.

#### E-06 · `PATCH /usuarios/{id}` · Adm
Todos los campos son opcionales: `nombre_completo`, `rol_id`, `activo`, `password` (restablecer), `pin`.
```json
{ "activo": false }
```
**200 OK**: el usuario actualizado.

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Se cambia el rol a administrador o cajero y el usuario no tiene PIN ni se envía uno |
| 404 `NO_ENCONTRADO` | El usuario o el rol no existen |
| 409 `OPERACION_NO_PERMITIDA` | El administrador intenta desactivarse o quitarse el rol de administrador a sí mismo (D-35, evita que el sistema se quede sin administrador) |

Al restablecer la contraseña también se ponen en 0 los intentos fallidos y se quita el bloqueo. Auditoría: `modificar_usuario`.

### 4.3. Mesas (proceso 2)

#### E-07 · `GET /mesas?estado=` · Adm, Mes · RF-04
**200 OK**
```json
[
  { "id": 2, "numero": 2, "capacidad": 4, "estado": "ocupada", "pedido_abierto_id": 1, "reserva_proxima": null },
  { "id": 4, "numero": 4, "capacidad": 4, "estado": "reservada", "pedido_abierto_id": null,
    "reserva_proxima": { "id": 1, "hora": "14:00", "nombre_cliente": "Familia Ríos" } }
]
```

#### E-08 · `PATCH /mesas/{id}` (asignar) · Adm, Mes · RF-05
`{ "estado": "ocupada" }`. Sienta a un grupo **antes** de tomar la comanda. **200 OK**: la mesa.

| Error | Cuándo |
|---|---|
| 404 `NO_ENCONTRADO` | La mesa no existe |
| 409 `MESA_NO_DISPONIBLE` | La mesa no está `libre` |
| 409 `MESA_RESERVADA` | Está `reservada`: se usa el check-in de la reserva (E-44) |

Auditoría: `asignar_mesa`.

#### E-09 · `PATCH /mesas/{id}` (liberar) · Adm, Mes · RF-07, D-03
`{ "estado": "libre" }`. Libera manualmente una mesa ocupada **sin consumo**. Cuando hay consumo, la mesa se libera sola al pagarse la cuenta (E-27). **200 OK**: la mesa.

| Error | Cuándo |
|---|---|
| 409 `MESA_CON_PEDIDO` | La mesa tiene un pedido abierto |
| 409 `TRANSICION_INVALIDA` | Se intenta poner `reservada` manualmente (solo lo hace el sistema, RF-26) |

Auditoría: `liberar_mesa`.

### 4.4. Pedidos (proceso 1)

#### E-10 · `GET /productos?categoria=&activo=true` · Adm, Mes · RF-01
**200 OK** `[ { "id": 2, "nombre": "Lomo Saltado", "categoria": "fondos", "precio": 36.00, "activo": true } ]`. Catálogo de solo lectura (D-13).

#### E-11 · `GET /pedidos?estado=&mesa_id=` · Adm, Caj, Mes (propios) · RF-02
**200 OK**
```json
[
  {
    "id": 1, "mesa_id": 2, "mesa_numero": 2,
    "mesero_id": 4, "mesero_nombre": "Carla Ruiz",
    "estado": "abierto", "estado_preparacion": "en_preparacion",
    "total": 100.00, "enviado_en": "2026-11-10T12:20:00-05:00",
    "creado_en": "2026-11-10T12:15:00-05:00"
  }
]
```
`estado_preparacion` es el estado menos avanzado entre sus productos no anulados (D-05). Al mesero, el backend solo le devuelve sus pedidos.

#### E-12 · `GET /pedidos/{id}` · Adm, Caj, Mes (propios) · RF-02
**200 OK**: el pedido de E-11 más `cuenta_id` y `detalles`:
```json
"detalles": [
  {
    "id": 1, "producto_id": 1, "producto_nombre": "Ceviche Clásico",
    "cantidad": 2, "precio_unitario": 28.00, "observacion": "Poco ají",
    "estado": "entregado",
    "enviado_en": "2026-11-10T12:20:00-05:00",
    "listo_en": "2026-11-10T12:32:00-05:00",
    "entregado_en": "2026-11-10T12:35:00-05:00"
  }
]
```
404 `NO_ENCONTRADO`. Un mesero que consulta un pedido ajeno recibe 403 `ACCESO_DENEGADO`.

#### E-13 · `POST /pedidos` · Adm, Mes · RF-01, D-03
```json
{
  "mesa_id": 3,
  "detalles": [
    { "producto_id": 2, "cantidad": 2, "observacion": "Término medio" },
    { "producto_id": 6, "cantidad": 2, "observacion": null }
  ]
}
```
**201 Created**: el pedido en el formato de E-12, con estado `abierto`, sus líneas en `registrado` y su `cuenta_id`.

Efectos, en una sola transacción: se crea el pedido con `mesero_id` igual al usuario del token, se copia el precio vigente de cada producto, se crea la cuenta con tasa de 18 % (D-11) y la mesa pasa a `ocupada` si estaba libre.

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Sin productos; cantidad fuera de 1 a 99; observación de más de 200 caracteres |
| 404 `NO_ENCONTRADO` | La mesa o un producto no existen |
| 409 `MESA_CON_PEDIDO` | La mesa ya tiene un pedido abierto (RF-05) |
| 409 `MESA_RESERVADA` | La mesa está reservada: primero el check-in |
| 409 `PRODUCTO_INACTIVO` | Un producto no está disponible |

Auditoría: `crear_pedido`.

#### E-14 · `POST /pedidos/{id}/detalles` · Adm, Mes (propios) · RF-03, D-19
`{ "producto_id": 8, "cantidad": 1, "observacion": null }`. Se acepta **sin PIN** aunque el pedido ya tenga productos enviados: la línea nueva entra como `registrado` y se envía a cocina por separado (D-19). **201 Created**: el detalle.

Errores: 400 `VALIDACION`, 404 `NO_ENCONTRADO`, 409 `PEDIDO_NO_ABIERTO`, 409 `PRODUCTO_INACTIVO`. Auditoría: `modificar_pedido`.

#### E-15, E-16, E-17 · `PATCH /detalles-pedido/{id}` (modificar o anular) · RF-03, D-08, D-26

| Caso | Cuerpo | Roles | ¿PIN? |
|---|---|---|---|
| E-15: línea en `registrado` | `{ "cantidad": 3, "observacion": "Sin cebolla" }` | Adm, Mes (propios) | No |
| E-16: línea en `en_preparacion` o `listo` | `{ "cantidad": 1, "observacion": "...", "pin": "5678" }` | Adm, Caj, Mes (propios) | Sí, de Adm o Caj |
| E-17: anular línea | `{ "estado": "anulado" }`, más `"pin"` si la línea ya fue enviada | Igual que E-15 o E-16, según el estado | Solo si fue enviada |

**200 OK**: el detalle actualizado; si se usó PIN, incluye `autorizado_por_id` y `autorizado_por_nombre`.

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Cantidad fuera de 1 a 99; falta el PIN cuando la línea ya fue enviada |
| 403 `PIN_INVALIDO` / `PIN_SIN_AUTORIDAD` | PIN incorrecto o de un rol sin autoridad (D-26) |
| 409 `TRANSICION_INVALIDA` | La línea está `entregado` o ya `anulado` |
| 409 `PEDIDO_NO_ABIERTO` | El pedido está cerrado o anulado |

Auditoría: `modificar_pedido` o `anular_pedido`, con `autorizado_por_id` cuando hubo PIN. Un PIN fallido se registra con resultado `fallo`.

#### E-18 · `POST /pedidos/{id}/envios-cocina` · Adm, Mes (propios) · RF-08
Sin cuerpo. Pasa **todas** las líneas `registrado` del pedido a `en_preparacion` y les asigna `enviado_en`. Si es el primer envío, también lo asigna al pedido.

**201 Created**
```json
{ "pedido_id": 1, "enviado_en": "2026-11-10T12:50:00-05:00", "detalles_enviados": [16, 17] }
```

Errores: 404 `NO_ENCONTRADO`, 409 `PEDIDO_NO_ABIERTO`, 409 `SIN_PRODUCTOS_POR_ENVIAR`. Auditoría: `enviar_cocina`.

#### E-19 · `PATCH /pedidos/{id}` (trasladar) · Adm, Mes (propios) · RF-06
`{ "mesa_id": 7 }`. En una transacción, el pedido cambia de mesa, la mesa de origen pasa a `libre` y la de destino a `ocupada`. **200 OK**: el pedido.

Errores: 400 `VALIDACION` (destino igual al origen), 404 `NO_ENCONTRADO`, 409 `PEDIDO_NO_ABIERTO`, 409 `MESA_NO_DISPONIBLE` (el destino no está libre, RF-06), 409 `MESA_RESERVADA`. Auditoría: `trasladar_pedido`.

#### E-20 · `PATCH /pedidos/{id}` (anular) · RF-03, D-26
```json
{ "estado": "anulado", "motivo": "El cliente se retiró", "pin": "5678" }
```
- Sin productos enviados: Adm o Mes (propios), sin PIN.
- Con productos enviados: Adm, Caj o Mes, con PIN de Adm o Caj.

Efectos: todas las líneas no entregadas pasan a `anulado`, la cuenta pasa a `anulada` y la mesa a `libre`. El `motivo` (obligatorio, de 3 a 200 caracteres) se guarda en `auditoria.detalle`. **200 OK**: el pedido.

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Falta el motivo, o falta el PIN cuando hay productos enviados |
| 403 `PIN_INVALIDO` / `PIN_SIN_AUTORIDAD` | PIN incorrecto o sin autoridad |
| 409 `PEDIDO_CON_ENTREGAS` | Hay productos entregados (ya descontaron inventario) o pagos registrados |
| 409 `PEDIDO_NO_ABIERTO` | El pedido ya está cerrado o anulado |

Auditoría: `anular_pedido`.

### 4.5. Preparación y entrega (proceso 3)

#### E-21 · `GET /detalles-pedido?estado=en_preparacion&estado=listo` · Adm, Mes, Coc · RF-02, RF-08
**200 OK**, ordenado por `enviado_en` (el más antiguo primero):
```json
[
  {
    "id": 3, "pedido_id": 1, "mesa_numero": 2, "mesero_nombre": "Carla Ruiz",
    "producto_nombre": "Lomo Saltado", "cantidad": 1, "observacion": "Término medio",
    "estado": "en_preparacion", "enviado_en": "2026-11-10T12:20:00-05:00"
  }
]
```
El mesero recibe solo los productos de sus pedidos; cocina y el administrador reciben todos. El temporizador se calcula en el frontend a partir de `enviado_en`. La pantalla se actualiza consultando cada 10 segundos (RNF-03, menos de 2 s por consulta).

#### E-22 · `PATCH /detalles-pedido/{id}` (listo) · Adm, Coc · RF-09
`{ "estado": "listo" }`. Solo se acepta desde `en_preparacion`; asigna `listo_en`. **200 OK**: el detalle.

Errores: 404 `NO_ENCONTRADO`, 409 `TRANSICION_INVALIDA`. Auditoría: `marcar_listo`.

#### E-23 · `PATCH /detalles-pedido/{id}` (entregado) · Adm, Mes (propios) · RF-10, RF-16, D-02, D-15
`{ "estado": "entregado" }`. Solo se acepta desde `listo`.

En **una sola transacción** (RNF-06): asigna `entregado_en`, recorre la receta del producto, consume las capas PEPS más antiguas, crea un movimiento de salida por capa y actualiza `stock_actual`. Si falta stock de cualquier insumo, **no se aplica nada**.

**200 OK**: el detalle.

**409 `STOCK_INSUFICIENTE`**
```json
{
  "error": {
    "codigo": "STOCK_INSUFICIENTE",
    "mensaje": "No hay stock suficiente para entregar 'Ceviche Clásico'. Solicite un ajuste de inventario al administrador.",
    "detalles": [
      { "campo": "Limón", "mensaje": "Requerido 0.160 kg, disponible 0.100 kg" }
    ]
  }
}
```

Otros errores: 404 `NO_ENCONTRADO`, 409 `TRANSICION_INVALIDA`. Auditoría: `marcar_entregado` (`fallo` cuando hay stock insuficiente).

### 4.6. Cuentas y pagos (proceso 4)

#### E-24 · `GET /cuentas?estado=` · Adm, Caj, Mes (propios, solo lectura) · RF-11, RF-14, D-04, D-28
**200 OK** `[ { "id": 1, "pedido_id": 1, "mesa_numero": 2, "estado": "abierta", "total": 100.00, "saldo": 60.00 } ]`

#### E-25 · `GET /cuentas/{id}` · Adm, Caj, Mes (propios, solo lectura) · RF-11, RF-14
**200 OK**
```json
{
  "id": 1, "pedido_id": 1, "mesa_numero": 2, "estado": "abierta",
  "tasa_impuesto": 18.00,
  "subtotal_productos": 100.00,
  "descuento_monto": 0.00, "descuento_motivo": null,
  "descuento_autorizado_por_id": null, "descuento_autorizado_por_nombre": null,
  "total": 100.00,
  "subtotal_sin_impuesto": 84.75,
  "impuesto_incluido": 15.25,
  "total_pagado": 40.00,
  "total_propinas": 4.00,
  "saldo": 60.00,
  "detalles": [
    { "id": 1, "producto_nombre": "Ceviche Clásico", "cantidad": 2, "precio_unitario": 28.00,
      "importe": 56.00, "estado": "entregado", "pago_id": 2 }
  ],
  "pagos": [
    { "id": 2, "metodo": "efectivo", "monto": 40.00, "propina": 4.00, "referencia": null,
      "fecha_hora": "2026-11-10T12:40:00-05:00", "cajero_nombre": "Luis Mendoza", "detalle_pedido_ids": [1] }
  ]
}
```

Cálculos del servidor (D-09, D-11):
- `subtotal_productos` = Σ importes de las líneas no anuladas.
- `total` = `subtotal_productos` − `descuento_monto`.
- `impuesto_incluido` = `total` × 18 / 118.
- `saldo` = `total` − `total_pagado`.
- La propina no afecta el saldo.

En cada línea, `pago_id` es el pago que la cubrió en una división por productos, o `null`.

#### E-26 · `PATCH /cuentas/{id}` (descuento) · Adm, Caj · RF-11, D-27
```json
{ "descuento_monto": 10.00, "descuento_motivo": "Cliente frecuente", "pin": "1234" }
```
El PIN debe ser **de un administrador**. **200 OK**: la cuenta de E-25 con el descuento aplicado y `descuento_autorizado_por_nombre`.

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Monto ≤ 0; motivo faltante o de más de 200 caracteres; PIN faltante |
| 403 `PIN_INVALIDO` | PIN incorrecto |
| 403 `PIN_SIN_AUTORIDAD` | El PIN es de un cajero (RF-11 exige administrador) |
| 409 `CUENTA_NO_ABIERTA` | La cuenta está pagada o anulada |
| 409 `DESCUENTO_EXCEDE_SALDO` | El descuento es mayor que el saldo pendiente |

Auditoría: `aplicar_descuento`, con `autorizado_por_id`.

#### E-27 · `POST /pagos` · Adm, Caj · RF-12, RF-13, D-10, D-18, D-23 a D-25, D-32, D-33

**Pago por monto** (total o parcial):
```json
{ "cuenta_id": 1, "metodo": "tarjeta", "monto": 60.00, "propina": 6.00, "referencia": "POS-778812" }
```

**Pago por productos** (división por productos):
```json
{ "cuenta_id": 1, "metodo": "efectivo", "monto": 44.00, "propina": 0.00, "referencia": null,
  "detalle_pedido_ids": [3, 4] }
```

Reglas que valida el backend:
- `turno_caja_id` es el turno abierto del usuario del token (D-18).
- `referencia` es obligatoria en `tarjeta` y `transferencia_qr` (D-23) y no se repite por método (D-25).
- `monto` ≤ saldo.
- Con `detalle_pedido_ids`: las líneas pertenecen al pedido de la cuenta, no están anuladas ni pagadas, y `monto` = mínimo entre la suma de las líneas y el saldo (D-24, D-32).
- Si el pago deja el saldo en 0, no puede haber productos pendientes de entrega (D-33).

**201 Created**
```json
{
  "pago": { "id": 6, "cuenta_id": 1, "metodo": "tarjeta", "monto": 60.00, "propina": 6.00,
            "referencia": "POS-778812", "fecha_hora": "2026-11-10T13:05:00-05:00", "detalle_pedido_ids": [] },
  "cuenta": { "id": 1, "estado": "pagada", "total": 100.00, "total_pagado": 100.00, "saldo": 0.00 },
  "mesa": { "id": 2, "numero": 2, "estado": "libre" }
}
```
Cuando el saldo llega a 0, en la misma transacción la cuenta pasa a `pagada`, el pedido a `cerrado` y la mesa a `libre` (D-03). Si el saldo no llega a 0, `mesa` es `null`.

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Método inválido; monto ≤ 0; propina < 0; referencia faltante para tarjeta o QR, o de más de 50 caracteres |
| 404 `NO_ENCONTRADO` | La cuenta o una línea no existen |
| 409 `TURNO_NO_ABIERTO` | El usuario no tiene un turno de caja abierto |
| 409 `CUENTA_NO_ABIERTA` | La cuenta ya está pagada o anulada |
| 409 `MONTO_EXCEDE_SALDO` | El monto supera el saldo |
| 409 `MONTO_NO_COINCIDE` | En la división por productos, el monto no corresponde a las líneas |
| 409 `LINEA_NO_PAGABLE` | La línea es de otro pedido, está anulada o ya fue pagada |
| 409 `PAGO_DUPLICADO` | La referencia ya fue registrada con ese método |
| 409 `PRODUCTOS_PENDIENTES` | El pago cerraría la cuenta con productos sin entregar |

Auditoría: `registrar_pago` (el detalle indica si fue una división por productos).

### 4.7. Inventario (proceso 5)

#### E-28 · `GET /insumos?bajo_minimo=&activo=` · Adm, Coc · RF-15
**200 OK**
```json
[
  { "id": 6, "nombre": "Limón", "unidad_medida": "kg", "stock_actual": 3.200, "stock_minimo": 4.000,
    "bajo_minimo": true, "costo_promedio": 4.5000, "activo": true }
]
```
`bajo_minimo` (`stock_actual` < `stock_minimo`) y `costo_promedio` (promedio ponderado de las capas con saldo) son calculados.

#### E-29 · `GET /movimientos-inventario?insumo_id=&tipo=&desde=&hasta=` · Adm, Coc · RF-18
**200 OK**, del más reciente al más antiguo:
```json
[
  { "id": 47, "insumo_id": 6, "insumo_nombre": "Limón", "tipo": "ajuste", "motivo": "merma",
    "cantidad": -0.500, "costo_unitario": 4.2000, "detalle_recepcion_id": 6, "detalle_pedido_id": null,
    "usuario_nombre": "Ana Torres", "autorizado_por_nombre": "Ana Torres",
    "observacion": "Limones en mal estado", "fecha_hora": "2026-11-10T11:00:00-05:00" }
]
```

#### E-30 · `POST /ajustes-inventario` · Adm (con su propio PIN) · RF-17, D-21, D-29
```json
{ "insumo_id": 6, "cantidad": -0.500, "motivo": "merma", "observacion": "Limones en mal estado", "pin": "1234" }
```
- Cantidad **negativa**: consume capas PEPS desde la más antigua; un movimiento por capa.
- Cantidad **positiva**: se suma a la capa más reciente con su costo (D-21).

Todo en una transacción. Cocina/Almacén no tiene acceso (matriz).

**201 Created**
```json
{
  "insumo": { "id": 6, "nombre": "Limón", "stock_actual": 2.700, "bajo_minimo": true },
  "movimientos": [ { "id": 48, "tipo": "ajuste", "motivo": "merma", "cantidad": -0.500, "detalle_recepcion_id": 6 } ],
  "autorizado_por_id": 1, "autorizado_por_nombre": "Ana Torres"
}
```

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Cantidad igual a 0; motivo fuera de `merma`, `desperdicio`, `correccion`; observación de más de 200 caracteres; PIN faltante |
| 403 `PIN_INVALIDO` / `PIN_SIN_AUTORIDAD` | PIN incorrecto o que no es del administrador que ejecuta (D-29) |
| 404 `NO_ENCONTRADO` | El insumo no existe |
| 409 `STOCK_INSUFICIENTE` | El ajuste negativo supera el stock actual |

Auditoría: `ajustar_inventario`.

### 4.8. Compras (proceso 6)

#### E-31 · `GET /proveedores?nombre=` · Adm, Coc · RF-19
**200 OK** `[ { "id": 1, "nombre": "Distribuidora Marina del Callao" } ]`. El filtro `nombre` busca por coincidencia parcial sin distinguir mayúsculas, para el autocompletado del formulario.

#### E-32 · `POST /proveedores` · Adm, Coc · RF-19
`{ "nombre": "Avícola San Fernando" }`. El formulario de recepción lo usa cuando el proveedor escrito no existe y luego registra la recepción con el `id` devuelto. **201 Created**: el proveedor.

Errores: 400 `VALIDACION` (de 3 a 120 caracteres), 409 `PROVEEDOR_DUPLICADO`. Auditoría: incluida en `registrar_recepcion`, en el detalle.

#### E-33 · `GET /recepciones?proveedor_id=&numero_documento=&desde=&hasta=` · Adm, Coc · RF-20
**200 OK**
```json
[
  { "id": 2, "proveedor_id": 1, "proveedor_nombre": "Distribuidora Marina del Callao",
    "tipo_documento": "factura", "numero_documento": "F001-004512",
    "fecha_recepcion": "2026-11-09", "usuario_nombre": "Pedro Salas", "total": 612.50 }
]
```

#### E-34 · `GET /recepciones/{id}` · Adm, Coc · RF-20
**200 OK**: la recepción de E-33 más `detalles: [ { "insumo_id", "insumo_nombre", "unidad_medida", "cantidad", "costo_unitario", "importe" } ]`. 404 `NO_ENCONTRADO`.

#### E-35 · `POST /recepciones` · Adm, Coc · RF-19, D-06
```json
{
  "proveedor_id": 1,
  "tipo_documento": "factura",
  "numero_documento": "F001-004530",
  "fecha_recepcion": "2026-11-10",
  "detalles": [
    { "insumo_id": 1, "cantidad": 8.000, "costo_unitario": 32.5000 },
    { "insumo_id": 6, "cantidad": 5.000, "costo_unitario": 4.8000 }
  ]
}
```
En una transacción crea la recepción y sus líneas (cada línea es una capa PEPS con `cantidad_disponible` = `cantidad`), crea un movimiento de entrada por línea y aumenta el `stock_actual` de cada insumo. **201 Created**: la recepción en el formato de E-34.

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Sin líneas; insumo repetido en el documento; cantidad ≤ 0; costo < 0; fecha futura (RF-20); número de más de 30 caracteres |
| 404 `NO_ENCONTRADO` | El proveedor o un insumo no existen |
| 409 `DOCUMENTO_DUPLICADO` | El proveedor ya tiene registrado ese tipo y número de documento |

Auditoría: `registrar_recepcion`.

### 4.9. Cierre de caja (proceso 7)

#### E-36 · `GET /turnos-caja?estado=&fecha=&cajero_id=` · Adm, Caj (propios) · RF-21
**200 OK** `[ { "id": 5, "cajero_id": 2, "cajero_nombre": "Luis Mendoza", "fecha": "2026-11-10", "turno": "manana", "estado": "abierto", "abierto_en": "...", "cerrado_en": null } ]`.

El frontend usa `?estado=abierto` para saber si el cajero ya abrió caja. Para el cajero, el filtro `cajero_id` se ignora y siempre recibe solo sus turnos.

#### E-37 · `GET /turnos-caja/{id}` · Adm, Caj (propios) · RF-21, RF-23, D-31
La respuesta cambia según quién consulta y el estado del turno:

| Campo | Cajero, turno abierto | Cajero, turno cerrado | Administrador |
|---|---|---|---|
| Datos del turno, `fondo_inicial`, `estado` | Sí | Sí | Sí |
| `pagos` (lista de operaciones) | Sí | Sí | Sí |
| `resumen_por_metodo` (sumatoria de pagos, RF-21) | **No** | Sí | Sí |
| `arqueos[].monto_declarado` | — | Sí | Sí |
| `arqueos[].diferencia` | — | Sí | Sí |
| `arqueos[].monto_esperado` | **No** | **No** | Sí |

**200 OK** (vista del administrador):
```json
{
  "id": 3, "cajero_nombre": "Luis Mendoza", "fecha": "2026-11-09", "turno": "noche",
  "fondo_inicial": 200.00, "estado": "observado",
  "abierto_en": "2026-11-09T18:00:00-05:00", "cerrado_en": "2026-11-09T23:10:00-05:00",
  "pagos": [ { "id": 3, "cuenta_id": 3, "metodo": "efectivo", "monto": 85.00, "propina": 5.00, "referencia": null } ],
  "resumen_por_metodo": [ { "metodo_pago": "efectivo", "cantidad_pagos": 6, "total": 540.00 } ],
  "arqueos": [
    { "metodo_pago": "efectivo", "monto_declarado": 730.00, "monto_esperado": 740.00, "diferencia": -10.00 },
    { "metodo_pago": "tarjeta", "monto_declarado": 312.00, "monto_esperado": 312.00, "diferencia": 0.00 },
    { "metodo_pago": "transferencia_qr", "monto_declarado": 95.00, "monto_esperado": 95.00, "diferencia": 0.00 }
  ],
  "conciliado_por_nombre": null, "observacion_conciliacion": null
}
```
404 `NO_ENCONTRADO`. Un cajero que consulta un turno ajeno recibe 403 `ACCESO_DENEGADO`.

#### E-38 · `POST /turnos-caja` · Adm, Caj · Matriz (apertura de caja)
`{ "turno": "tarde", "fondo_inicial": 200.00 }`. La fecha y el cajero los asigna el servidor. **201 Created**: el turno con estado `abierto`.

Errores: 400 `VALIDACION` (turno inválido, fondo < 0), 409 `TURNO_YA_ABIERTO`, 409 `TURNO_DUPLICADO`. Auditoría: `abrir_caja`.

#### E-39 · `POST /turnos-caja/{id}/arqueos` (cierre ciego) · Adm, Caj (propios) · RF-22, RF-23, D-20, D-31
```json
{
  "arqueos": [
    { "metodo_pago": "efectivo", "monto_declarado": 730.00 },
    { "metodo_pago": "tarjeta", "monto_declarado": 312.00 },
    { "metodo_pago": "transferencia_qr", "monto_declarado": 95.00 }
  ]
}
```
En una transacción, el servidor:
1. Calcula y congela `monto_esperado` por método: Σ(monto + propina), más `fondo_inicial` en efectivo (D-20).
2. Guarda los tres arqueos y asigna `cerrado_en`. Desde ese momento no se aceptan pagos en el turno.
3. Deja el turno `cuadrado` si todas las diferencias son 0, o `observado` si alguna no lo es.

**201 Created** (vista del cajero, sin `monto_esperado`):
```json
{
  "id": 5, "estado": "observado", "cerrado_en": "2026-11-10T15:05:00-05:00",
  "arqueos": [
    { "metodo_pago": "efectivo", "monto_declarado": 730.00, "diferencia": -10.00 },
    { "metodo_pago": "tarjeta", "monto_declarado": 312.00, "diferencia": 0.00 },
    { "metodo_pago": "transferencia_qr", "monto_declarado": 95.00, "diferencia": 0.00 }
  ],
  "mensaje": "La caja quedó observada. Un administrador debe revisar la diferencia."
}
```

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Faltan métodos o hay métodos repetidos (deben ser exactamente los 3); monto < 0 |
| 404 `NO_ENCONTRADO` | El turno no existe |
| 409 `TURNO_NO_ABIERTO` | El turno ya fue cerrado |

Un cajero que intenta cerrar un turno ajeno recibe 403 `ACCESO_DENEGADO`. Auditoría: `cerrar_caja`.

#### E-40 · `PATCH /turnos-caja/{id}` (conciliar) · Adm · RF-23
`{ "estado": "conciliado", "observacion_conciliacion": "Faltante de S/ 10 repuesto por el cajero." }`. Solo se acepta desde `observado`; asigna `conciliado_por_id` (el administrador del token) y `conciliado_en`. **200 OK**: el turno en la vista del administrador.

Errores: 400 `VALIDACION` (observación obligatoria, de 5 a 300 caracteres), 404 `NO_ENCONTRADO`, 409 `TRANSICION_INVALIDA` (el turno no está observado). Auditoría: `conciliar_caja`.

### 4.10. Reservas (proceso 8)

#### E-41 · `GET /reservas?fecha=&desde=&estado=` · Adm, Mes · RF-25
`fecha` muestra un día concreto; `desde` muestra ese día y los siguientes ("del día y próximas"). **200 OK**
```json
[
  { "id": 1, "nombre_cliente": "Familia Ríos", "telefono_cliente": "987-654-321",
    "numero_personas": 4, "fecha": "2026-11-10", "hora": "14:00",
    "mesa_id": 4, "mesa_numero": 4, "estado": "confirmada", "checkin_en": null,
    "registrado_por_nombre": "Carla Ruiz" }
]
```

#### E-42 · `POST /reservas` · Adm, Mes · RF-24, D-01
```json
{ "nombre_cliente": "Jorge Ramírez", "telefono_cliente": "912-345-678", "numero_personas": 2,
  "fecha": "2026-11-20", "hora": "19:30", "mesa_id": 5 }
```
`mesa_id` es opcional: se puede asignar después (E-43). **201 Created**: la reserva con estado `confirmada`.

| Error | Cuándo |
|---|---|
| 400 `VALIDACION` | Nombre de 3 a 100 caracteres; teléfono de 7 a 15 caracteres (dígitos, espacios o guiones); personas ≥ 1; fecha anterior a hoy |
| 404 `NO_ENCONTRADO` | La mesa no existe |
| 409 `RESERVA_CONFLICTO` | La mesa ya tiene una reserva confirmada en esa fecha y hora |
| 409 `CAPACIDAD_EXCEDIDA` | Las personas superan la capacidad de la mesa |

Auditoría: `crear_reserva`.

#### E-43 a E-46 · `PATCH /reservas/{id}` · Adm, Mes · RF-25, RF-27, RF-28, D-22, D-30

| Acción | Cuerpo | Desde | Efectos | Errores propios | Auditoría |
|---|---|---|---|---|---|
| E-43 Asignar o cambiar mesa | `{ "mesa_id": 6 }` | `confirmada` | Si la reserva está dentro de las 2 horas previas, la mesa nueva pasa a `reservada` y la anterior a `libre` | 409 `RESERVA_CONFLICTO`, `CAPACIDAD_EXCEDIDA`, `TRANSICION_INVALIDA` | `asignar_mesa` (entidad `reserva`) |
| E-44 Check-in | `{ "estado": "atendida" }` | `confirmada` | Asigna `checkin_en`; la mesa pasa a `ocupada` (RF-27) | 409 `RESERVA_SIN_MESA`, `MESA_NO_DISPONIBLE` (la mesa está ocupada por otro grupo), `TRANSICION_INVALIDA` | `checkin_reserva` |
| E-45 Cancelar | `{ "estado": "cancelada" }` | `confirmada` | Si la mesa estaba `reservada` para esta reserva, pasa a `libre` (D-22) | 409 `TRANSICION_INVALIDA` | `cancelar_reserva` |
| E-46 No Show manual | `{ "estado": "no_show" }` | `confirmada` | Libera la mesa (RF-28) | 409 `TOLERANCIA_NO_CUMPLIDA` (no pasaron 15 min desde la hora), `TRANSICION_INVALIDA` | `no_show_reserva` |

**200 OK** en todos los casos: la reserva actualizada. 404 `NO_ENCONTRADO` si la reserva o la mesa no existen.

### 4.11. Auditoría

#### E-47 · `GET /auditoria?desde=&hasta=&usuario_id=&operacion=&resultado=&pagina=&limite=` · Adm · RNF §2.3
**200 OK**, del más reciente al más antiguo, con el encabezado `X-Total-Count`:
```json
[
  { "id": 20, "fecha_hora": "2026-11-10T12:44:00-05:00",
    "usuario_id": 2, "usuario_nombre": "Luis Mendoza", "rol_nombre": "cajero",
    "operacion": "aplicar_descuento", "entidad": "cuenta", "registro_id": 6,
    "resultado": "exito", "autorizado_por_nombre": "Ana Torres",
    "detalle": "Descuento S/ 10.00 – Cliente frecuente" }
]
```
`limite` por defecto 50, máximo 200. 400 `VALIDACION` si `desde` es posterior a `hasta`. Es de solo lectura: no existe `POST`, `PATCH` ni `DELETE` sobre `/auditoria` (la escribe solo el servidor).

---

## 5. Validaciones en frontend y backend

**Principio:** el frontend valida para dar una respuesta inmediata al usuario. El backend valida **siempre** de nuevo, porque cualquier petición puede enviarse sin pasar por la interfaz (RNF-11). La base de datos es la última barrera, con sus restricciones (MODELO_DATOS §7.3).

| Formulario | Validación en el frontend (inmediata) | Validación obligatoria en el backend |
|---|---|---|
| Inicio de sesión | Usuario y contraseña obligatorios | Credenciales con bcrypt; usuario activo; bloqueo tras 5 intentos durante 15 min |
| Crear / editar usuario | Campos obligatorios; `username` con 3 a 30 caracteres `[a-z0-9._]`; contraseña de 8 caracteres o más (D-34); PIN de 4 a 6 dígitos visible solo para administrador y cajero | Unicidad del `username`; PIN obligatorio para administrador y cajero; hash bcrypt; el administrador no se desactiva a sí mismo |
| Asignar / liberar mesa | Botón visible según el estado de la mesa | Transición válida; mesa sin pedido abierto al liberar; `reservada` solo por el sistema |
| Nueva comanda | Mesa seleccionada; al menos un producto; cantidad de 1 a 99; observación de hasta 200 caracteres | Mesa sin pedido abierto ni reservada; productos existentes y activos; precio tomado del servidor; mesero tomado del token |
| Agregar / modificar / anular producto | Si la línea ya fue enviada, abrir el modal de PIN antes de enviar | Estado de la línea; PIN de administrador o cajero si ya fue enviada (D-26); pedido abierto; pertenencia al mesero |
| Enviar a cocina | Botón activo solo si hay productos `registrado` | Al menos una línea `registrado`; pedido abierto |
| Trasladar pedido | Solo se ofrecen mesas `libre` distintas de la actual | Destino `libre` (puede haber cambiado); actualización atómica de ambas mesas |
| Anular pedido | Motivo obligatorio; PIN si hay productos enviados | Sin entregas ni pagos; PIN válido y con autoridad; anulación atómica de pedido, cuenta y mesa |
| Cocina: marcar listo | Botón visible solo en `en_preparacion` | Transición `en_preparacion → listo`; rol cocina o administrador |
| Pedidos: marcar entregado | Botón visible solo en `listo` | Transición `listo → entregado`; descuento PEPS atómico; rechazo por `STOCK_INSUFICIENTE` (D-15) |
| Aplicar descuento | Monto > 0 y no mayor que el saldo mostrado; motivo obligatorio; PIN | PIN **de administrador** (D-27); descuento ≤ saldo; cuenta abierta |
| Cobrar | Monto > 0 y no mayor que el saldo mostrado; método obligatorio; referencia obligatoria en tarjeta y QR; propina ≥ 0; en la división por productos, el monto se calcula automáticamente al marcar las líneas | Turno abierto del usuario (D-18); monto ≤ saldo real; referencia única por método (D-25); líneas válidas y monto correcto (D-32); sin productos pendientes al cerrar (D-33); cierre atómico de cuenta, pedido y mesa (D-03) |
| Ajuste de stock | Insumo, motivo y cantidad distinta de 0 obligatorios; PIN | Solo administrador con su propio PIN (D-29); stock suficiente en ajustes negativos; actualización PEPS atómica |
| Registrar recepción | Proveedor, tipo, número y fecha obligatorios; fecha no futura; al menos una línea; sin insumos repetidos; cantidad > 0 y costo ≥ 0 | Documento no duplicado por proveedor; insumos existentes; creación atómica de capas, movimientos y stock |
| Apertura de caja | Turno obligatorio; fondo ≥ 0 | Sin otro turno abierto; sin turno repetido en la fecha; fecha del servidor |
| Cierre de caja | Los 3 montos obligatorios y ≥ 0; **nunca** se muestra el esperado | Turno propio y abierto; cálculo y congelamiento del esperado (D-20); estado según las diferencias; ocultar el esperado al cajero (D-31) |
| Conciliación | Observación obligatoria | Rol administrador; turno en estado `observado` |
| Nueva reserva / asignar mesa | Campos obligatorios; teléfono válido; fecha de hoy o posterior; personas ≥ 1 | Fecha no pasada; mesa existente; sin reserva duplicada; personas ≤ capacidad de la mesa |
| Check-in / cancelar / No Show | Botones visibles solo en `confirmada` | Transición válida; mesa asignada y disponible en el check-in; tolerancia de 15 min en el No Show (D-30) |
| Auditoría (filtros) | `desde` ≤ `hasta` | Rol administrador; límite máximo de 200 registros por página |

**Validaciones comunes del backend en todos los endpoints:** token válido y vigente; rol autorizado; existencia de los registros referenciados; tipos y longitudes de los campos; rechazo de los campos que el frontend no debe enviar (sección 1.8).

---

## 6. Acciones registradas en auditoría

El **servidor** registra automáticamente cada acción en la tabla `auditoria` (RNF §2.3), dentro de la misma transacción que la operación cuando el resultado es `exito`. Cada registro guarda: fecha y hora, usuario y rol, operación, entidad, identificador del registro afectado, resultado (`exito` o `fallo`), `autorizado_por_id` si hubo PIN, y un detalle breve **sin contraseñas, PIN ni datos de tarjetas**.

| Operación (D-17) | Endpoint | Entidad | Se registra como `fallo` cuando… |
|---|---|---|---|
| `iniciar_sesion` | E-01 | usuario | Credenciales incorrectas o cuenta bloqueada |
| `cerrar_sesion` | E-02 | usuario | — |
| `crear_pedido` | E-13 | pedido | — |
| `modificar_pedido` | E-14, E-15, E-16 | detalle_pedido | PIN inválido o sin autoridad |
| `anular_pedido` | E-17, E-20 | pedido / detalle_pedido | PIN inválido o sin autoridad |
| `enviar_cocina` | E-18 | pedido | — |
| `marcar_listo` | E-22 | detalle_pedido | — |
| `marcar_entregado` | E-23 | detalle_pedido | Stock insuficiente (`STOCK_INSUFICIENTE`) |
| `asignar_mesa` | E-08, E-43 | mesa / reserva | — |
| `liberar_mesa` | E-09 (y automática en E-27) | mesa | — |
| `trasladar_pedido` | E-19 | pedido | — |
| `aplicar_descuento` | E-26 | cuenta | PIN inválido o sin autoridad |
| `registrar_pago` | E-27 | pago | — |
| `ajustar_inventario` | E-30 | insumo | PIN inválido o sin autoridad |
| `registrar_recepcion` | E-32, E-35 | recepcion | — |
| `abrir_caja` | E-38 | turno_caja | — |
| `cerrar_caja` | E-39 | turno_caja | — |
| `conciliar_caja` | E-40 | turno_caja | — |
| `crear_reserva` | E-42 | reserva | — |
| `checkin_reserva` | E-44 | reserva | — |
| `cancelar_reserva` | E-45 | reserva | — |
| `no_show_reserva` | E-46 y tarea automática (RF-28) | reserva | — |
| `crear_usuario` | E-05 | usuario | — |
| `modificar_usuario` | E-06 | usuario | — |

**Criterios:**
- Los intentos de autorización con PIN fallidos se registran siempre, porque RNF §2.3 exige registrar las autorizaciones con PIN. Es la forma de detectar a alguien que prueba PIN.
- Los errores de validación (`400`) y los conflictos de negocio comunes (`409`) no se registran como fallo, para no llenar la tabla con errores de digitación. La excepción es `STOCK_INSUFICIENTE`, porque le indica al administrador que debe corregir el inventario.
- Las consultas (`GET`) no se registran: RNF §2.3 solo exige las acciones que modifican datos o autorizan operaciones.
- Las acciones automáticas (reserva a `reservada`, `no_show`, liberación de la mesa al pagar) se registran con el usuario que originó la acción o, en las tareas programadas, con `usuario_id` nulo y `detalle` = "Proceso automático".

---

## 7. Diferencias detectadas con MODELO_DATOS.md

### 7.1. Verificación de campos

Se comparó cada campo de los formularios con la tabla 2.20 de MODELO_DATOS.md. **Todos los campos corresponden a un atributo del modelo**, con estas observaciones:

| Campo o dato del contrato | Atributo del modelo | Observación |
|---|---|---|
| `password` (E-01, E-05, E-06) | `usuario.password_hash` | Viaja en texto solo en la petición; el servidor guarda el hash. |
| `pin` (E-05, E-06 y operaciones con PIN) | `usuario.pin_hash` → `autorizado_por_id` | No se guarda en la operación: se compara con el hash y se registra **quién** autorizó. |
| `motivo` de la anulación de pedido (E-20) | `auditoria.detalle` | `pedido` no tiene un atributo de motivo; se guarda en el registro de auditoría de la anulación. Es suficiente para la trazabilidad de RNF §2.3. |
| `detalle_pedido_ids` (E-27) | Filas de `pago_detalle` | Se recibe como lista y se guarda como una fila por línea (D-10). |
| `arqueos[]` (E-39) | Filas de `arqueo_caja` | Tres filas por cierre; `monto_esperado` lo calcula el servidor. |
| `cantidad` del ajuste (E-30) | Uno o más `movimiento_inventario` de tipo `ajuste` | Un ajuste negativo puede consumir varias capas y generar varios movimientos (D-06). |
| "Rol de prueba" del inicio de sesión | Ninguno | Solo existe en la simulación del prototipo; el rol real viene de `usuario.rol_id` en la respuesta de E-01. Se elimina en el Laboratorio 5. |
| "Insumos (simulado)" de la recepción | `detalle_recepcion` | El prototipo actual no tiene líneas reales; en la Actividad 4 se reemplaza por la lista de líneas (insumo, cantidad, costo), marcada como **(nuevo)** en la tabla 2.20. |
| "Observaciones" general de la comanda | `detalle_pedido.observacion` | El modelo guarda la observación por producto; la Actividad 4 cambia el formulario a una observación por línea (tabla 2.20). |

### 7.2. Datos de las respuestas que no son atributos

Son de solo lectura y no requieren cambios en el modelo:
- **Calculados** (D-09): `total`, `subtotal_productos`, `subtotal_sin_impuesto`, `impuesto_incluido`, `total_pagado`, `total_propinas`, `saldo`, `importe`, `estado_preparacion`, `diferencia`, `resumen_por_metodo`, `bajo_minimo`, `costo_promedio`, `tiene_pin`, `pedido_abierto_id`, `reserva_proxima`.
- **Descriptivos** de tablas relacionadas: `mesa_numero`, `producto_nombre`, `mesero_nombre`, `cajero_nombre`, `usuario_nombre`, `rol_nombre`, `insumo_nombre`, `proveedor_nombre`, `registrado_por_nombre`, `autorizado_por_nombre`, `descuento_autorizado_por_nombre`, `conciliado_por_nombre`.
- **De sesión:** `token` y `expira_en` (E-01) no se guardan en una tabla en esta etapa (D-16).

### 7.3. Atributos del modelo sin campo de formulario

Los asigna el servidor; ningún formulario los envía (sección 1.8): `usuario.intentos_fallidos`, `usuario.bloqueado_hasta`, todos los `creado_en` y `actualizado_en`, `pedido.enviado_en`, `pedido.cerrado_en`, `detalle_pedido.enviado_en`, `listo_en`, `entregado_en`, `cuenta.pagada_en`, `cuenta.tasa_impuesto`, `detalle_recepcion.cantidad_disponible`, `insumo.stock_actual`, `arqueo_caja.monto_esperado`, `turno_caja.fecha`, `abierto_en`, `cerrado_en`, `conciliado_en`, `reserva.checkin_en`, `pago.fecha_hora`.

### 7.4. Entidades sin endpoint propio

| Entidad | Motivo |
|---|---|
| `receta` | Ningún formulario la consulta ni la modifica: la usa el backend al entregar un producto (RF-16) y se carga desde el seed (D-13). Crear un endpoint no correspondería a un requisito funcional. |
| `pago_detalle` | Se crea dentro de E-27 y se consulta dentro de E-25. |
| `arqueo_caja` | Se crea dentro de E-39 y se consulta dentro de E-37. |
| `movimiento_inventario` (escritura) | Solo se consulta (E-29). Las entradas las crea E-35, las salidas E-23 y los ajustes E-30. |

### 7.5. Diferencias con la matriz de autorización

La tabla compara la matriz **original (v1.0)** con este contrato. Todas las diferencias están documentadas como decisiones en MODELO_DATOS.md §6.2 y **ya se incorporaron** a la matriz de REQUISITOS_NO_FUNCIONALES.md v1.1, por lo que hoy la matriz y el contrato coinciden:

| Fila de la matriz | Matriz | Contrato | Decisión |
|---|---|---|---|
| Modificar pedidos después de enviados a cocina | Mesero: No | El mesero puede iniciar la operación, pero **solo** con el PIN de un administrador o cajero | D-26 |
| Aplicar descuentos | Cajero: Sí (con PIN) | El cajero aplica el descuento, pero el PIN debe ser **de un administrador** (RF-11) | D-27 |
| Consultar y dividir cuentas | Mesero: Sí | El mesero solo **consulta**; la división ocurre al registrar el pago, que solo hacen el cajero y el administrador | D-28 |
| Registrar reservas y check-in | Mesero: Sí* (con función de recepcionista) | Todos los meseros, y también cancelar y No Show | D-01, D-22, D-30 |
| Consulta de existencias e historial de inventario | Sin fila en la matriz | Administrador y Cocina/Almacén, según los actores de RF-15 y RF-18 | — |
| Consulta de pedidos | "Consultar pedidos pendientes de cocina" | El cajero también consulta pedidos (RF-02 lo incluye como actor) y el mesero solo los suyos | RF-02 |

### 7.6. Conclusión

No se requieren cambios de estructura en MODELO_DATOS.md: no hay entidades ni atributos nuevos. Las reglas de negocio que surgieron al diseñar el contrato se registraron como decisiones en MODELO_DATOS.md v1.3: D-25 confirmada y D-26 a D-35 nuevas.

Las tres propuestas de la IA incluidas en este contrato fueron **aprobadas por el equipo**:
- Paginación de `GET /auditoria` (sección 1.5).
- Contraseña de 8 caracteres como mínimo (sección 5, D-34).
- El administrador no puede desactivarse ni quitarse el rol a sí mismo (`OPERACION_NO_PERMITIDA`, D-35).

No quedan propuestas pendientes de aprobación.
