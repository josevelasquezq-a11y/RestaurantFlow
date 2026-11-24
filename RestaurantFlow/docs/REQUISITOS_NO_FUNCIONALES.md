# Requisitos No Funcionales y de Ciberseguridad
**Proyecto:** RestaurantFlow – Sistema de Gestión de Restaurantes  
**Versión:** 1.1  
**Fecha:** Noviembre 2026  
**Estado:** Definido según Actividades 3 y 4; matriz de autorización precisada en el Laboratorio 13

> **Novedades de la versión 1.1.** Se agregaron dos reglas de autenticación (sección 2.1) y se precisó la matriz de autorización (sección 3) para que coincida con los requisitos funcionales v2.1 y con el modelo de datos. Las celdas que cambiaron llevan una nota numerada que explica la regla. Los requisitos no funcionales (sección 1) no cambiaron.

---

## 1. Requisitos No Funcionales

| ID     | Categoría       | Requisito                                                                 | Criterio de aceptación |
|--------|-----------------|---------------------------------------------------------------------------|------------------------|
| RNF-01 | Usabilidad      | El sistema deberá mostrar mensajes de error claros y en español cuando ocurra una validación fallida (campos obligatorios vacíos, PIN incorrecto, mesa no disponible, etc.). | El mensaje debe indicar el campo o la acción exacta que falló y cómo corregirla. Verificado en pruebas de validación. |
| RNF-02 | Usabilidad      | Las pantallas de meseros y cocina deberán ser utilizables con una sola mano o mediante toques táctiles, sin requerir teclado físico. | El 100 % de las acciones principales (tomar pedido, marcar listo, entregar) se completan con un máximo de 3 toques. |
| RNF-03 | Rendimiento     | El envío de una comanda desde el dispositivo del mesero hasta la pantalla de cocina deberá completarse en un máximo de **2 segundos** bajo condiciones normales (10-20 usuarios concurrentes). | Medido con herramientas de monitoreo en ambiente de prueba con 15 usuarios simultáneos. |
| RNF-04 | Rendimiento     | Las consultas de estado de mesas, pedidos y cuentas deberán responder en un máximo de **3 segundos**. | Tiempo de respuesta medido desde la solicitud hasta la visualización completa de la información. |
| RNF-05 | Integridad      | No se permitirá registrar ni modificar un pedido, pago, compra o ajuste de inventario si faltan datos obligatorios (mesa, productos, cantidades, método de pago, etc.). | El sistema rechaza la operación y muestra mensaje de error. Verificado mediante pruebas de validación. |
| RNF-06 | Integridad      | El descuento automático de inventario por receta (PEPS) deberá ejecutarse de forma atómica: o se descuenta correctamente o no se registra el consumo. | No deben existir inconsistencias entre el consumo de productos y el stock registrado tras 50 operaciones de prueba. |
| RNF-07 | Compatibilidad  | La aplicación deberá funcionar correctamente en las siguientes plataformas: navegadores Chrome y Edge (últimas 2 versiones), dispositivos Android e iOS (tablets y smartphones) y pantallas táctiles de cocina. | Pruebas de aceptación en cada plataforma sin errores funcionales críticos. |
| RNF-08 | Compatibilidad  | La interfaz deberá adaptarse de forma responsive a resoluciones de móvil (meseros), tablet/pantalla grande (cocina) y PC (caja y administración). | Diseño verificado en al menos 3 resoluciones distintas por tipo de dispositivo. |
| RNF-09 | Mantenibilidad  | El código deberá estar organizado en módulos o componentes con responsabilidades claras y separadas (pedidos, mesas, inventario, caja, reservas, seguridad, etc.). | Un desarrollador nuevo puede ubicar y modificar una funcionalidad específica en menos de 30 minutos sin afectar otros módulos. |
| RNF-10 | Seguridad       | Todas las contraseñas deberán almacenarse utilizando un algoritmo de hash seguro (bcrypt, Argon2 o equivalente) y nunca en texto plano. | Verificación en base de datos: no existen contraseñas legibles. |
| RNF-11 | Seguridad       | El sistema deberá restringir el acceso a las operaciones según el rol del usuario autenticado, validando los permisos en el servidor. | Intentos de acceso no autorizados son rechazados aunque se manipule la interfaz. |
| RNF-12 | Disponibilidad  | El sistema deberá mantener una disponibilidad del **99,9 %** durante el horario comercial del restaurante. | Medido mensualmente; máximo 43 minutos de indisponibilidad al mes en horario laboral. |
| RNF-13 | Respaldo        | Se deberán realizar copias de seguridad diarias de la base de datos en la nube, con retención mínima de 12 meses. | Verificación de existencia y restauración exitosa de al menos un backup de los últimos 30 días. |

---

## 2. Requisitos de Ciberseguridad

### 2.1 Autenticación
- El sistema deberá permitir el inicio de sesión únicamente con credenciales válidas (usuario + contraseña).
- Las contraseñas deberán almacenarse mediante hash seguro (bcrypt o Argon2).
- Las contraseñas deberán tener **al menos 8 caracteres** (agregado en v1.1, D-34).
- Un administrador no podrá desactivarse ni quitarse el rol de administrador a sí mismo, para que el sistema nunca quede sin administrador (agregado en v1.1, D-35).
- Las sesiones deberán caducar automáticamente después de **30 minutos** de inactividad.
- El sistema deberá permitir el cierre de sesión manual en cualquier momento.
- Tras 5 intentos fallidos de inicio de sesión, la cuenta se bloqueará temporalmente durante 15 minutos.

### 2.2 Autorización
El sistema manejará **4 roles fijos**:

| Rol              | Descripción principal |
|------------------|-----------------------|
| **Administrador** | Supervisión total, autorizaciones con PIN, ajustes de stock, conciliación de caja y gestión de usuarios. |
| **Cajero**        | Gestión de cuentas, pagos, aperturas y cierres de caja. |
| **Mesero**        | Registro y seguimiento de pedidos, gestión de mesas y entregas. También lo usan el recepcionista o anfitrión para reservas y check-in. |
| **Cocina/Almacén**| Consulta de pedidos pendientes, marcado de platos listos, consulta de inventario y registro de ingresos de mercancía. Lo usan el cocinero y el encargado de almacén/compras. |

No se crean roles adicionales: los puestos de Recepcionista y Encargado de almacén usan los roles Mesero y Cocina/Almacén, respectivamente.

La verificación de permisos se realizará **siempre en el servidor**.

### 2.3 Registro de eventos (Auditoría)
El sistema deberá registrar automáticamente las siguientes acciones relevantes:
- Inicio y cierre de sesión
- Creación, modificación y anulación de pedidos
- Cambios de estado de productos (Listo / Entregado)
- Registro de pagos y divisiones de cuenta
- Ajustes de inventario y mermas
- Aperturas y cierres de caja
- Autorizaciones con PIN (de Administrador o Cajero), incluidos los intentos con PIN incorrecto
- Creación, cancelación, check-in y No Show de reservas
- Recepciones de mercancía, conciliaciones de caja y gestión de usuarios

**Datos a registrar por cada evento:**
- Fecha y hora
- Usuario e identificador del rol
- Operación realizada
- Resultado (éxito / fallo)
- Identificador del registro afectado (pedido, mesa, pago, etc.)

**Prohibido almacenar:** contraseñas, PIN de autorización en texto plano o datos de tarjetas de crédito.

---

## 3. Matriz de Autorización

| Operación                                      | Administrador | Cajero | Mesero | Cocina/Almacén |
|------------------------------------------------|---------------|--------|--------|----------------|
| Iniciar sesión                                 | Sí            | Sí     | Sí     | Sí             |
| Registrar pedidos                              | Sí            | No     | Sí     | No             |
| Modificar / anular pedidos (estado Registrado) | Sí            | No     | Sí     | No             |
| Agregar productos nuevos a un pedido ya enviado ⁽¹⁾ | Sí        | No     | Sí     | No             |
| Modificar pedidos después de enviados a cocina | Sí (con PIN)  | Sí (con PIN) | Solo con PIN de Administrador o Cajero ⁽²⁾ | No |
| Consultar pedidos ⁽³⁾                          | Sí (todos)    | Sí (todos) | Sí (solo los suyos) | Solo pantalla de cocina |
| Consultar pedidos pendientes de cocina         | Sí            | No     | Sí     | Sí             |
| Marcar productos como "Listo"                  | Sí            | No     | No     | Sí             |
| Marcar productos como "Entregado"              | Sí            | No     | Sí     | No             |
| Gestionar mesas (asignar, liberar, trasladar) ⁽⁴⁾ | Sí         | No     | Sí     | No             |
| Registrar reservas, check-in, cancelación y No Show ⁽⁵⁾ | Sí  | No     | Sí     | No             |
| Consultar cuentas                              | Sí            | Sí     | Sí (solo lectura) ⁽⁶⁾ | No      |
| Dividir cuentas y registrar pagos ⁽⁶⁾          | Sí            | Sí     | No     | No             |
| Aplicar descuentos ⁽⁷⁾                         | Sí (con PIN)  | Sí (con PIN de Administrador) | No | No |
| Apertura y cierre de caja                      | Sí            | Sí     | No     | No             |
| Consultar sumatoria de pagos por turno ⁽⁸⁾     | Sí            | Sí (de sus turnos) | No | No       |
| Conciliar diferencias de caja                  | Sí            | No     | No     | No             |
| Consultar existencias e historial de inventario ⁽⁹⁾ | Sí       | No     | No     | Sí             |
| Registrar compras / ingreso de mercancía       | Sí            | No     | No     | Sí             |
| Realizar ajustes de inventario / mermas ⁽¹⁰⁾   | Sí (con su propio PIN) | No | No | No           |
| Gestionar usuarios y roles                     | Sí            | No     | No     | No             |
| Consultar registros de auditoría               | Sí            | No     | No     | No             |

**Notas de la matriz (versión 1.1):**

1. **Agregar productos nuevos** a un pedido que ya fue enviado a cocina **no** requiere PIN: el producto nuevo entra como "Registrado" y se envía por separado (RF-03, D-19).
2. **Modificar o retirar productos ya enviados:** el mesero no puede hacerlo por sí solo. Puede iniciar la operación desde su dispositivo, pero solo se acepta si un Administrador o Cajero escribe su PIN en ese momento. Quedan registrados quién ejecutó y quién autorizó (RF-03, D-26).
3. **Consulta de pedidos:** según RF-02, cada rol ve solo lo que le corresponde. El mesero ve sus propios pedidos y Cocina/Almacén solo la pantalla de cocina.
4. **Mesas:** el Cajero no gestiona mesas manualmente. La mesa se libera sola cuando la cuenta queda pagada por completo (RF-07, D-03).
5. **Reservas:** todos los usuarios con rol Mesero pueden registrar reservas y hacer check-in, cancelación y No Show (este último solo pasados los 15 minutos de tolerancia). Reemplaza la nota anterior, que lo condicionaba a la función de recepcionista (D-01, D-22, D-30).
6. **Cuentas:** la fila original "Consultar y dividir cuentas" se separó en dos. El Mesero solo consulta. La división se hace al registrar cada pago (por monto o por productos), y eso lo hacen solo el Cajero y el Administrador (RF-12, D-04, D-28).
7. **Descuentos:** el Cajero puede aplicar un descuento, pero el PIN que lo autoriza debe ser siempre **de un Administrador**, como indica RF-11. Un PIN de Cajero se rechaza (D-27).
8. **Sumatoria de pagos:** mientras su turno está abierto, el Cajero ve la lista de sus pagos pero no los totales por medio de pago, para no romper el cierre ciego (RF-21, RF-22, D-31).
9. **Inventario:** fila nueva, tomada de los actores de RF-15 y RF-18.
10. **Ajustes de inventario:** solo los realiza el Administrador, que los confirma escribiendo su propio PIN (RF-17, D-29).

El detalle de cada decisión (D-xx) está en `MODELO_DATOS.md`, sección 6.2, y los permisos por endpoint en `API_CONTRATO.md`, sección 3.

---

## 4. Historial de cambios

| Versión | Fecha | Cambios |
|---|---|---|
| 1.0 | Noviembre 2026 | Versión inicial. |
| 1.1 | Noviembre 2026 | Laboratorio 13. Se agregaron la longitud mínima de contraseña y la protección del administrador (§2.1), y se precisaron la descripción de los roles (§2.2) y la lista de eventos de auditoría (§2.3). En la matriz (§3), la fila "Consultar y dividir cuentas" se separó en dos; se agregaron las filas de agregar productos, consulta de pedidos, sumatoria de pagos e inventario; y se aclararon las celdas con PIN. Todos los cambios están explicados en las notas de la matriz. |

---

**Fin del documento**
