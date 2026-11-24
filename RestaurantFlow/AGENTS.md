# AGENTS.md — RestaurantFlow

## Descripción

RestaurantFlow es una aplicación web de gestión para **un único restaurante** (sin multisucursal), usada solo por el personal interno. Los clientes no interactúan con el sistema: no hay pedidos ni reservas online.

Cubre 8 procesos: pedidos, mesas, preparación y entrega, cuentas y pagos, inventario (descuento automático por receta con método PEPS), compras y recepción, cierre de caja (cierre ciego) y reservas; además, sesión, usuarios y auditoría.

El frontend es el prototipo del Laboratorio 13. El backend se construye en el **Laboratorio 14**.

Los documentos y comentarios del frontend que mencionan el Laboratorio 5 se refieren a la construcción del backend, que ahora corresponde al Laboratorio 14.

Fuentes: `ANALISIS_PROYECTO.md` §1–2, `INFRAESTRUCTURA.md` §6.

## Stack

Fuente: `INFRAESTRUCTURA.md` §6 (v1.2). Servidor: AWS EC2 t3.medium con Ubuntu LTS (§4).

| Capa | Tecnología | Versión |
|---|---|---|
| Entorno de ejecución | Node.js | 24 LTS (también sirve 26 LTS) |
| Framework HTTP | Express | 5.x |
| Acceso a datos | `pg` (node-postgres), **sin ORM**: usa `database/schema.sql` sin regenerarlo | 8.x |
| Hash de contraseñas y PIN | `bcryptjs` | 3.x |
| Tokens de sesión | `jsonwebtoken` (JWT, HS256) | 9.x |
| Validación de entradas | `zod` | 4.x |
| Variables de entorno | `dotenv` (`backend/.env`) | 16.x o superior |
| Seguridad HTTP | `cors` y `helmet` | 2.x y 8.x |
| Pruebas automatizadas | Jest + Supertest | 30.x + 7.x |
| Pruebas manuales | REST Client (extensión de VS Code), archivo `backend/tests/api.http` | — |
| Frontend | HTML, CSS y JavaScript con módulos nativos (prototipo existente; se conecta al backend real proceso por proceso) | — |
| Base de datos | PostgreSQL | 17 |

**Entornos** (§6.4):

| Entorno | Frontend | Backend | Base de datos |
|---|---|---|---|
| Desarrollo (Windows) | Live Server en `http://127.0.0.1:5500` | `npm run dev` en `http://localhost:4000/api` | PostgreSQL 17 local: `proyecto_db` (desarrollo) y `proyecto_db_test` (pruebas automatizadas) |
| Producción (EC2, Ubuntu LTS) | Archivos estáticos servidos por Nginx | Node.js 24 con `systemd` (o PM2), detrás de Nginx | PostgreSQL 17 nativo, escuchando solo en `localhost` |

En producción, Nginx atiende los puertos 80/443 con TLS y redirige `/api` al backend del puerto 4000, que no queda expuesto a Internet.

Prototipo: API simulada con JSON Server 1.0 en `http://localhost:3000` (`API_CONTRATO.md` §1.1). Especificación OpenAPI 3.0.3 en `docs/openapi.yaml`.

## Estructura

```
proyecto/
├── AGENTS.md
├── docs/                    # Documentación del proyecto (ver "Documentos de referencia")
│   └── USUARIOS_PRUEBA.md   # Credenciales de los usuarios de seed.sql (solo desarrollo y pruebas)
├── database/
│   ├── schema.sql           # Modelo físico PostgreSQL 17; re-ejecutable (hace DROP primero)
│   ├── seed.sql             # Datos de prueba; se ejecuta justo después de schema.sql
│   └── pruebas_negativas.sql # Pruebas de restricciones; se ejecuta después de schema.sql y seed.sql; todas sus sentencias deben fallar
├── mock-api/
│   ├── db.json              # Datos de JSON Server (se modifican al usarlo)
│   ├── db.inicial.json      # Copia limpia para restaurar db.json
│   └── pruebas.http         # Peticiones de prueba (REST Client de VS Code)
├── frontend/
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── config.js        # ÚNICO lugar con las URL: API_BASE_URL (backend real), API_SIMULADA_URL (JSON Server) y MODO_SIMULACION
│       ├── api/cliente.js   # Único archivo que usa fetch: apiBackend (backend real, envía el token; un 401 cierra la sesión)
│       │                    #   y api (JSON Server, sin token) para los procesos aún no implementados
│       ├── api/sesion.js    # Token y datos públicos del usuario de E-01 en sessionStorage (nunca la contraseña)
│       ├── servicios/       # Un archivo por recurso del contrato. Backend real: auth.js (E-01, E-02), mesas.js (E-07),
│       │                    #   productos.js (E-10), pedidos.js (E-11 a E-14, E-18) y detallesPedido.js (solo E-15); el resto, simulado
│       ├── simulacion/      # Lógica simulada del servidor y usuarioSimulado() (usuario de JSON Server con el mismo username);
│       │                    #   se elimina cuando todos los procesos usen el backend real
│       ├── ui/              # Componentes, modal de PIN y menú por rol
│       ├── vistas/          # Una pantalla por archivo
│       └── app.js           # Punto de entrada y navegación
└── backend/                 # Detalle en la subsección siguiente
```

### Estructura de `backend/` (RNF-09)

Un módulo por proceso de `API_CONTRATO.md` §3, más sesión, usuarios y auditoría. Lo transversal va en carpetas comunes.

```
backend/
├── .env.example             # Variables sin valores reales (sí se versiona)
├── .env                     # Valores reales (NO se versiona); lo crea cada integrante
├── package.json             # Scripts dev, start y test; configuración de Jest
├── src/                     # Hechos: todo lo común, sesion/, mesas/ (solo E-07) y pedidos/ (primer corte); el resto con cada proceso
│   ├── app.js               # Crea la app Express (cors, helmet, rutas, manejador de errores); se exporta para Supertest
│   ├── servidor.js          # Carga .env y levanta la app en el puerto 4000
│   ├── config.js            # Lee y valida las variables de entorno
│   ├── db/
│   │   ├── pool.js          # Pool de pg (proyecto_db o proyecto_db_test según el entorno)
│   │   └── transaccion.js   # Ayuda para BEGIN / COMMIT / ROLLBACK con un mismo cliente
│   ├── middlewares/
│   │   ├── autenticacion.js # Verifica el JWT y la inactividad de 30 min → 401 SESION_EXPIRADA
│   │   ├── autorizacion.js  # Roles permitidos por endpoint → 403 ACCESO_DENEGADO
│   │   └── validacion.js    # Aplica el esquema zod → 400 VALIDACION con detalles
│   ├── errores/
│   │   ├── errorApi.js      # Error con estado HTTP, codigo, mensaje y detalles
│   │   ├── codigos.js       # Catálogo de API_CONTRATO.md §2.3
│   │   └── manejadorErrores.js # Estructura única de §2.1; el 500 no expone trazas
│   ├── auditoria/
│   │   └── registrarAuditoria.js # Inserta en la tabla auditoria dentro de la transacción de la operación
│   └── modulos/
│       ├── sesion/          # E-01, E-02 + almacenSesiones.js (sesiones activas en memoria: jti y última actividad)
│       ├── usuarios/        # E-03 a E-06
│       ├── mesas/           # E-07 a E-09 (proceso 2). Hecho: E-07
│       ├── pedidos/         # E-10 a E-20 (proceso 1). Hechos sin PIN: E-10 a E-15 y E-18; pendientes: E-16, E-17, E-19 y E-20
│       │                    #   PATCH /detalles-pedido/{id} se comparte con E-22 y E-23 (preparacion): despachar según el cuerpo
│       ├── preparacion/     # E-21 a E-23 (proceso 3, incluye descuento PEPS)
│       ├── cuentas/         # E-24 a E-27 (proceso 4)
│       ├── inventario/      # E-28 a E-30 (proceso 5)
│       ├── compras/         # E-31 a E-35 (proceso 6)
│       ├── caja/            # E-36 a E-40 (proceso 7)
│       ├── reservas/        # E-41 a E-46 (proceso 8) + tarea programada (reservada a 2 h, no_show a 15 min)
│       └── auditoria/       # E-47 (consulta de auditoría)
│       # Cada módulo contiene:
│       #   rutas.js       → endpoints y roles permitidos
│       #   esquemas.js    → esquemas zod de entrada
│       #   servicio.js    → reglas de negocio y transacciones
│       #   repositorio.js → consultas SQL parametrizadas
└── tests/                   # Hechos: api.http, apoyo/, health/, middlewares/, sesion/, mesas/ y pedidos/; el resto con cada módulo
    ├── api.http             # Pruebas manuales con REST Client
    ├── apoyo/               # Preparación/limpieza de proyecto_db_test y obtención de tokens
    │                        #   prepararBaseDatosPrueba.js → recarga schema.sql y seed.sql antes de cada npm test
    │                        #   baseDatosPrueba.js → recarga la base por prueba, reinicia intentos y sesiones,
    │                        #   lee auditoría, desactiva productos y obtiene tokens
    ├── health/              # Pruebas de /api/health, 404, errores y CORS
    ├── middlewares/         # Pruebas de autorización por roles
    ├── sesion/              # Pruebas de login, bloqueo, token, logout, inactividad y auditoría
    ├── mesas/               # Pruebas de E-07
    ├── pedidos/             # Pruebas de E-10 a E-15 y E-18: consultas, creación (carrera y atomicidad),
    │                        #   modificación y envío a cocina; recargan proyecto_db_test antes de cada prueba
    └── <modulo>/            # Una carpeta por módulo (sesion/, pedidos/, …) con sus *.test.js
```

## Documentos de referencia

| Documento | Versión | Consultar para |
|---|---|---|
| `docs/ANALISIS_PROYECTO.md` | 2.2 | Alcance, actores y reglas de negocio por proceso |
| `docs/REQUISITOS_FUNCIONALES.md` | 2.1 | RF-01 a RF-28 |
| `docs/REQUISITOS_NO_FUNCIONALES.md` | 1.1 | RNF-01 a RNF-13, ciberseguridad (§2) y matriz de autorización (§3) |
| `docs/MODELO_DATOS.md` | 1.3 | Entidades, atributos, decisiones D-01 a D-35 (§6.2) y modelo físico (§7) |
| `docs/API_CONTRATO.md` | 1.0 | Convenciones, formato de errores, endpoints E-01 a E-47, validaciones y auditoría |
| `docs/openapi.yaml` | OpenAPI 3.0.3 | Mismos endpoints que `API_CONTRATO.md` en formato estándar |
| `docs/INFRAESTRUCTURA.md` | 1.2 | Infraestructura, motor de BD, stack de la aplicación (§6) y entornos |
| `docs/DISENO_FRONTEND.md` | 1.1 | Identidad visual, componentes, estructura del prototipo y cómo probarlo |
| `docs/MAPA_NAVEGACION.md` | 1.0 | Pantallas por rol, endpoints que usa cada pantalla y lógica simulada |
| `docs/USUARIOS_PRUEBA.md` | 1.0 | Usuarios, contraseñas y PIN de prueba del seed (solo desarrollo y pruebas) |
| `database/schema.sql`, `database/seed.sql` | PostgreSQL 17 | Tablas, restricciones, índices, triggers y datos de prueba |

Si dos documentos se contradicen, no elijas uno: informa la diferencia al equipo.

## Comandos

Todos los comandos se ejecutan en **PowerShell**.

### Backend

**1. Crear `.env` desde `.env.example`:**

Desde la raíz del proyecto:

```powershell
cp backend/.env.example backend/.env
```

Luego reemplazar los marcadores de `backend/.env` con los valores reales:

| Variable | Para qué sirve | Valor en `.env.example` |
|---|---|---|
| `PORT` | Puerto del backend | `4000` |
| `DATABASE_URL` | Conexión a `proyecto_db` | `postgresql://USUARIO:CONTRASENA@localhost:5432/proyecto_db` |
| `DATABASE_URL_TEST` | Conexión a `proyecto_db_test` (pruebas automatizadas) | `postgresql://USUARIO:CONTRASENA@localhost:5432/proyecto_db_test` |
| `JWT_SECRET` | Clave para firmar los tokens de sesión (mínimo 32 caracteres) | Marcador: reemplazar por un valor largo y aleatorio |
| `JWT_EXPIRES_IN` | Tope absoluto del token de sesión; la inactividad de 30 min la controla el servidor | `12h` |
| `CORS_ORIGIN` | Único origen permitido por CORS | `http://127.0.0.1:5500` |

**2. Cargar `proyecto_db`** (cabecera de `database/schema.sql`): en pgAdmin 4, seleccionar la base `proyecto_db` → Tools → Query Tool → Open File → `schema.sql` → F5. Luego ejecutar `seed.sql` de la misma forma. Las credenciales de los usuarios de prueba están en `docs/USUARIOS_PRUEBA.md`.

Para verificar las restricciones, abrir `database/pruebas_negativas.sql` en el Query Tool y ejecutar **una sentencia a la vez**: seleccionarla junto con su comentario y presionar F5. Cada sentencia debe fallar. Capturar el mensaje de error de la pestaña "Messages" (cabecera de `pruebas_negativas.sql`).

**3. Crear `proyecto_db_test`:** crear la base vacía `proyecto_db_test` en pgAdmin 4 (una sola vez). No hace falta cargarla a mano: **`npm test` recarga `proyecto_db_test` automáticamente** con `schema.sql` y `seed.sql` antes de cada ejecución (`tests/apoyo/prepararBaseDatosPrueba.js`). La carga se detiene sin tocar nada si el nombre de la base de `DATABASE_URL_TEST` no termina en `_test` o si `DATABASE_URL_TEST` es igual a `DATABASE_URL`.

**4. Instalar dependencias:**

Desde la raíz del proyecto:

```powershell
cd backend
npm install
```

**5. Ejecutar en desarrollo** (`INFRAESTRUCTURA.md` §6.4): `node --watch` reinicia el servidor al guardar cambios. Queda disponible en `http://localhost:4000/api`. Sin reinicio automático: `npm start`.

Desde `backend/`:

```powershell
npm run dev
```

**6. Pruebas automatizadas** (Jest + Supertest sobre `proyecto_db_test`; recarga la base antes de empezar, ver paso 3). El script ejecuta `jest --runInBand`: los archivos corren **en serie**, porque varias pruebas (mesas y pedidos) recargan `proyecto_db_test` antes de cada caso y en paralelo se pisarían. Tarda unos 30 s.

Desde `backend/`:

```powershell
npm test
```

**7. Pruebas manuales:** con el backend en ejecución (paso 5), ejecutar las peticiones de `backend/tests/api.http` con REST Client.

### Prototipo con API simulada

**API simulada** (`DISENO_FRONTEND.md` §9, `mock-api/pruebas.http`):

Desde la raíz del proyecto:

```powershell
cd mock-api
npx json-server db.json
```

**Restaurar los datos de la API simulada:** detener JSON Server (Ctrl+C), copiar `db.inicial.json` sobre `db.json` y volver a iniciarlo:

Desde la raíz del proyecto (con JSON Server detenido):

```powershell
cp mock-api/db.inicial.json mock-api/db.json
```

**Pruebas de la API simulada:** ejecutar las peticiones de `mock-api/pruebas.http` con REST Client.

### Frontend

Abrir `frontend/index.html` con Live Server (`http://127.0.0.1:5500`). Los módulos de JavaScript no funcionan abriendo el archivo directamente (`DISENO_FRONTEND.md` §9). Usar `127.0.0.1`, no `localhost`: es el único origen que admite `CORS_ORIGIN`.

### Levantar todo para usar el frontend

El inicio de sesión y el proceso 1 usan el backend real; los demás procesos, JSON Server. Se necesitan los tres a la vez, cada uno en su propia terminal de PowerShell:

**Terminal 1, backend** (desde la raíz del proyecto; requiere `backend/.env` y `proyecto_db` cargada, pasos 1 y 2 de Backend):

```powershell
cd backend
npm run dev
```

**Terminal 2, API simulada** (desde la raíz del proyecto):

```powershell
cd mock-api
npx json-server db.json
```

**3. Frontend:** abrir `frontend/index.html` con Live Server (`http://127.0.0.1:5500`) e iniciar sesión con un usuario de `docs/USUARIOS_PRUEBA.md`.

## Convenciones

### Idioma y nombres
- Mensajes, identificadores y comentarios en español, salvo los nombres técnicos ya usados en la estructura (`app`, `config`, `ui`, `pool`, `middlewares`, `health`).
- `snake_case` en campos JSON y en la base de datos (`mesa_id`, `precio_unitario`).
- `camelCase` en JavaScript: variables, funciones y nombres de archivo (`detallesPedido.js`, `registrarAuditoria`).

### API (`API_CONTRATO.md` §1)
- Rutas en plural, minúsculas y sin verbos; varias palabras en kebab-case (`/detalles-pedido`, `/turnos-caja`). Única excepción: `/auditoria`.
- Cambios de estado con `PATCH` sobre el recurso enviando `estado`; una transición no permitida responde `409 TRANSICION_INVALIDA`.
- Acciones que afectan a varios registros se modelan como recurso sustantivo creado con `POST` (`/pedidos/{id}/envios-cocina`, `/turnos-caja/{id}/arqueos`, `/ajustes-inventario`).
- **No existe `DELETE`** en ningún recurso (D-14). Las bajas se hacen con estados (`anulado`, `cancelada`) o `activo: false`.
- JSON UTF-8; nombres de campo **idénticos** a los atributos de `MODELO_DATOS.md`.
- Identificadores opacos: el frontend no calcula, ordena ni convierte con ellos.
- Dinero: número con 2 decimales. Cantidades de insumo: hasta 3 decimales. Fecha `AAAA-MM-DD`; hora `HH:MM` (24 h); fecha y hora de registro en ISO 8601 con zona horaria. Valores de lista en minúsculas sin tildes (`en_preparacion`).
- Éxito: `200` consultas y modificaciones; `201` creaciones con su `id`. Una lista vacía es `[]`, nunca `404`.
- Filtros como parámetros de consulta; varios valores repitiendo el parámetro; rangos con `desde` y `hasta` (inclusive). Solo `GET /auditoria` se pagina (`pagina`, `limite`, máximo 200) con el total en `X-Total-Count`.
- `GET /api/health` es un **endpoint técnico** que pide el Laboratorio 14 y **no forma parte de `API_CONTRATO.md`**. Responde `200 { "estado": "ok", "base_datos": "ok" }`, o `500 ERROR_INTERNO` con el mensaje "El servidor no pudo conectarse con la base de datos." cuando la base no responde. No expone versiones, URL de conexión ni credenciales.
- **Pedidos (E-11, E-12):** `total` = Σ(`cantidad` × `precio_unitario`) de las líneas no anuladas − `descuento_monto` de su cuenta (la misma cifra que el total de la cuenta, D-09). `estado_preparacion` = el estado menos avanzado entre las líneas no anuladas (D-05); `null` si no tiene líneas vigentes. Los ejemplos del contrato son ilustrativos: sus valores no coinciden con el seed.
- **Mesas (E-07):** `reserva_proxima` = la reserva `confirmada` más cercana de la mesa con fecha y hora (de Lima) ≥ ahora − 15 min; `null` si no hay.
- **E-15 en el primer corte (sin PIN):** `pin` y `estado` en el cuerpo responden `400 VALIDACION` hasta implementar E-16 y E-17; una línea ya enviada sin PIN responde `400 VALIDACION` (campo `pin`).
- **Sesión deslizante (E-01):** `expira_en` se calcula en el login (hora del login + 30 min, en UTC con `Z`) y es **informativo**. La caducidad real la controla el servidor: cada petición válida renueva el plazo de 30 min de inactividad, con `JWT_EXPIRES_IN` como tope absoluto.
- El frontend nunca envía los campos de §1.8 (`mesero_id`, `usuario_id`, `cajero_id`, `turno_caja_id`, `autorizado_por_id`, `precio_unitario`, `monto_esperado`, `stock_actual`, fechas de registro…): el backend los toma del token o los calcula.

### Formato de errores (`API_CONTRATO.md` §2)
Todos los endpoints devuelven los errores con esta estructura:

```json
{ "error": { "codigo": "CODIGO_FIJO", "mensaje": "Texto en español para el usuario", "detalles": [ { "campo": "...", "mensaje": "..." } ] } }
```

- `codigo`: MAYÚSCULAS_CON_GUION_BAJO, tomado **solo** del catálogo de §2.3. El frontend decide según `codigo`, nunca según el texto.
- `mensaje`: en español, listo para mostrarse en pantalla (RNF-01).
- `detalles`: un elemento por campo inválido; `[]` si no aplica.
- Códigos HTTP: `400` datos inválidos · `401` no autenticado · `403` sin permiso o PIN inválido · `404` no existe · `409` regla de negocio · `500` error del servidor.
- Un `500` (`ERROR_INTERNO`) nunca expone trazas, consultas SQL ni nombres de tablas.

### Roles (`REQUISITOS_NO_FUNCIONALES.md` §2.2, `seed.sql`)
- 4 roles fijos: `administrador`, `cajero`, `mesero`, `cocina_almacen`. Recepcionista usa `mesero`; cocinero y encargado de almacén usan `cocina_almacen`.
- Los permisos por endpoint son los de la columna "Roles" de `API_CONTRATO.md` §3, que coincide con la matriz de `REQUISITOS_NO_FUNCIONALES.md` §3.

### Base de datos (`MODELO_DATOS.md` §7.1)
- Identificadores `INTEGER GENERATED ALWAYS AS IDENTITY`; dinero `NUMERIC(10,2)`; cantidades `NUMERIC(10,3)`; costos PEPS `NUMERIC(12,4)`; registros `TIMESTAMPTZ`; reservas `DATE` + `TIME`.
- Listas de valores con `VARCHAR(n)` + `CHECK (... IN (...))`, no `ENUM`.
- Todas las claves foráneas con `ON DELETE RESTRICT`.

### Frontend (`DISENO_FRONTEND.md` §6, `config.js`)
- Las URL de la API solo se definen en `frontend/js/config.js`.
- Los endpoints ya implementados en el backend se usan con `apiBackend` en todas las pantallas donde aparecen; las acciones que el backend aún no implementa quedan deshabilitadas con el aviso «Disponible en una próxima iteración» (`botonProximamente` de `ui/componentes.js`), para no mezclar ids reales con los de la simulación.
- Los ids se usan tal como llegan (número en el backend, texto en la simulación): para enviar un id elegido en un `<select>`, se busca el objeto cargado con `String(x.id) === valor` y se envía su `id`.
- Solo `api/cliente.js` usa `fetch`.
- Las pantallas (`vistas/`) solo llaman a `servicios/`.
- Una pantalla por archivo.

## Reglas de seguridad

Cada regla indica cómo se verifica.

1. **Contraseñas y PIN solo como hash bcrypt o Argon2, nunca en texto plano** (RNF-10). *Verificación:* `usuario.password_hash` y `usuario.pin_hash` cumplen los `CHECK` de `schema.sql`; ninguna consulta a `usuario` devuelve valores legibles.
2. **Contraseña de al menos 8 caracteres** (RNF §2.1, D-34). *Verificación:* el backend rechaza una de 7 caracteres con `400 VALIDACION`.
3. **Inicio de sesión solo con credenciales válidas**, con el mismo mensaje si el usuario no existe, está inactivo o la contraseña es incorrecta (RNF §2.1). *Verificación:* los tres casos devuelven `401 CREDENCIALES_INVALIDAS` con idéntico mensaje.
4. **Bloqueo de 15 minutos tras 5 intentos fallidos** (RNF §2.1). *Verificación:* el sexto intento devuelve `401 CUENTA_BLOQUEADA` con `bloqueado_hasta` en `detalles`.
5. **La sesión caduca tras 30 minutos de inactividad**; cada petición válida renueva el plazo (RNF §2.1). *Verificación:* un token inactivo por más de 30 min recibe `401 SESION_EXPIRADA`.
6. **El cierre de sesión manual invalida el token en el servidor** (RNF §2.1, E-02). *Verificación:* tras `POST /auth/logout`, el mismo token recibe `401 SESION_EXPIRADA`.
7. **Un administrador no puede desactivarse ni quitarse el rol de administrador a sí mismo** (RNF §2.1, D-35). *Verificación:* `PATCH /usuarios/{id_propio}` con esos cambios devuelve `409 OPERACION_NO_PERMITIDA`.
8. **Los permisos se verifican en el servidor en cada endpoint**, según la matriz de RNF §3 (RNF-11). Ocultar un botón no es un control. *Verificación:* una petición directa con un rol sin permiso devuelve `403 ACCESO_DENEGADO`.
9. **El filtrado por propietario usa el usuario del token, no parámetros enviados**: el mesero solo ve sus pedidos y cuentas; el cajero, solo sus turnos (`API_CONTRATO.md` §1.7). *Verificación:* un mesero que pide un pedido ajeno recibe `403 ACCESO_DENEGADO`.
10. **Solo existen los 4 roles fijos** (RNF §2.2). *Verificación:* la tabla `rol` tiene 4 filas.
11. **El PIN viaja en el cuerpo de la misma petición y solo autoriza quien corresponde** (`API_CONTRATO.md` §1.9): productos enviados → PIN de administrador o cajero; descuento → PIN de administrador; ajuste de inventario → PIN del mismo administrador que lo ejecuta. *Verificación:* PIN incorrecto → `403 PIN_INVALIDO`; PIN de un rol sin autoridad → `403 PIN_SIN_AUTORIDAD`; ambos quedan en auditoría con `fallo`.
12. **Se auditan las acciones de RNF §2.3** con fecha y hora, usuario, rol, operación, resultado e id del registro afectado. *Verificación:* cada operación de `API_CONTRATO.md` §6 genera una fila en `auditoria`.
13. **Prohibido almacenar contraseñas, PIN en texto plano o datos de tarjetas**, tampoco en auditoría ni en logs (RNF §2.3, `API_CONTRATO.md` §1.10). *Verificación:* búsqueda de los valores enviados en `auditoria.detalle` y en la salida de consola del backend sin resultados; para pagos con tarjeta solo se guarda la referencia del POS.
14. **Ninguna respuesta incluye `password_hash`, `pin_hash`, `intentos_fallidos` ni el token de otro usuario** (`API_CONTRATO.md` §1.10). *Verificación:* las respuestas de `/usuarios` y `/auth/login` no contienen esos campos.
15. **El frontend guarda el token en memoria o `sessionStorage`, nunca en `localStorage` ni en el código** (`API_CONTRATO.md` §1.6). *Verificación:* búsqueda de `localStorage` en `frontend/js/` sin uso para el token.
16. **`auditoria` y `movimiento_inventario` son de solo inserción** (`schema.sql`). *Verificación:* un `UPDATE` o `DELETE` sobre ellas lanza la excepción del trigger.
17. **Los secretos (contraseña de la base de datos, clave del JWT, etc.) van solo en `backend/.env`**, nunca en el código ni en archivos versionados; `.env.example` solo lleva los nombres de las variables. *Verificación:* `.env` no se comparte (ni en zip ni en Git); cuando se versione con Git estará en `.gitignore`; ningún valor de `.env` aparece en `backend/src/`, `backend/tests/` ni en `.env.example`.
18. **Consultas SQL siempre parametrizadas** (`$1`, `$2`… de `pg`); nunca se concatenan ni interpolan datos en el texto SQL. *Verificación:* ninguna llamada a `query` en `backend/src/` construye el SQL con `+` o `${}` a partir de datos de entrada.
19. **Toda entrada se valida en el servidor** (cuerpo, parámetros de ruta y de consulta) antes de usarse, aunque el frontend ya la haya validado (`API_CONTRATO.md` §5). *Verificación:* cada endpoint que recibe cuerpo, parámetros de ruta o de consulta tiene su esquema `zod`; un dato inválido devuelve `400 VALIDACION` con `detalles`.
20. **CORS solo permite el origen definido en la variable `CORS_ORIGIN`; nunca `"*"`.** *Verificación:* una petición con otro `Origin` no recibe `Access-Control-Allow-Origin`; búsqueda de `"*"` en la configuración de `cors` sin resultados.

> **Nota para el futuro módulo usuarios (E-06):** al desactivar un usuario o cambiarle el rol, ese módulo debe eliminar sus sesiones del almacén en memoria con `almacenSesiones.eliminarDeUsuario(usuarioId)`; si no, sus tokens seguirían siendo válidos hasta caducar.

> **Fuera del alcance de este laboratorio** (`INFRAESTRUCTURA.md` §4, RNF-13):
> - En producción toda la comunicación usa HTTPS (`API_CONTRATO.md` §1.6).
> - PostgreSQL de producción escucha solo en `localhost` o en una red privada controlada por Security Groups.
> - Copias de seguridad diarias de la base de datos con retención mínima de 12 meses.

## Reglas de trabajo

1. **Usa solo lo documentado.** No inventes requisitos, endpoints, campos, códigos de error, roles ni comandos. Si falta información, pregunta al equipo.
2. **No elijas el lenguaje ni el framework del backend, ni agregues dependencias, sin aprobación del equipo.** Esta restricción no aplica a las dependencias de la sección Stack.
3. **No modifiques `API_CONTRATO.md` ni `MODELO_DATOS.md` sin aprobación del equipo.** Una regla de negocio nueva se propone primero al equipo; solo tras su aprobación se registra como decisión D-xx en `MODELO_DATOS.md` §6.2 y se actualizan los documentos afectados con su historial de cambios. Si se aprueba un cambio en `API_CONTRATO.md`, regenera `docs/openapi.yaml` en el mismo cambio.
4. **`schema.sql` debe poder ejecutarse varias veces y `seed.sql` sin errores justo después** (`MODELO_DATOS.md` §7).
5. **Valida en frontend y otra vez en backend**; la base de datos es la última barrera (`API_CONTRATO.md` §5). *Verificación:* cada formulario implementa las validaciones de las dos columnas de `API_CONTRATO.md` §5.
6. **Operaciones atómicas en una sola transacción:** descuento PEPS al entregar (E-23), pago con cierre de cuenta, pedido y mesa (E-27), envío a cocina (E-18), traslado (E-19), anulación (E-20), cierre ciego (E-39), ajuste de inventario (E-30) y recepción (E-35). El registro de auditoría con `exito` va dentro de la misma transacción (RNF-06, `API_CONTRATO.md` §6).
7. **No modifiques `mock-api/db.inicial.json` durante las pruebas**; úsalo solo para restaurar `db.json`.
8. **Al pasar al backend real:** cambia `API_BASE_URL`, pon `MODO_SIMULACION` en `false` en `config.js` y elimina `frontend/js/simulacion/` (`MAPA_NAVEGACION.md` §6). La regla solo se cumple cuando no queda ningún comentario `SIMULACIÓN` en `frontend/`. *Verificación:* búsqueda de `SIMULACIÓN` en `frontend/` sin resultados.
9. **Un proceso a la vez:** cada cambio modifica una sola carpeta de `backend/src/modulos/` y su carpeta en `backend/tests/`, además de las carpetas comunes (`db/`, `middlewares/`, `errores/`, `auditoria/`), salvo que el plan aprobado indique otra cosa (por ejemplo, lógica compartida entre módulos como el descuento PEPS).
10. **Presenta un plan y espera la aprobación del equipo antes de generar código o archivos.**
11. **Al crear o cambiar un script (por ejemplo, en `package.json`), actualiza la sección Comandos de este archivo** en el mismo cambio.

## Definición de terminado

Un cambio está terminado cuando cumple todo lo que le aplica:

- [ ] Cita, en el plan aprobado, el RF, RNF, decisión D-xx o endpoint E-xx que implementa.
- [ ] El endpoint, método, campos y roles coinciden con `API_CONTRATO.md` §3–4.
- [ ] Una petición con un rol no autorizado devuelve `403 ACCESO_DENEGADO`.
- [ ] Todos los errores usan la estructura de §2.1 con códigos del catálogo §2.3 y mensajes en español.
- [ ] Las validaciones de backend de `API_CONTRATO.md` §5 para ese formulario están implementadas.
- [ ] La operación genera su registro en `auditoria` según `API_CONTRATO.md` §6.
- [ ] Ninguna respuesta, log ni registro de auditoría contiene contraseñas, PIN ni hashes.
- [ ] Si la operación es atómica, un fallo a mitad de camino no deja cambios parciales. Se verifica con una prueba que provoca el fallo (por ejemplo, `STOCK_INSUFICIENTE`) y comprueba que el stock no cambió; para PEPS, 50 operaciones sin inconsistencias (RNF-06).
- [ ] Las pruebas automatizadas del proceso (Jest + Supertest sobre `proyecto_db_test`) pasan, incluidos los casos `400`, `401`, `403` y `409`.
- [ ] No hay secretos en el código: todo valor sensible se lee de `backend/.env`.
- [ ] Si se tocó la base de datos: `schema.sql` y `seed.sql` se ejecutan dos veces seguidas sin errores en PostgreSQL 17, y todas las sentencias de `pruebas_negativas.sql` fallan.
- [ ] Si se tocó el prototipo: funciona con JSON Server y las peticiones de `mock-api/pruebas.http` responden lo esperado.
- [ ] Documentos afectados actualizados (`API_CONTRATO.md` + `openapi.yaml`, `MODELO_DATOS.md`) con su historial de cambios y la aprobación del equipo.

> **Se verifican en la prueba de aceptación final** (no en cada cambio):
> - Envío de comanda a cocina ≤ 2 s con 15 usuarios simultáneos (RNF-03) y consultas de estado ≤ 3 s (RNF-04).
> - Interfaz responsive en móvil, tablet y PC, en al menos 3 resoluciones por tipo de dispositivo (RNF-08).
