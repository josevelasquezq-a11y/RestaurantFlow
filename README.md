# RestaurantFlow — Sistema de Gestión de Restaurantes

**Versión v1.0** · Proyecto integrador del curso **Programación con Inteligencia Artificial** (Tecsup), 2026.

RestaurantFlow es una aplicación web para gestionar la operación diaria de **un único restaurante**: pedidos, mesas, cocina, cuentas y pagos, inventario, compras, cierre de caja y reservas. La usa solo el personal interno; los clientes no interactúan con el sistema.

---

## Índice

1. [Problema](#problema)
2. [Solución](#solución)
3. [Procesos implementados](#procesos-implementados)
4. [Roles del sistema](#roles-del-sistema)
5. [Tecnologías](#tecnologías)
6. [Requisitos previos](#requisitos-previos)
7. [Instalación y ejecución local](#instalación-y-ejecución-local)
8. [Despliegue en producción](#despliegue-en-producción)
9. [Usuarios de prueba](#usuarios-de-prueba)
10. [Estructura del repositorio](#estructura-del-repositorio)
11. [Pruebas y calidad](#pruebas-y-calidad)
12. [Uso de la IA en el proyecto](#uso-de-la-ia-en-el-proyecto)
13. [Autores](#autores)

---

## Problema

Un restaurante coordina a diario la toma de pedidos, la asignación de mesas, la preparación y entrega de platos, el cobro, el control de insumos y las compras. Cuando estas tareas se llevan a mano o con herramientas que no se comunican entre sí, aparecen errores en los pedidos, retrasos en cocina, confusiones en las cuentas, diferencias de inventario y descuadres de caja, y la administración no sabe con certeza qué está pasando en el local. Esto afecta la experiencia del cliente, la productividad del personal y el control administrativo (`docs/ANALISIS_PROYECTO.md` §1).

## Solución

RestaurantFlow centraliza en una sola aplicación web los 8 procesos operativos del restaurante, más la gestión de usuarios y la auditoría:

- **Para quién:** el personal de un solo restaurante (sin sucursales): administrador, cajeros, meseros (también recepción) y personal de cocina y almacén. No hay pedidos ni reservas en línea para clientes.
- **Cómo:** un frontend web (HTML, CSS y JavaScript) que consume una API REST en Node.js + Express, con los datos en PostgreSQL 17.
- **Qué aporta:** el mesero envía la comanda y cocina la ve en su pantalla; al entregar un plato se descuenta el inventario por receta con método PEPS; la cuenta calcula el IGV y admite pagos divididos; la caja se cierra "a ciegas"; y cada operación importante queda registrada en una auditoría de solo inserción.

## Procesos implementados

Los 47 endpoints del contrato de API (E-01 a E-47) están implementados en el backend y el frontend usa solo el backend real (no queda ninguna API simulada).

| # | Proceso | Qué hace y reglas principales |
|---|---|---|
| 1 | **Pedidos** | Registro de comandas por mesa con productos, cantidades y observaciones. Los productos se modifican libremente mientras están "Registrado"; una vez enviados a cocina, cualquier cambio o anulación exige el PIN de un administrador o cajero. |
| 2 | **Mesas** | Mapa de mesas con estados libre, ocupada y reservada. Asignación solo de mesas libres, traslado del pedido completo a una mesa libre y liberación automática al pagar la cuenta. |
| 3 | **Preparación y entrega** | Pantalla de cocina con los productos enviados; cocina marca "Listo" y el mesero marca "Entregado" producto por producto. Al entregar se descuenta el inventario por receta (PEPS); si falta un insumo, la entrega se rechaza sin descontar nada. |
| 4 | **Cuentas y pagos** | Cálculo del total con IGV de 18 % incluido y desglosado. Pagos parciales con efectivo, tarjeta o transferencia/QR, división por productos o por monto, propina y descuento autorizado con PIN de administrador. Solo se cobra con un turno de caja abierto. |
| 5 | **Inventario** | Existencias por insumo con alerta de stock mínimo e historial de movimientos. Los ajustes (mermas) los hace solo el administrador con su propio PIN. |
| 6 | **Compras y recepción** | Registro de proveedores y de la recepción de mercadería con su documento; cada línea crea una capa de costo PEPS y suma al stock. Un mismo documento no se registra dos veces. |
| 7 | **Cierre de caja** | Apertura de turno con fondo inicial y **cierre ciego**: el cajero declara lo contado sin ver el monto esperado. Si hay diferencias, el turno queda "observado" y un administrador lo concilia. |
| 8 | **Reservas** | Registro de reservas con fecha, hora, personas y cliente. Una tarea automática pone la mesa en "reservada" 2 horas antes y marca "No Show" a los 15 minutos de tolerancia; el check-in ocupa la mesa. |
| — | **Usuarios** | Alta, edición, activación y desactivación de usuarios (solo administrador). Contraseña mínima de 8 caracteres, PIN único y solo para administrador y cajero; un administrador no puede desactivarse ni quitarse su rol. |
| — | **Auditoría** | Consulta paginada y filtrable de las 24 operaciones auditadas (solo administrador). La tabla es de solo inserción. |
| — | **Sesión** | Inicio y cierre de sesión con JWT, caducidad tras 30 minutos de inactividad y bloqueo de 15 minutos tras 5 intentos fallidos. |

**Lo que queda incompleto o sin verificar** (según `docs/INFORME_VALIDACION.md`):

- La pantalla de cocina se actualiza cada 10 segundos, mientras que RNF-03 pide que la comanda aparezca en 2 segundos o menos. El equipo debe decidir si el requisito mide solo la API o hasta la pantalla.
- Rendimiento con 15 usuarios simultáneos, compatibilidad con navegadores y dispositivos, diseño responsive, disponibilidad, HTTPS y copias de seguridad no tienen evidencia todavía: se comprueban en la prueba de aceptación final o en producción.
- Limitaciones conocidas documentadas: un ajuste positivo sobre un insumo sin capas de costo responde `500`; cantidades o montos que superan el máximo de la columna responden `500` sin un código específico; reducir una línea pendiente hasta dejar el saldo en 0 responde `409` sin otra salida en el sistema.

## Roles del sistema

Existen 4 roles fijos. El recepcionista usa el rol Mesero, y el cocinero y el encargado de almacén usan el rol Cocina/Almacén. Los permisos se verifican en el servidor en cada endpoint; ocultar un botón en la pantalla no es un control de seguridad.

| Rol | Qué puede hacer |
|---|---|
| **Administrador** | Todo lo operativo: pedidos, mesas, cocina, cuentas y pagos, inventario (incluidos los ajustes con su PIN), compras, caja de todos los turnos y conciliación, y reservas. Es el único que gestiona usuarios, consulta la auditoría y autoriza descuentos con su PIN. |
| **Cajero** | Consulta pedidos y autoriza con su PIN cambios en productos ya enviados; consulta cuentas, aplica descuentos (con PIN de administrador) y registra pagos; abre y cierra su propio turno de caja (cierre ciego) y ve solo sus turnos. |
| **Mesero** | Registra y modifica sus propios pedidos, los envía a cocina y marca los productos entregados; gestiona mesas (asignar, liberar, trasladar, check-in) y reservas; consulta en modo lectura las cuentas de sus pedidos. |
| **Cocina/Almacén** | Ve los productos pendientes en la pantalla de cocina y los marca como listos; consulta existencias e historial de inventario (sin ajustes); registra proveedores y recepciones de mercadería. |

Fuentes: `docs/MAPA_NAVEGACION.md` §3, `docs/API_CONTRATO.md` §3 y `docs/REQUISITOS_NO_FUNCIONALES.md` §3.

## Tecnologías

| Capa | Tecnología | Versión |
|---|---|---|
| Entorno de ejecución | Node.js | 24 LTS (`"engines": { "node": ">=24" }`) |
| Framework HTTP | Express | 5.x (`^5.3.0`) |
| Acceso a datos | `pg` (node-postgres), **sin ORM**: SQL parametrizado sobre `database/schema.sql` | 8.x (`^8.23.1`) |
| Base de datos | PostgreSQL | 17 |
| Validación de entradas | `zod` | 4.x (`^4.6.7`) |
| Variables de entorno | `dotenv` | `^17.4.2` |
| Frontend | HTML, CSS y JavaScript con módulos nativos, sin framework | — |
| Pruebas automatizadas | Jest + Supertest | `^30.5.2` + `^7.3.2` |
| Pruebas manuales | REST Client (extensión de VS Code), archivo `backend/tests/api.http` | — |
| Producción | AWS EC2 (Ubuntu LTS), Nginx, `systemd`, certbot | — |

**Seguridad aplicada en el código:**

| Mecanismo | Uso en el proyecto |
|---|---|
| `bcryptjs` (`^3.0.3`) | Hash de contraseñas y PIN (costo 10); nunca se guardan en texto plano. |
| `jsonwebtoken` (`^9.0.3`) | Tokens de sesión JWT (HS256) con tope absoluto configurable, más control de inactividad de 30 minutos en el servidor y cierre de sesión que invalida el token. |
| `helmet` (`^8.3.0`) | Cabeceras HTTP de seguridad. |
| `cors` (`^2.8.6`) | Un solo origen permitido, leído de `CORS_ORIGIN`; nunca `*`. |
| Autorización por rol | Middleware que verifica el rol en cada endpoint (`403 ACCESO_DENEGADO`) y filtrado por propietario con el usuario del token. |
| Autorización con PIN | Operaciones sensibles (cambios en productos enviados, descuentos, ajustes de inventario) exigen el PIN de quien tiene autoridad; los fallos se auditan. |
| Validación en el servidor | Un esquema `zod` por endpoint; los datos inválidos responden `400 VALIDACION`. |
| Base de datos | Restricciones `CHECK`, índices únicos y triggers que impiden modificar o borrar `auditoria` y `movimiento_inventario`. |
| Arranque en producción | El backend no arranca si `JWT_SECRET` falta, tiene menos de 64 caracteres o conserva el marcador de ejemplo, y escucha solo en `127.0.0.1`. |

## Requisitos previos

Para ejecutar el proyecto en una computadora con Windows:

- **Node.js 24 LTS** (incluye `npm`).
- **PostgreSQL 17** y **pgAdmin 4**.
- **Visual Studio Code** con las extensiones **Live Server** (para abrir el frontend) y **REST Client** (opcional, para las pruebas manuales).
- **Git**, para clonar el repositorio.
- **PowerShell** (todos los comandos de esta guía se escriben ahí).

## Instalación y ejecución local

### a) Clonar el repositorio

```powershell
git clone <URL_DEL_REPOSITORIO>
cd <CARPETA_DEL_REPOSITORIO>
```

### b) Crear las bases de datos y cargar los datos

1. En pgAdmin 4, crear dos bases vacías:
   - `proyecto_db`: base de desarrollo.
   - `proyecto_db_test`: base de las pruebas automatizadas (se crea una sola vez; las pruebas la recargan solas).
2. Seleccionar la base `proyecto_db` → **Tools → Query Tool → Open File** → `database/schema.sql` → **F5**.
3. En el mismo Query Tool, abrir `database/seed.sql` y ejecutarlo con **F5**.

`schema.sql` se puede ejecutar varias veces (borra y vuelve a crear las tablas), y `seed.sql` se ejecuta siempre justo después.

Opcional: para comprobar las restricciones de la base, abrir `database/pruebas_negativas.sql` y ejecutar **una sentencia a la vez** (seleccionarla con su comentario y presionar F5). Todas deben fallar; el error aparece en la pestaña "Messages".

### c) Crear el archivo `backend/.env`

Desde la raíz del proyecto:

```powershell
cp backend/.env.example backend/.env
```

Luego abrir `backend/.env` y reemplazar los marcadores. Ejemplo **genérico** para desarrollo (no uses estos marcadores tal cual):

```dotenv
NODE_ENV=development
PORT=4000
DATABASE_URL=postgresql://<tu_usuario_de_postgres>:<tu_contraseña_de_postgres>@localhost:5432/proyecto_db
DATABASE_URL_TEST=postgresql://<tu_usuario_de_postgres>:<tu_contraseña_de_postgres>@localhost:5432/proyecto_db_test
JWT_SECRET=<clave_secreta_de_al_menos_64_caracteres>
JWT_EXPIRES_IN=12h
CORS_ORIGIN=http://127.0.0.1:5500
RESERVAS_TAREA_ACTIVA=true
RESERVAS_TAREA_INTERVALO_SEGUNDOS=60
```

| Variable | Qué representa |
|---|---|
| `NODE_ENV` | Entorno: `development` (por defecto) o `production`. El valor `test` lo pone Jest por sí solo; no escribirlo. |
| `PORT` | Puerto del backend (`4000`). |
| `HOST` | Opcional. Dirección de escucha; si falta, todas las interfaces en desarrollo y `127.0.0.1` en producción. |
| `DATABASE_URL` | Conexión a la base de la aplicación. Si la contraseña tiene caracteres especiales (`@ : / ? # %`…), deben ir codificados (por ejemplo, `@` como `%40`). |
| `DATABASE_URL_TEST` | Conexión a la base de pruebas. Su nombre debe terminar en `_test` y debe ser distinta de `DATABASE_URL`, o las pruebas no tocan nada. No se usa en producción. |
| `JWT_SECRET` | Clave con la que se firman los tokens de sesión. Es el secreto más importante: mínimo 32 caracteres en desarrollo y 64 en producción. |
| `JWT_EXPIRES_IN` | Duración máxima de un token (por ejemplo, `12h`). La inactividad de 30 minutos la controla el servidor aparte. |
| `CORS_ORIGIN` | Único origen al que el navegador permite llamar a la API: `http://127.0.0.1:5500` (Live Server). En producción queda vacía (mismo origen detrás de Nginx). |
| `RESERVAS_TAREA_ACTIVA` | Opcional. Enciende (`true`, por defecto) o apaga (`false`) la tarea automática de reservas. |
| `RESERVAS_TAREA_INTERVALO_SEGUNDOS` | Opcional. Segundos entre ciclos de la tarea de reservas (10 a 86400; 60 por defecto). |

Para generar una clave segura para `JWT_SECRET`, ejecutar **uno** de estos comandos y copiar el resultado:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

```powershell
openssl rand -base64 48
```

> `backend/.env` contiene secretos: **nunca** se sube al repositorio ni se comparte. `node --watch` no vigila este archivo, así que después de cambiarlo hay que reiniciar el backend.

### d) Instalar dependencias y arrancar el backend

Desde la raíz del proyecto:

```powershell
cd backend
npm install
```

```powershell
npm run dev
```

El backend queda disponible en `http://localhost:4000/api` y se reinicia solo al guardar cambios en el código. Sin reinicio automático: `npm start`.

### e) Abrir el frontend

En VS Code, abrir `frontend/index.html` con **Live Server**. La aplicación queda en `http://127.0.0.1:5500`.

- Usar `127.0.0.1` y no `localhost`: es el único origen que admite `CORS_ORIGIN`.
- No abrir `index.html` con doble clic: los módulos de JavaScript no funcionan desde el sistema de archivos.
- La URL de la API se define en un solo lugar, `frontend/js/config.js`: `http://localhost:4000/api` con Live Server y `/api` en producción.

### f) Ejecutar las pruebas automatizadas

Requisito: la base vacía `proyecto_db_test` creada (paso b) y `DATABASE_URL_TEST` en `backend/.env`. Antes de cada ejecución, `npm test` **recarga automáticamente** `proyecto_db_test` con `schema.sql` y `seed.sql` (`backend/tests/apoyo/prepararBaseDatosPrueba.js`); no hace falta cargarla a mano. Si el nombre de la base no termina en `_test`, o si es la misma que `DATABASE_URL`, la carga se detiene sin tocar nada.

Desde `backend/`:

```powershell
npm test
```

Ejecuta `jest --runInBand` (los archivos corren en serie, porque varias suites recargan la base). Tarda unos 5 minutos.

Auditoría de dependencias (desde `backend/`):

```powershell
npm audit
```

### g) Comprobar que funciona

Con el backend en ejecución, abrir en el navegador o consultar:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

Respuesta esperada si el backend y la base de datos responden:

```json
{ "estado": "ok", "base_datos": "ok" }
```

Si la base no responde, devuelve `500 ERROR_INTERNO` con el mensaje "El servidor no pudo conectarse con la base de datos." (sin exponer la conexión ni las credenciales).

Después, iniciar sesión en el frontend con uno de los [usuarios de prueba](#usuarios-de-prueba). Para pruebas manuales de la API, ejecutar las peticiones de `backend/tests/api.http` con REST Client; cada bloque de ese archivo indica cómo debe estar la base y la configuración de la tarea de reservas antes de empezar.

## Despliegue en producción

En producción la aplicación corre en una instancia **AWS EC2 t3.medium con Ubuntu LTS**. **Nginx** es lo único expuesto a Internet: atiende los puertos 80/443 con HTTPS (certificado de Let's Encrypt con certbot), sirve los archivos estáticos de `frontend/` y reenvía las rutas `/api` al **backend Node.js 24**, que corre como servicio de **`systemd`** y escucha solo en `127.0.0.1:4000`. **PostgreSQL 17** se instala en el mismo servidor y escucha solo en `localhost`; el Security Group nunca abre los puertos 5432 ni 4000. Debe correr **una sola instancia** del backend, porque las sesiones activas viven en memoria y la tarea de reservas corre dentro del proceso. Las copias de seguridad son diarias con `pg_dump` (365 días de retención) más snapshots de EBS. `schema.sql` nunca se vuelve a ejecutar en producción, porque borra las tablas.

El procedimiento completo, paso a paso, está en [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md).

## Usuarios de prueba

`database/seed.sql` crea estos usuarios para desarrollo y pruebas:

| Id | Usuario | Rol | Estado |
|---|---|---|---|
| 1 | `admin` | Administrador | Activo |
| 2 | `cajero1` | Cajero | Activo |
| 3 | `cajero2` | Cajero | Inactivo |
| 4 | `mesero1` | Mesero | Activo |
| 5 | `mesero2` | Mesero | Activo |
| 6 | `cocina1` | Cocina/Almacén | Activo |

Las **contraseñas y PIN de prueba no se publican en este README**: se entregan al docente por un medio privado. Son credenciales conocidas solo para desarrollo, y en producción se cambian **obligatoriamente** apenas la aplicación funciona (`docs/DESPLIEGUE.md`, paso 12: "Cambiar las credenciales conocidas del seed").

## Estructura del repositorio

```
.
├── AGENTS.md          # Reglas del proyecto, comandos y convenciones (también lo lee Claude Code)
├── CLAUDE.md          # Remite a AGENTS.md
├── backend/           # API REST en Node.js + Express
│   ├── .env.example   # Nombres de las variables de entorno, sin valores reales
│   ├── package.json   # Scripts dev, start y test; dependencias
│   ├── src/
│   │   ├── app.js, servidor.js, config.js
│   │   ├── db/          # Pool de PostgreSQL y ayuda para transacciones
│   │   ├── middlewares/ # Autenticación, autorización por rol y validación
│   │   ├── errores/     # Catálogo de 37 códigos y formato único de errores
│   │   ├── auditoria/   # Registro y catálogo de las 24 operaciones auditadas
│   │   ├── pin/         # Autorización con PIN
│   │   ├── peps/        # Descuento de inventario PEPS
│   │   └── modulos/     # sesion, usuarios, mesas, pedidos, preparacion, cuentas,
│   │                    # inventario, compras, caja, reservas y auditoria
│   │                    # (cada uno con rutas.js, esquemas.js, servicio.js y repositorio.js)
│   └── tests/         # 48 archivos *.test.js (Jest + Supertest) y api.http (REST Client)
├── database/
│   ├── schema.sql            # Modelo físico de PostgreSQL 17 (re-ejecutable)
│   ├── seed.sql              # Datos de prueba
│   └── pruebas_negativas.sql # Sentencias que deben fallar por las restricciones
├── docs/              # Documentación del proyecto (lista abajo)
└── frontend/
    ├── index.html
    ├── css/styles.css
    └── js/            # config.js, api/ (único uso de fetch), servicios/ (uno por recurso),
                       # ui/ (componentes, PIN, menú por rol), vistas/ (12 pantallas) y app.js
```

### Documentos de `docs/`, por etapa del proyecto

| Etapa | Documento | Contenido |
|---|---|---|
| Análisis | [`ANALISIS_PROYECTO.md`](docs/ANALISIS_PROYECTO.md) | Problemática, objetivos, actores, alcance y reglas de negocio de los 8 procesos. |
| Requisitos | [`REQUISITOS_FUNCIONALES.md`](docs/REQUISITOS_FUNCIONALES.md) | RF-01 a RF-28 con sus criterios de verificación. |
| Requisitos | [`REQUISITOS_NO_FUNCIONALES.md`](docs/REQUISITOS_NO_FUNCIONALES.md) | RNF-01 a RNF-13, ciberseguridad y matriz de autorización por rol. |
| Diseño de datos | [`MODELO_DATOS.md`](docs/MODELO_DATOS.md) | Entidades, atributos, decisiones de diseño D-01 a D-38 y modelo físico. |
| Diseño de la API | [`API_CONTRATO.md`](docs/API_CONTRATO.md) | Convenciones, formato de errores (37 códigos), endpoints E-01 a E-47, validaciones y auditoría. |
| Diseño de la API | [`openapi.yaml`](docs/openapi.yaml) | Los mismos endpoints en formato OpenAPI 3.0.3. |
| Diseño del frontend | [`DISENO_FRONTEND.md`](docs/DISENO_FRONTEND.md) | Identidad visual, componentes, estructura del frontend y cómo probarlo. |
| Diseño del frontend | [`MAPA_NAVEGACION.md`](docs/MAPA_NAVEGACION.md) | Pantallas por rol y endpoints que usa cada pantalla. |
| Infraestructura | [`INFRAESTRUCTURA.md`](docs/INFRAESTRUCTURA.md) | Comparación de proveedores, motor de base de datos, stack elegido y entornos. |
| Despliegue | [`DESPLIEGUE.md`](docs/DESPLIEGUE.md) | Guía de producción paso a paso: EC2, Node.js, PostgreSQL, Nginx, systemd, HTTPS, copias y actualización. |
| Pruebas | [`USUARIOS_PRUEBA.md`](docs/USUARIOS_PRUEBA.md) | Usuarios del seed para desarrollo y pruebas. |
| Validación | [`INFORME_VALIDACION.md`](docs/INFORME_VALIDACION.md) | Evaluación de requisitos, seguridad y endpoints con su evidencia, y acciones pendientes. |

## Pruebas y calidad

| Tipo | Qué cubre | Dónde |
|---|---|---|
| **Automatizadas** (Jest + Supertest) | Los 47 endpoints sobre `proyecto_db_test`: respuestas exactas, casos `400`, `401`, `403`, `404` y `409`, auditoría, atomicidad (un fallo a mitad de camino no deja cambios) y concurrencia (operaciones simultáneas sobre la misma mesa, cuenta, turno o insumo). Incluye 50 ajustes PEPS en paralelo sin inconsistencias (RNF-06). | `backend/tests/` |
| **Funcionales manuales** | Peticiones a la API con REST Client, organizadas en bloques con sus condiciones previas. | `backend/tests/api.http` |
| **De seguridad** | Credenciales inválidas, bloqueo tras 5 intentos, caducidad por inactividad, cierre de sesión, permisos por rol, filtrado por propietario, PIN inválido o sin autoridad, ausencia de hashes y PIN en respuestas, auditoría y logs, y CORS. | Suites `sesion/`, `middlewares/`, `pin/`, `usuarios/`, `health/` y las de cada módulo |
| **De la base de datos** | Sentencias que deben ser rechazadas por las restricciones y triggers (por ejemplo, borrar una fila de auditoría). | `database/pruebas_negativas.sql` (se ejecuta a mano) |
| **Dependencias** | `npm audit`: 0 críticas, 0 altas y 18 moderadas, todas en dependencias de desarrollo de Jest; `npm audit --omit=dev` da 0. | `backend/` |

**Cantidad de pruebas automatizadas:** el código de pruebas tiene **48 archivos `*.test.js`** con **599 definiciones de prueba** (`test`), de las cuales 53 son parametrizadas (`test.each`) y generan varios casos cada una. Según el resultado que reportó el equipo en el informe de validación, la ejecución completa da **48 de 48 suites y 844 de 844 pruebas aprobadas** (421 s).

### Resumen del informe de validación

`docs/INFORME_VALIDACION.md` (2026-11-28) evaluó la versión final con revisión estática de documentos, código y pruebas:

| Grupo | Requisitos | Cumplidos (Sí) | Parciales | Sin evidencia | % sobre el total | % sobre los comprobables |
|---|---|---|---|---|---|---|
| Funcionales (RF-01 a RF-28) | 28 | 27 | 1 | 0 | 98,2 % | 98,2 % |
| No funcionales (RNF-01 a RNF-13) | 13 | 5 | 1 | 7 | 42,3 % | 91,7 % |
| Seguridad (S-01 a S-25) | 25 | 21 | 1 | 3 | 86,0 % | 97,7 % |
| **Total** | **66** | **53** | **3** | **10** | **82,6 %** | **97,3 %** |

- Endpoints del contrato: **47 de 47** implementados con el método, la ruta y los roles indicados.
- El único requisito funcional parcial es RF-08 (la pantalla de cocina se refresca cada 10 s).
- Lo "sin evidencia" depende de la prueba de aceptación final (rendimiento, compatibilidad, responsive, usabilidad) o de producción (HTTPS, red, copias de seguridad, disponibilidad).
- Defectos abiertos: DEF-01 (severidad baja: un ejemplo del contrato no coincide con el seed) y la limitación latente de DEF-10 (ver la sección siguiente).

## Uso de la IA en el proyecto

Trabajamos con dos herramientas de IA: un **chat de IA como consultor** para el análisis, los requisitos, el diseño y las decisiones, y **Claude Code** conectado a la carpeta local del proyecto para generar el código, las pruebas y la documentación técnica. La IA también actuó como evaluadora de calidad en el informe de validación (`docs/INFORME_VALIDACION.md` lo declara en su encabezado).

### ¿En qué tareas la IA fue más útil y en cuáles cometió más errores?

**Donde más nos ayudó:**

- **Documentación por etapas.** Generamos el análisis, los requisitos, el modelo de datos, el contrato de API (47 endpoints y 37 códigos de error) y su versión `openapi.yaml`, y la IA mantuvo el historial de cambios de cada documento en cada iteración.
- **Esquema de la base de datos.** `schema.sql` con restricciones `CHECK`, índices únicos parciales (una mesa con un solo pedido abierto, un cajero con un solo turno abierto) y triggers de solo inserción para la auditoría.
- **Endpoints y pruebas.** Los 47 endpoints, módulo por módulo, junto con 48 archivos de pruebas que cubren atomicidad y concurrencia, algo que habría sido muy lento escribir a mano.
- **Guía de despliegue.** `DESPLIEGUE.md` está escrita para que un compañero despliegue en EC2 sin usar la IA.
- **Propuestas útiles.** Algunas reglas que no estaban en los requisitos las propuso la IA y las aprobamos: contraseña mínima de 8 caracteres (D-34), el administrador no puede desactivarse a sí mismo (D-35), referencia de pago única (D-25) y paginación de la auditoría (`API_CONTRATO.md` §7.6).

**Donde más se equivocó: las reglas de negocio finas**, sobre todo en los casos donde dos procesos se cruzan:

- **DEF-06 (pedidos frente a la cuenta):** el código generado permitía cambiar o anular productos de un pedido sin considerar los pagos ya registrados en su cuenta. Así podía quedar un saldo negativo o una cuenta abierta con saldo 0 que ningún pago podía cerrar. Lo resolvimos con la decisión D-36 y el código de error nuevo `CAMBIO_AFECTA_CUENTA` (`API_CONTRATO.md` v1.5).
- **DEF-10 (PIN repetido):** el defecto más grave, explicado más abajo.
- **DEF-08 (frontend):** en `vistas/pedidos.js` el listener de los botones −/+ se agregaba al cuerpo reutilizado del modal y se acumulaba uno nuevo cada vez que se abría.
- **DEF-09 (frontend):** las tablas anchas ensanchaban la página y la parte sobrante quedaba recortada, por una regla de CSS (`min-width` del contenedor flex).
- **Pruebas que dependían del orden:** `preparacion/pendientes.test.js` recargaba la base solo una vez al inicio, y al ejecutar las pruebas en orden aleatorio (`--randomize`) fallaban 5 de sus 8 pruebas. Se corrigió en la iteración 11.
- **Diferencias con el contrato:** en la versión 1.1 de `API_CONTRATO.md` tuvimos que corregir el código de error de `POST /pedidos` para una mesa ocupada, porque el catálogo de errores y la descripción del endpoint no decían lo mismo.

### ¿Qué documentos o reglas de AGENTS.md mejoraron más el código generado?

**Documentos:**

- **`API_CONTRATO.md`** fue el que más ayudó: fija ruta, método, roles, campos, códigos de error y, sobre todo, el **orden de comprobación** de cada endpoint (por ejemplo, 400 → 404 → 403 → 409). Con eso el código generado respondía igual que el contrato y las pruebas sabían exactamente qué esperar.
- **`MODELO_DATOS.md`** y sus decisiones D-01 a D-38: cada regla que no estaba en los requisitos quedó escrita como decisión, y la IA podía citarla en lugar de inventarla.
- **`database/schema.sql`**, usado tal cual y sin ORM (`INFRAESTRUCTURA.md` §6): la base es la última barrera aunque el código falle, y la IA no podía "regenerar" tablas a su gusto.
- **`REQUISITOS_NO_FUNCIONALES.md`** §3 (matriz de autorización): definió los roles de cada endpoint sin ambigüedad.

**Reglas de `AGENTS.md`:**

- **"Usa solo lo documentado"** y **"Si dos documentos se contradicen, no elijas uno: informa la diferencia al equipo"**: frenaron que la IA inventara campos, códigos o comportamientos. Cuando algo no estaba definido, la IA lo dejaba como limitación conocida o lo proponía como decisión (por ejemplo, el ajuste positivo de un insumo sin capas, que sigue pendiente).
- **"Presenta un plan y espera la aprobación del equipo antes de generar código"**: nos dio un punto de control antes de cada cambio.
- **"Un proceso a la vez"**: cada cambio tocaba un solo módulo y su carpeta de pruebas, lo que hacía las revisiones manejables.
- **"Definición de terminado"**: obligaba a probar los casos 400, 401, 403 y 409, la auditoría y la atomicidad provocando un fallo a mitad de camino.
- **Las reglas de seguridad numeradas con su forma de verificación** (por ejemplo, consultas SQL siempre parametrizadas, CORS nunca `*`, PIN y contraseñas nunca en logs ni auditoría): cada una se convirtió en pruebas concretas.

### ¿Qué defecto importante detectamos en el código generado por la IA?

**DEF-10, severidad alta: un cajero podía autorizar como administrador.**

- **Qué pasaba:** el backend identifica a quien autoriza con PIN comparándolo con el `pin_hash` de los usuarios activos y se queda con la **primera coincidencia por `id`** (`src/pin/verificarPin.js`). La gestión de usuarios generada no impedía que dos usuarios tuvieran el mismo PIN. Si un cajero tenía el mismo PIN que el administrador, la autorización se atribuía al administrador (el de menor `id`), y el cajero podía aprobar descuentos o acciones reservadas al administrador.
- **Por qué no lo detectaba la base de datos:** cada hash bcrypt lleva su propia sal, así que dos PIN iguales producen hashes distintos y un índice único no sirve.
- **Cómo se corrigió:** con la decisión **D-37** (aprobada el 2026-11-27). Al crear o modificar un usuario, el PIN nuevo se compara con bcrypt contra el de **todos** los demás usuarios, activos e inactivos; si coincide, se rechaza con `400 VALIDACION` ("Este PIN no está disponible. Elija otro.") sin revelar de quién es, y el intento se audita sin el PIN. Las asignaciones simultáneas se serializan con un bloqueo de PostgreSQL (`pg_advisory_xact_lock`). Además, solo el administrador y el cajero pueden tener PIN, y al pasar un usuario a mesero o cocina su PIN se borra.
- **Lo que queda:** un PIN repetido insertado por SQL directo, fuera de la API, todavía no se detecta. Por eso DEF-10 figura como "corregido de forma preventiva" con una limitación latente, y el informe de validación recomienda no asignar nunca PIN por SQL directo.
- **Cómo se detectó:** los documentos del proyecto no registran el momento ni la forma exacta de la detección; solo registran el defecto, su causa y su corrección. Las pruebas de `usuarios/` cubren hoy el rechazo del PIN no disponible, su auditoría y la asignación simultánea del mismo PIN.

### ¿Qué haríamos distinto en un próximo proyecto con IA?

1. **Implementar un proceso por iteración con copia de respaldo del backend antes de cada una.** Trabajar módulo por módulo (iteraciones 3 a 11) funcionó; la copia previa permite volver atrás si la IA rompe algo fuera de su módulo.
2. **Definir el contrato de API y el modelo de datos antes de generar código.** Todo lo que estaba escrito salió bien a la primera; los defectos aparecieron donde el contrato no decía qué hacer (DEF-06, DEF-10), y ahí tuvimos que crear decisiones nuevas sobre la marcha.
3. **Revisar siempre el código generado con pruebas**, incluyendo concurrencia y atomicidad. Muchos errores solo aparecen cuando dos operaciones ocurren a la vez (dos pagos sobre el mismo saldo, un pago contra un cierre de caja).
4. **Pensar desde el principio en los cruces entre procesos** (pedido ↔ cuenta, usuarios ↔ PIN ↔ sesiones) y pedirle a la IA que liste los casos límite antes de programar.
5. **Ejecutar las pruebas en orden aleatorio desde el inicio** (`--randomize`), para detectar pruebas que dependen de otras, y que cada suite prepare su propio estado.
6. **Llevar un registro de defectos dentro del repositorio** desde el primer día. El informe de validación tuvo que usar un resumen entregado por el equipo porque el proyecto no tiene un archivo propio de defectos.
7. **Medir pronto los requisitos no funcionales** (rendimiento, responsive, compatibilidad), en lugar de dejarlos para el final: hoy son el grueso de lo que no tiene evidencia.
