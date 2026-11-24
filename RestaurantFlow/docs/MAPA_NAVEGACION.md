# Mapa de navegación

**Proyecto:** RestaurantFlow – Sistema de Gestión de Restaurantes
**Documento:** Mapa de navegación del prototipo conectado a la API simulada
**Versión:** 1.0 (Laboratorio 13, Actividad 4)
**Fecha:** Noviembre 2026

**Documentos relacionados:** `API_CONTRATO.md` (endpoints E-01 a E-47), `DISENO_FRONTEND.md` (identidad visual), `REQUISITOS_NO_FUNCIONALES.md` §3 (matriz de autorización v1.1).

---

## 1. Cómo funciona la navegación

- El prototipo es una sola página (`frontend/index.html`). Cada pantalla es un archivo de `frontend/js/vistas/` que se dibuja dentro del contenido principal; no hay recarga entre pantallas.
- Después de iniciar sesión, todas las pantallas se abren desde el **menú lateral** (en celular, la barra inferior muestra las 4 primeras). El menú se arma según el **rol** del usuario.
- Los formularios secundarios (nueva comanda, cobrar, cierre de caja, etc.) se abren como **ventanas modales** sobre su pantalla.
- Si un rol intenta abrir una pantalla que no le corresponde, vuelve al inicio con un aviso. Esto es solo comodidad: la seguridad real es el `403` del backend en el Laboratorio 5.

## 2. Diagrama de navegación

```mermaid
flowchart LR
    Login["Inicio de sesión<br/>(usuario de prueba)"] --> Dashboard["Inicio (dashboard)"]

    Dashboard --> Pedidos["1. Pedidos"]
    Pedidos --> NuevaComanda["Nueva comanda"]
    Pedidos --> DetallePedido["Detalle del pedido"]
    DetallePedido --> AgregarProducto["Agregar producto"]
    DetallePedido --> ModificarProducto["Modificar o anular producto<br/>(PIN si ya se envió)"]
    DetallePedido --> AnularPedido["Anular pedido"]
    Pedidos --> EnviarCocina["Enviar a cocina"]
    Pedidos --> Entregar["Entregar producto<br/>(descuento de inventario)"]

    Dashboard --> Mesas["2. Mesas"]
    Mesas --> AccionesMesa["Asignar / liberar / check-in"]
    Mesas --> Trasladar["Trasladar pedido"]
    Mesas -.-> Pedidos

    Dashboard --> Cocina["3. Cocina (KDS)"]
    Cocina --> MarcarListo["Marcar listo"]

    Dashboard --> Cuentas["4. Cuentas y pagos"]
    Cuentas --> DetalleCuenta["Detalle de la cuenta<br/>(IGV, pagos, saldo)"]
    DetalleCuenta --> Cobrar["Registrar pago<br/>(por monto o por productos)"]
    DetalleCuenta --> Descuento["Aplicar descuento<br/>(PIN de administrador)"]

    Dashboard --> Inventario["5. Inventario"]
    Inventario --> Historial["Historial de movimientos"]
    Inventario --> Ajuste["Ajuste de stock<br/>(solo administrador, PIN)"]

    Dashboard --> Compras["6. Compras y recepción"]
    Compras --> NuevaRecepcion["Registrar recepción"]
    Compras --> VerRecepcion["Ver recepción"]

    Dashboard --> Caja["7. Caja"]
    Caja --> Apertura["Apertura de caja"]
    Caja --> Cierre["Cierre ciego"]
    Caja --> DetalleTurno["Detalle del turno"]
    Caja --> Conciliacion["Conciliación<br/>(solo administrador)"]

    Dashboard --> Reservas["8. Reservas"]
    Reservas --> NuevaReserva["Nueva reserva"]
    Reservas --> AsignarMesa["Asignar mesa"]
    Reservas --> EstadoReserva["Check-in / cancelar / No Show"]

    subgraph SoloAdmin ["Solo administrador"]
        Usuarios["Gestión de usuarios"]
        Auditoria["Consulta de auditoría"]
    end
    Dashboard --> Usuarios
    Usuarios --> FormUsuario["Crear / editar / activar usuario"]
    Dashboard --> Auditoria
```

## 3. Pantallas por rol

| Pantalla (menú) | Administrador | Cajero | Mesero | Cocina/Almacén |
|---|---|---|---|---|
| Inicio | Sí | Sí | Sí | Sí |
| 1. Pedidos | Sí | Sí (consulta y modificación con PIN) | Sí (solo sus pedidos) | No |
| 2. Mesas | Sí | No | Sí | No |
| 3. Cocina | Sí | No | No | Sí |
| 4. Cuentas y pagos | Sí | Sí | Sí (solo lectura) | No |
| 5. Inventario | Sí (con ajuste) | No | No | Sí (sin ajuste) |
| 6. Compras y recepción | Sí | No | No | Sí |
| 7. Caja | Sí (todos los turnos y conciliación) | Sí (sus turnos) | No | No |
| 8. Reservas | Sí | No | Sí | No |
| Usuarios | Sí | No | No | No |
| Auditoría | Sí | No | No | No |

## 4. Pantallas, accesos y endpoints

Los números E-xx corresponden a la tabla resumen de `API_CONTRATO.md` §3.

| Pantalla | Archivo | Se accede desde | Roles | Endpoints que consume |
|---|---|---|---|---|
| Inicio de sesión | `js/vistas/login.js` | Apertura de la aplicación; «Cerrar sesión» | Público | E-01 POST /auth/login (simulado), E-04 GET /usuarios y E-03 GET /roles (solo para listar usuarios de prueba) |
| Inicio (dashboard) | `js/vistas/dashboard.js` | Inicio de sesión; menú | Todos | Según el rol: E-07 GET /mesas, E-11 GET /pedidos, E-28 GET /insumos, E-41 GET /reservas, E-21 GET /detalles-pedido |
| Pedidos | `js/vistas/pedidos.js` | Menú; Inicio («Ver todas»); Mesas («Ver pedido») | Adm, Caj, Mes | E-11 GET /pedidos, E-18 POST /pedidos/{id}/envios-cocina, E-23 PATCH /detalles-pedido/{id} (entregado) |
| ↳ Nueva comanda | modal en `pedidos.js` | Pedidos → «Nueva comanda» | Adm, Mes | E-07 GET /mesas, E-10 GET /productos, E-13 POST /pedidos |
| ↳ Detalle del pedido | modal en `pedidos.js` | Pedidos → «Ver y modificar» | Adm, Caj, Mes | E-12 GET /pedidos/{id}, E-10 GET /productos |
| ↳ Agregar producto | modal en `pedidos.js` | Detalle del pedido | Adm, Mes | E-14 POST /pedidos/{id}/detalles |
| ↳ Modificar / anular producto | modal en `pedidos.js` + PIN | Detalle del pedido | Adm, Mes; enviado: Adm, Caj, Mes con PIN | E-15/E-16 PATCH /detalles-pedido/{id}, E-17 PATCH /detalles-pedido/{id} (anulado) |
| ↳ Anular pedido | modal en `pedidos.js` | Detalle del pedido | Adm, Mes; con envíos: Adm, Caj, Mes con PIN | E-20 PATCH /pedidos/{id} |
| Mesas | `js/vistas/mesas.js` | Menú; Inicio («Mapa») | Adm, Mes | E-07 GET /mesas, E-08/E-09 PATCH /mesas/{id}, E-44 PATCH /reservas/{id} (check-in) |
| ↳ Trasladar pedido | modal en `mesas.js` | Mesas → mesa ocupada | Adm, Mes | E-07 GET /mesas?estado=libre, E-19 PATCH /pedidos/{id} |
| Cocina (KDS) | `js/vistas/cocina.js` | Menú | Adm, Coc | E-21 GET /detalles-pedido (cada 10 s), E-22 PATCH /detalles-pedido/{id} (listo) |
| Cuentas y pagos | `js/vistas/cuentas.js` | Menú | Adm, Caj, Mes (lectura) | E-24 GET /cuentas |
| ↳ Detalle de la cuenta | modal en `cuentas.js` | Cuentas → «Cobrar» / «Ver» | Adm, Caj, Mes (lectura) | E-25 GET /cuentas/{id} |
| ↳ Registrar pago | modal en `cuentas.js` | Detalle de la cuenta | Adm, Caj | E-27 POST /pagos |
| ↳ Aplicar descuento | modal en `cuentas.js` + PIN | Detalle de la cuenta | Adm, Caj (PIN de Adm) | E-26 PATCH /cuentas/{id} |
| Inventario | `js/vistas/inventario.js` | Menú; Inicio (cocina) | Adm, Coc | E-28 GET /insumos, E-29 GET /movimientos-inventario |
| ↳ Ajuste de stock | modal en `inventario.js` + PIN | Inventario → «Ajuste de stock» | Adm | E-30 POST /ajustes-inventario |
| Compras y recepción | `js/vistas/compras.js` | Menú | Adm, Coc | E-31 GET /proveedores, E-33 GET /recepciones |
| ↳ Ver recepción | modal en `compras.js` | Compras → «Ver» | Adm, Coc | E-34 GET /recepciones/{id} |
| ↳ Registrar recepción | modal en `compras.js` | Compras → «Registrar recepción» | Adm, Coc | E-28 GET /insumos, E-32 POST /proveedores (si es nuevo), E-35 POST /recepciones |
| Caja | `js/vistas/caja.js` | Menú | Adm, Caj | E-36 GET /turnos-caja, E-37 GET /turnos-caja/{id} |
| ↳ Apertura de caja | formulario en `caja.js` | Caja (sin turno abierto) | Adm, Caj | E-38 POST /turnos-caja |
| ↳ Cierre ciego | formulario en `caja.js` | Caja (con turno abierto) | Adm, Caj | E-39 POST /turnos-caja/{id}/arqueos |
| ↳ Conciliación | modal en `caja.js` | Caja → turno observado → «Conciliar» | Adm | E-40 PATCH /turnos-caja/{id} |
| Reservas | `js/vistas/reservas.js` | Menú | Adm, Mes | E-41 GET /reservas, E-44/E-45/E-46 PATCH /reservas/{id} |
| ↳ Nueva reserva | modal en `reservas.js` | Reservas → «Nueva reserva» | Adm, Mes | E-07 GET /mesas, E-42 POST /reservas |
| ↳ Asignar mesa | modal en `reservas.js` | Reservas → «Asignar mesa» | Adm, Mes | E-07 GET /mesas, E-43 PATCH /reservas/{id} |
| Usuarios | `js/vistas/usuarios.js` | Menú | Adm | E-03 GET /roles, E-04 GET /usuarios, E-06 PATCH /usuarios/{id} (activar o desactivar) |
| ↳ Crear / editar usuario | modal en `usuarios.js` | Usuarios → «Crear usuario» / «Editar» | Adm | E-05 POST /usuarios, E-06 PATCH /usuarios/{id} |
| Auditoría | `js/vistas/auditoria.js` | Menú | Adm | E-47 GET /auditoria (filtros y paginación), E-04 GET /usuarios |
| Cerrar sesión | botón del menú lateral | Cualquier pantalla | Todos | E-02 POST /auth/logout (simulado) |

## 5. Estados de cada pantalla

Todas las pantallas y formularios que consultan o guardan datos muestran cuatro estados:

| Estado | Qué ve el usuario |
|---|---|
| Carga | Indicador giratorio con un texto ("Cargando pedidos…"); los botones se desactivan mientras esperan la respuesta. |
| Lista vacía | Título y texto que indican qué hacer ("No hay comandas abiertas. Registre una con «Nueva comanda»"). |
| Éxito | Mensaje emergente verde con lo que ocurrió ("Pedido 15 registrado para la mesa 3"). |
| Error | Recuadro rojo con el `mensaje` del contrato; los campos de `detalles` se marcan debajo de cada control. Sin conexión con la API se indica cómo iniciar JSON Server y se ofrece «Reintentar». |

## 6. Lógica simulada (se reemplaza en el Laboratorio 5)

JSON Server solo guarda y devuelve datos. Lo que en el Laboratorio 5 hará el backend está en `frontend/js/simulacion/servidor.js` y en los servicios, marcado con el comentario `SIMULACIÓN: reemplazar en el Laboratorio 5`:

- Inicio y cierre de sesión (selección de un usuario de prueba y token simulado).
- Autorización por rol en cada servicio (`403 ACCESO_DENEGADO`).
- Verificación de PIN con los PIN de prueba del seed (administrador `1234`, cajero1 `5678`).
- Reglas de negocio con los errores `409` del contrato. La regla principal (escenario 2) es la mesa con pedido abierto (`MESA_CON_PEDIDO`). También se simulan reserva duplicada, pago sin turno abierto, monto mayor que el saldo, referencia duplicada, stock insuficiente y tolerancia del No Show.
- Cálculo de totales, IGV y saldo; cierre automático de cuenta, pedido y mesa; descuento de inventario al entregar (sin capas PEPS); monto esperado del cierre ciego.
- Registro de auditoría (en la API simulada se hace con `POST /auditoria`; en el backend real no existe ese endpoint).

Para conectar el backend real basta con cambiar `API_BASE_URL` en `frontend/js/config.js` y eliminar la carpeta `js/simulacion` junto con las líneas marcadas.
