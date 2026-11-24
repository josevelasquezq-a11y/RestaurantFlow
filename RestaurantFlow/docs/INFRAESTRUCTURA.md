# Infraestructura y Base de Datos – RestaurantFlow
 
**Proyecto:** RestaurantFlow – Sistema de Gestión de Restaurantes  
**Versión del documento:** 1.2  
**Fecha:** Noviembre 2026  
**Rol:** Arquitectura de soluciones de infraestructura TI y bases de datos  
**Estado:** Recomendación técnica alineada con decisiones del equipo; stack de la aplicación definido en el Laboratorio 14
 
---
 
## 1. Requisitos tecnológicos
 
### 1.1 Contexto del sistema
RestaurantFlow es una aplicación web orientada a un **único restaurante**. Toda la interacción la realiza el personal interno (Mesero, Cocinero, Cajero, Recepcionista, Encargado de almacén y Administrador). No existen pedidos ni reservas online de clientes.
 
Los procesos críticos son:
 
- Gestión de pedidos (estados por producto: Registrado → En Preparación → Listo → Entregado).
- Gestión de mesas y reservas (estados Libre / Ocupada / Reservada, reglas de 2 h y 15 min de tolerancia).
- Cuentas y pagos (divisiones, pagos parciales, cierre ciego).
- Inventario con descuento automático por receta (método PEPS) de forma **atómica**.
- Auditoría de operaciones sensibles y control de acceso por roles.
### 1.2 Necesidades de hardware y software (derivadas de requisitos)
 
| Categoría              | Requisito / Necesidad                                                                 | Origen |
|------------------------|----------------------------------------------------------------------------------------|--------|
| **Carga concurrente**  | 10–20 usuarios simultáneos (meseros, cocina, caja, admin)                              | RNF-03, Análisis §5.2 |
| **Latencia**           | Envío de comanda a cocina ≤ 2 s; consultas de estado ≤ 3 s                             | RNF-03, RNF-04 |
| **Disponibilidad**     | 99,9 % en horario comercial (máx. ~43 min de indisponibilidad/mes)                     | RNF-12 |
| **Integridad**         | Operaciones atómicas (descuento de inventario PEPS, cierre de cuenta + liberación de mesa) | RNF-06, RF-16 |
| **Seguridad**          | Hash seguro de contraseñas, control de roles en servidor, firewall, backups diarios con retención ≥ 12 meses | RNF-10 a RNF-13, §2 Ciberseguridad |
| **Administración**     | Acceso root/SSH completo para instalar y configurar el stack                           | Decisión del equipo |
| **Sistema operativo**  | Linux (Ubuntu preferido por familiaridad y soporte)                                    | Decisión del equipo |
| **Base de datos**      | Motor que garantice transacciones ACID e integridad referencial entre entidades fuertemente relacionadas | Análisis de datos del dominio |
| **Escalabilidad**      | Capacidad de crecimiento vertical u horizontal sin reescribir la aplicación            | Análisis §5.2 |
| **Dispositivos cliente**| Navegadores Chrome/Edge, Android/iOS (tablets/smartphones) y pantallas táctiles de cocina | RNF-07, RNF-08 |
 
### 1.3 Datos del dominio relevantes para la base de datos
Las entidades principales están altamente interrelacionadas:
 
- Mesas ↔ Pedidos ↔ Productos (por ítem) ↔ Cuentas ↔ Pagos
- Productos ↔ Recetas (escandallos) ↔ Insumos ↔ Movimientos de inventario
- Usuarios ↔ Roles ↔ Auditoría de eventos
- Reservas ↔ Mesas (cambio automático de estado)
Cualquier inconsistencia (por ejemplo, un pago registrado sin liberar la mesa, o un descuento de inventario sin el correspondiente consumo) genera errores operativos graves. Por ello se requiere **integridad referencial fuerte** y **transacciones ACID**.
 
---
 
## 2. Matriz comparativa de proveedores
 
Los datos de la siguiente matriz se tomaron **directamente** de la comparación de proveedores suministrada por el equipo. No se inventaron precios ni características.
 
| Característica                              | Proveedor 1 – Amazon Web Services (AWS) EC2 t3.medium | Proveedor 2 – DigitalOcean Basic Droplet (Premium Intel/AMD) | Proveedor 3 – Hostinger VPS KVM 2 |
|---------------------------------------------|-------------------------------------------------------|--------------------------------------------------------------|-----------------------------------|
| **Proveedor y plan**                        | AWS EC2 t3.medium                                     | DigitalOcean Basic Droplet                                   | Hostinger VPS KVM 2               |
| **Tipo de servicio**                        | IaaS (Instancia EC2)                                  | IaaS / Servidor Virtual Cloud (Droplet)                      | VPS basado en KVM                 |
| **CPU / vCPU**                              | 2 vCPUs (x86_64, burstable)                           | 2 vCPUs (Premium compartidos Intel/AMD)                      | 2 vCPUs (AMD EPYC)                |
| **Memoria RAM**                             | 4 GB                                                  | 4 GB                                                         | 8 GB                              |
| **Almacenamiento**                          | EBS configurable (ej. 30 GB gp3 SSD)                  | 80 GB NVMe SSD local                                         | 100 GB NVMe SSD                   |
| **Sistema operativo**                       | Amazon Linux, Ubuntu, Debian, Red Hat, Windows, etc.  | Ubuntu, Debian, CentOS, Rocky, AlmaLinux, Fedora             | Ubuntu, AlmaLinux, CentOS, Rocky, Debian |
| **Lenguajes / Frameworks**                  | Cualquiera (PHP, Node.js, Python, Java, Go, etc.)     | Cualquiera                                                   | Cualquiera                        |
| **Bases de datos**                          | Instalación libre o AWS RDS                           | Instalación libre o gestionada externa                       | Instalación libre                 |
| **Acceso administrativo**                   | Root completo (SSH + Systems Manager)                 | Root completo (SSH + consola web)                            | Root completo (SSH + terminal)    |
| **Seguridad y respaldos**                   | Security Groups, Snapshots EBS (costo adicional)      | Cloud Firewalls gratuitos, Backups semanales (+20 % costo)   | Firewall gestionado, anti-DDoS, Backups semanales incluidos |
| **SSL/TLS**                                 | Manual (Let's Encrypt) o AWS Certificate Manager      | Manual (Certbot/Let's Encrypt)                               | Manual o paneles de control       |
| **Escalabilidad**                           | Altísima (vertical + auto-scaling horizontal)         | Alta (escalado vertical rápido)                              | Flexible (escalado vertical)      |
| **Costo mensual (USD)**                     | Aprox. $30.37 (sujeto a consumo y EBS extra)          | $24.00 (precio fijo)                                         | $8.99 (promoción 2 años)          |
| **Costo anual estimado (USD)**              | Aprox. $364.44 (varía con transferencia saliente)     | $288.00 (hasta 4 TB transferencia)                           | $107.88 (primer año promocional)  |
| **Limitaciones principales**                | Transferencia y almacenamiento se facturan aparte    | CPU compartido (burstable); cobro por excedente de red       | CPU compartido; requiere periodos largos para tarifa baja |
 
**Notas sobre los datos de costos:**
- Los valores de AWS se indican como **aproximados** en la matriz original y dependen del consumo real (transferencia de datos saliente, volumen de EBS, etc.).
- El precio de Hostinger es promocional y está condicionado a contratación de largo plazo.
- DigitalOcean ofrece precio fijo predecible dentro de los límites de transferencia incluidos.
### 2.1 Compatibilidad con lenguajes, frameworks y motores de BD
Los tres proveedores permiten instalar libremente cualquier stack (Node.js, Python, PHP, Java, etc.) y cualquier motor de base de datos (PostgreSQL, MySQL, MariaDB, MongoDB, etc.) porque ofrecen acceso root. La diferencia no está en la compatibilidad de software, sino en:
 
- Herramientas de seguridad nativas (Security Groups de AWS vs. firewalls gestionados).
- Modelo de facturación y previsibilidad de costos.
- Facilidad de escalado y experiencia previa del equipo (AWS ya se utilizó en laboratorio).
---
 
## 3. Selección del modelo y motor de base de datos
 
### 3.1 Modelo relacional vs. no relacional
 
| Criterio                              | Modelo relacional (SQL)                                      | Modelo no relacional (NoSQL)                          | Evaluación para RestaurantFlow |
|---------------------------------------|--------------------------------------------------------------|-------------------------------------------------------|--------------------------------|
| **Relaciones entre datos**            | Excelente (claves foráneas, joins, integridad referencial)   | Limitada o manual                                     | **Crítico** – mesas, pedidos, cuentas, pagos e inventario están fuertemente conectados |
| **Transacciones ACID**                | Nativas y robustas                                           | Eventuales o limitadas (según motor)                  | **Obligatorio** – descuento PEPS y cierre de cuenta deben ser atómicos (RNF-06) |
| **Estructura de datos**               | Esquema estable y predefinido                                | Flexible / schemaless                                 | Los datos del dominio tienen estructura estable |
| **Consultas complejas**               | SQL potente (agregaciones, reportes de caja, auditoría)      | Dependen del motor; suelen ser más limitadas          | Se requieren consultas de estado, historial de movimientos e informes de cierre |
| **Consistencia**                      | Fuerte                                                       | Eventual en la mayoría de casos                       | Preferible consistencia fuerte para operaciones de caja e inventario |
| **Costo de licencia**                 | Motores open-source gratuitos disponibles                    | Igual                                                 | Sin diferencia relevante |
 
**Conclusión del modelo:**  
El dominio de RestaurantFlow es **inherentemente relacional**. Una base de datos no relacional no aporta ventajas significativas y obligaría a gestionar manualmente la integridad y las transacciones, aumentando el riesgo de inconsistencias (por ejemplo, un pago registrado sin liberar la mesa, o un consumo de inventario sin el correspondiente descuento).
 
### 3.2 Motor de base de datos recomendado: PostgreSQL
 
**Justificación técnica (verificada con los requisitos del proyecto):**
 
1. **Transacciones ACID nativas**  
   Permite que operaciones como “registrar pago + actualizar saldo + liberar mesa” o “marcar producto entregado + descontar insumos por PEPS” se ejecuten de forma atómica. Cumple directamente RNF-06 y las reglas de negocio de cierre de cuenta e inventario.
2. **Integridad referencial fuerte**  
   Claves foráneas, restricciones CHECK y triggers permiten mantener la consistencia entre mesas, pedidos, productos, cuentas, pagos e inventario sin lógica adicional compleja en la aplicación.
3. **Soporte de tipos de datos y extensiones útiles**  
   Tipos numéricos precisos para montos monetarios, arrays, JSONB (si se necesita flexibilidad puntual) y extensiones como `pg_trgm` o `uuid-ossp` sin salir del ecosistema.
4. **Costo y licencia**  
   Completamente gratuito y de código abierto. No genera costos de licencia ni restricciones de uso comercial.
5. **Madurez y herramientas de administración**  
   Excelente soporte de backups (`pg_dump`, `pg_basebackup`), réplicas, monitoreo y recuperación ante desastres. Facilita cumplir RNF-13 (backups diarios con retención ≥ 12 meses).
6. **Compatibilidad con el entorno elegido**  
   Se instala sin restricciones en Ubuntu sobre una instancia EC2 con acceso root (decisión ya tomada por el equipo).
**Alternativas descartadas (y por qué):**
- **MySQL / MariaDB:** También relacionales y ACID, pero PostgreSQL ofrece un modelo de concurrencia (MVCC) y un conjunto de restricciones más robusto para el tipo de integridad que necesitamos.
- **MongoDB u otros documentales:** Flexibilidad de esquema innecesaria; debilidad en transacciones multi-documento y en integridad referencial para este dominio.
---
 
## 4. Infraestructura seleccionada
 
| Componente                    | Selección                                      | Observaciones |
|-------------------------------|------------------------------------------------|---------------|
| **Proveedor de infraestructura** | Amazon Web Services (AWS)                     | Experiencia previa del equipo en laboratorio |
| **Tipo de servicio**          | IaaS – Instancia EC2                          | Control total del sistema operativo y del software |
| **Instancia recomendada (inicial)** | EC2 t3.medium (2 vCPU, 4 GB RAM)             | Suficiente para 10–20 usuarios concurrentes según matriz y requisitos de carga |
| **Sistema operativo**         | Ubuntu Linux (versión LTS actual)             | Acceso root completo; facilita instalación de PostgreSQL y del stack de aplicación |
| **Base de datos**             | PostgreSQL 17 (instalación nativa en la instancia) | Transacciones ACID + integridad referencial |
| **Almacenamiento**            | EBS gp3 (volumen configurable, ej. 30–50 GB iniciales) | Persistente y con posibilidad de snapshots |
| **Seguridad de red**          | AWS Security Groups                           | Control granular de puertos (SSH, HTTP/HTTPS, puerto de PostgreSQL solo desde la propia instancia o bastion) |
| **Backups**                   | Snapshots de EBS + `pg_dump` programado diariamente | Retención mínima de 12 meses (RNF-13) |
| **Certificados SSL/TLS**      | Let's Encrypt (Certbot) o AWS Certificate Manager | Según preferencia de administración |
 
**Arquitectura lógica resumida (sin detallar código):**
- Instancia EC2 con Ubuntu.
- Aplicación web (backend + frontend) escuchando en puertos 80/443.
- PostgreSQL escuchando solo en localhost o en una red privada controlada por Security Groups.
- Backups automatizados (sistema + base de datos).
- Posibilidad futura de mover la base de datos a Amazon RDS si se requiere mayor disponibilidad gestionada, sin cambiar el motor.
---
 
## 5. Justificación técnica y económica
 
### 5.1 Por qué AWS EC2
- **Experiencia previa verificada:** El equipo ya lo utilizó en laboratorio, lo que reduce el riesgo de configuración y el tiempo de puesta en marcha.
- **Control total:** Acceso root permite instalar PostgreSQL y cualquier dependencia sin restricciones de panel de control.
- **Seguridad nativa:** Security Groups ofrecen un firewall a nivel de instancia bien integrado con el resto de servicios AWS.
- **Escalabilidad:** Permite redimensionar la instancia (vertical) o añadir Auto Scaling Groups (horizontal) si la carga crece, sin reescribir la aplicación.
- **Cumplimiento de disponibilidad y backups:** Snapshots de EBS + scripts de `pg_dump` permiten alcanzar el objetivo de 99,9 % y la retención de 12 meses.
**Limitaciones reconocidas (datos de la matriz):**
- El costo de transferencia de datos saliente y del almacenamiento EBS se factura por separado; el valor mensual de ~$30.37 es aproximado y puede variar.
- Requiere mayor conocimiento de administración de sistemas que un VPS con panel simplificado.
### 5.2 Por qué no DigitalOcean ni Hostinger (en esta fase)
- **DigitalOcean:** Precio más predecible y buena relación calidad-precio, pero el equipo ya tiene experiencia y herramientas de seguridad validadas en AWS. El CPU es compartido/burstable, similar a t3.
- **Hostinger:** Costo significativamente menor, pero la tarifa baja está condicionada a contratos largos y el CPU también es compartido. Menor ecosistema de herramientas de seguridad y escalado automático comparado con AWS.
La decisión prioriza **control, seguridad y experiencia previa** sobre el ahorro de costo puro en la fase de proyecto final / MVP.
 
### 5.3 Por qué PostgreSQL (resumen)
- Los datos del restaurante están **fuertemente conectados** (mesas ↔ pedidos ↔ cuentas ↔ pagos ↔ inventario).
- Se requieren **operaciones atómicas** (ej. cobro + liberación de mesa; entrega de producto + descuento PEPS).
- La estructura de datos es **estable**; no se necesita la flexibilidad de un modelo documental.
- Es **gratuito**, open-source y se instala sin restricciones en la instancia EC2 elegida.
### 5.4 Estimación de costos (datos verificados de la matriz + notas)
| Concepto                        | Valor / Nota                                      | Tipo de dato |
|---------------------------------|---------------------------------------------------|--------------|
| Instancia EC2 t3.medium         | Aprox. $30.37 USD/mes                             | Aproximado (matriz) |
| Estimación anual                | Aprox. $364.44 USD                                | Aproximado (matriz) |
| Almacenamiento EBS y transferencia | Facturación adicional según uso                   | Variable |
| PostgreSQL                      | $0 (licencia open-source)                         | Verificado |
| Backups (snapshots + dumps)     | Costo de almacenamiento EBS adicional             | Variable |
 
**Recomendación de seguimiento:**  
Una vez desplegada la instancia, monitorear el consumo real de CPU, memoria, disco y transferencia durante las primeras semanas de pruebas con 10–15 usuarios concurrentes para validar que t3.medium es suficiente o si se requiere un ajuste vertical.
 
---
 
## 6. Stack de la aplicación (agregado en v1.2)
 
Las secciones anteriores definen el servidor y la base de datos. Esta sección define **con qué se construye la aplicación** que corre en ese servidor. Es la referencia de la sección *Stack* de `AGENTS.md`.
 
### 6.1 Criterios de selección
 
La elección parte de lo que el proyecto ya tiene construido, para no rehacer trabajo:
 
| Situación actual del proyecto | Consecuencia para el stack |
|---|---|
| El frontend (prototipo del Laboratorio 13) está hecho en HTML, CSS y JavaScript con módulos nativos, sin framework, y ya tiene una capa de servicios y un archivo único de configuración (`js/config.js`). | Se conserva tal cual. El backend en JavaScript permite que el equipo trabaje en **un solo lenguaje**. |
| `database/schema.sql` ya define todas las tablas con restricciones CHECK, índices únicos parciales (una mesa con un solo pedido abierto, un cajero con un solo turno abierto) y triggers de auditoría inmutable. | El backend debe **usar ese esquema sin regenerarlo**: se descarta un ORM que cree o migre sus propias tablas. |
| Varias operaciones deben ser atómicas y bloquear filas: descuento PEPS al entregar, pago que cierra cuenta + pedido + mesa, cierre ciego de caja (RNF-06). | Se necesita control directo de `BEGIN`, `COMMIT`, `ROLLBACK` y `SELECT … FOR UPDATE`. |
| La guía del laboratorio usa Node.js, Jest, Supertest, REST Client y `npm audit` en sus ejemplos. | Elegir Node.js permite seguir la guía sin adaptarla. |
| El servidor de producción es Ubuntu LTS en EC2 (sección 4) y el desarrollo es local en Windows con PostgreSQL 17 y pgAdmin 4. | Herramientas que se instalan igual en ambos sistemas, sin compilar módulos nativos. |
| El código lo genera la IA y el equipo debe poder leerlo y explicarlo. | Pocas capas, pocas dependencias y consultas SQL visibles. |
 
### 6.2 Comparación de alternativas para el backend
 
| Criterio | Node.js + Express | Python + FastAPI | Java + Spring Boot | PHP + Laravel |
|---|---|---|---|---|
| Mismo lenguaje que el frontend | Sí | No | No | No |
| Coincide con los ejemplos de la guía | Sí | Parcial (pytest, pip-audit) | No | No |
| Usa `schema.sql` tal como está | Sí, con `pg` | Sí, con `psycopg` | Forzado: JPA prefiere generar su esquema | Forzado: Laravel prefiere sus migraciones |
| Control directo de transacciones y bloqueos | Sí | Sí | Sí, con más configuración | Sí |
| Código y archivos que el equipo debe revisar | Pocos | Pocos | Muchos | Medio |
| Instalación en Windows y Ubuntu | Simple | Simple | Requiere JDK y Maven/Gradle | Requiere PHP y Composer |
 
**Decisión:** Node.js con Express, porque es la única alternativa que cumple todos los criterios sin cambiar el frontend, el esquema ni la guía.
 
### 6.3 Stack seleccionado
 
| Capa | Tecnología | Versión | Motivo |
|---|---|---|---|
| Entorno de ejecución | Node.js | 24 LTS (también sirve 26 LTS) | Soporte de seguridad hasta abril de 2028; Node.js 22 termina en abril de 2027. |
| Framework HTTP | Express | 5.x | Es la versión actual de npm y envía los errores de funciones `async` al manejador central sin código adicional. |
| Acceso a datos | `pg` (node-postgres), **sin ORM** | 8.x | Reutiliza `schema.sql` y deja visibles las consultas parametrizadas. |
| Hash de contraseñas y PIN | `bcryptjs` | 3.x | bcrypt en JavaScript puro (sin compilar en Windows); lee los hashes `$2a$` del seed (RNF-10). |
| Tokens de sesión | `jsonwebtoken` (JWT, HS256) | 9.x | El modelo no tiene tabla de sesiones (D-16); la inactividad de 30 min y el cierre de sesión se controlan en el servidor. |
| Validación de entradas | `zod` | 4.x | Un esquema por formulario; genera los `detalles` del error 400 del contrato. |
| Variables de entorno | `dotenv` | 16.x o superior | Secretos fuera del código (`backend/.env`). |
| Seguridad HTTP | `cors` y `helmet` | 2.x y 8.x | CORS solo para el origen del frontend; encabezados de seguridad. |
| Pruebas | Jest + Supertest | 30.x + 7.x | Los de la guía; prueban la app sin levantar el servidor. |
| Pruebas manuales | REST Client (extensión de VS Code) | — | Archivo `backend/tests/api.http`. |
| Frontend | HTML, CSS y JavaScript con módulos nativos | — | Sin cambios: es el prototipo existente. |
| Base de datos | PostgreSQL | 17 | Definido en la sección 3. |
 
### 6.4 Entornos
 
| Entorno | Frontend | Backend | Base de datos |
|---|---|---|---|
| **Desarrollo (Windows, cada integrante)** | Live Server en `http://127.0.0.1:5500` | `npm run dev` en `http://localhost:4000/api` | PostgreSQL 17 local: `proyecto_db` (desarrollo) y `proyecto_db_test` (pruebas automatizadas) |
| **Producción (EC2, Ubuntu LTS)** | Archivos estáticos servidos por Nginx | Node.js 24 mantenido en ejecución por un servicio de `systemd` (o PM2), detrás de Nginx | PostgreSQL 17 nativo, escuchando solo en `localhost` |
 
En producción, **Nginx** atiende los puertos 80/443 con el certificado TLS (sección 4): entrega el frontend y redirige las rutas `/api` al backend en el puerto 4000, que no queda expuesto a Internet. Así el frontend y el backend comparten origen y la comunicación usa HTTPS (RNF-10). La configuración detallada del despliegue se documentará cuando se realice.
 
---
 
## 7. Resumen de la recomendación final
 
| Elemento                  | Decisión                          | Motivo principal |
|---------------------------|-----------------------------------|------------------|
| **Infraestructura**       | AWS EC2 t3.medium + Ubuntu LTS   | Experiencia previa, Security Groups, escalabilidad y control total |
| **Base de datos**         | PostgreSQL 17 (instalación nativa)  | ACID + integridad referencial para datos altamente relacionados y operaciones atómicas |
| **Modelo de datos**       | Relacional                        | Estructura estable y relaciones fuertes del dominio |
| **Backend**               | Node.js 24 LTS + Express 5 + `pg` (sin ORM) | Mismo lenguaje que el frontend, reutiliza `schema.sql` y controla las transacciones |
| **Frontend**              | HTML, CSS y JavaScript nativos (prototipo existente) | Ya construido y conectado a una capa de servicios |
| **Pruebas**               | Jest + Supertest + REST Client    | Herramientas de la guía del laboratorio |
 
Esta combinación cumple los requisitos de rendimiento (≤ 2–3 s), integridad (RNF-06), seguridad, disponibilidad (99,9 %) y respaldos (RNF-13) definidos para RestaurantFlow en su versión 1.0, manteniendo el costo dentro de un rango manejable para un proyecto académico/profesional de un único restaurante.
 
---
 
## Historial de cambios
 
| Versión | Fecha | Cambios |
|---|---|---|
| 1.0 | Noviembre 2026 | Recomendación de infraestructura AWS EC2 + PostgreSQL. |
| 1.1 | Noviembre 2026 | Laboratorio 13. Se fijó la versión del motor: **PostgreSQL 17**, la misma con la que se crearon y probaron `database/schema.sql` y `database/seed.sql`. Para desarrollo local se usa PostgreSQL 17 con pgAdmin 4. |
| 1.2 | Noviembre 2026 | Laboratorio 14. Se agregó la sección 6, **Stack de la aplicación**: criterios, comparación de alternativas, tecnologías con versiones (Node.js 24 LTS, Express 5, `pg` sin ORM, Jest + Supertest) y entornos de desarrollo y producción. El resumen pasó a ser la sección 7 e incluye backend, frontend y pruebas. Las secciones 1 a 5 no cambiaron. |
 
---
 
**Documento elaborado a partir de:**  
- ANALISIS_PROYECTO.md (v2.1)  
- REQUISITOS_FUNCIONALES.md (v2.0)  
- REQUISITOS_NO_FUNCIONALES.md (v1.0)  
- Matriz de comparación de proveedores (suministrada por el equipo)  
- Decisiones explícitas del equipo sobre AWS EC2 + PostgreSQL  
- Laboratorio 14: estructura del prototipo (`DISENO_FRONTEND.md` §6), `database/schema.sql` y `API_CONTRATO.md` (v1.0) para el stack de la aplicación  
**Fin del documento**