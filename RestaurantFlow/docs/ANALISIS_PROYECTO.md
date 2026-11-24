# Análisis del Proyecto

**Proyecto:** Sistema de Gestión de Restaurantes
**Nombre provisional:** RestaurantFlow
**Documento:** Análisis del Proyecto
**Versión:** 2.2
**Estado:** Análisis validado (Alcance y reglas de negocio definidas para V 1.0; reglas complementadas en el Laboratorio 13)

> **Novedades de la versión 2.2.** Se completaron reglas de negocio que estaban abiertas y que se definieron al diseñar el modelo de datos. Los cambios se marcan con **(v2.2)** y se resumen en la sección 7. El detalle técnico está en `MODELO_DATOS.md`, sección 6.2.

---

## 1. Descripción de la problemática

### 1.1. Situación actual
Los restaurantes necesitan coordinar múltiples operaciones diarias, como la recepción de pedidos, la administración de mesas, la preparación y entrega de alimentos, el cobro a los clientes, el control de inventario y el abastecimiento de insumos.

Cuando estas actividades se gestionan manualmente o mediante herramientas no integradas, pueden presentarse errores en los pedidos, retrasos en la preparación, dificultades para coordinar al personal, confusiones en las cuentas, diferencias de inventario y problemas para conocer el estado de las operaciones.

Estas dificultades pueden afectar la experiencia del cliente, la productividad del personal y el control administrativo del establecimiento.

### 1.2. Problemas identificados
Las principales áreas problemáticas que se resuelven con el sistema son:
* Registro y seguimiento de pedidos.
* Coordinación entre el personal de atención y la cocina.
* Control de disponibilidad y asignación de mesas.
* Gestión de cuentas y pagos.
* Control de existencias y consumo de insumos.
* Gestión de compras y recepción de productos.
* Conciliación de caja al cierre de la jornada.
* Administración de reservas de clientes.

### 1.3. Usuarios beneficiados
Los beneficiarios directos (usuarios del sistema) son:
* Meseros y personal de atención.
* Cocineros y responsables de cocina.
* Cajeros.
* Recepcionistas o anfitriones.
* Encargados de almacén y compras.
* Administradores o propietarios del restaurante.
*(Nota: Los clientes son beneficiarios indirectos, ya que no interactuarán directamente con la aplicación en esta versión).*

---

## 2. Objetivo de la solución

### 2.1. Objetivo general
Desarrollar una aplicación de software que permita agilizar y centralizar los principales procesos operativos de un único restaurante, facilitando la gestión de pedidos, mesas, preparación y entrega de alimentos, cuentas, pagos, inventario, compras, cierre de caja y reservas.

La solución buscará mejorar la coordinación entre las áreas del restaurante, reducir errores operativos y facilitar el acceso a información actualizada para la toma de decisiones.

### 2.2. Objetivos específicos
* Facilitar el registro y seguimiento de pedidos mediante dispositivos móviles.
* Mejorar la coordinación entre meseros y cocina con pantallas en tiempo real.
* Mantener información actualizada sobre la disponibilidad de las mesas.
* Facilitar el cálculo de cuentas, divisiones y el registro de pagos.
* Mejorar el control de las existencias de insumos mediante el descuento automático (recetario).
* Registrar las compras y la recepción directa de productos.
* Facilitar el cierre ciego y la conciliación de caja por turnos.
* Permitir la administración interna de reservas de los clientes.

---

## 3. Actores involucrados

| Actor | Responsabilidades principales |
| :--- | :--- |
| **Mesero** | Registrar pedidos, consultar su estado, gestionar la atención de las mesas y actualizar entregas. |
| **Cocinero** | Consultar pedidos pendientes de preparación y marcar los platos como "Listos". |
| **Cajero** | Consultar cuentas, registrar pagos (con o sin división) y realizar aperturas y cierres de caja. |
| **Recepcionista o anfitrión** | Registrar reservas y asignar mesas en el sistema. |
| **Encargado de almacén/compras** | Registrar el ingreso de mercancía y facturas de proveedores. |
| **Administrador** | Supervisar la operación, autorizar modificaciones/descuentos con PIN, gestionar ajustes de stock y conciliar diferencias de caja. |

**Actores y roles (v2.2).** Los seis actores trabajan con los **4 roles fijos** del sistema (sección 5.2): el Recepcionista o anfitrión usa el rol **Mesero**, y el Cocinero y el Encargado de almacén/compras usan el rol **Cocina/Almacén**.

---

## 4. Procesos identificados (Reglas de Negocio V1.0)

### 4.1. Gestión de pedidos
* **Objetivo:** registrar y administrar los pedidos realizados por los clientes.
* **Operaciones y Reglas:**
  * **Estados:** Registrado, En Preparación, Listo y Entregado. Un producto también puede quedar **Anulado** si se retira antes de entregarse (v2.2).
  * **Modificaciones:** Solo se permite agregar, modificar o retirar productos libremente en estado "Registrado". En estados posteriores requiere PIN de Administrador/Cajero.
  * **Productos nuevos (v2.2):** agregar un producto nuevo a un pedido ya enviado no requiere PIN; entra como "Registrado" y se envía a cocina por separado. Un producto ya entregado no se modifica ni se anula.
  * **Interacción:** Registro exclusivo por el personal. No hay pedidos directos de clientes.

### 4.2. Gestión de mesas
* **Objetivo:** controlar la disponibilidad y asignación de las mesas durante el servicio.
* **Operaciones y Reglas:**
  * **Mesas compartidas:** Se maneja operativamente como una sola mesa; la separación se hace mediante "cuentas divididas" al cobrar.
  * **Traslados:** Se permite transferir la totalidad de un pedido/cuenta a una mesa en estado "Libre".
  * **Relación reservas:** Una mesa pasa a estado "Reservada" 2 horas antes de la cita. Pasa a "Ocupada" con el check-in presencial del cliente.
  * **Liberación (v2.2):** la mesa se libera automáticamente cuando su cuenta queda pagada por completo. La liberación manual solo se usa para una mesa ocupada sin consumo.

### 4.3. Gestión de preparación y entrega de pedidos
* **Objetivo:** controlar el flujo de los pedidos desde su recepción en cocina hasta su entrega.
* **Operaciones y Reglas:**
  * **Flujo automático:** El pedido aparece en cocina al enviarse desde el dispositivo del mesero.
  * **Responsables:** Cocina marca como "Listo"; Mesero marca como "Entregado".
  * **Entregas parciales:** El control de estados se maneja por producto individual, permitiendo entregar bebidas antes que los platos fuertes.
  * **Stock insuficiente (v2.2):** al marcar "Entregado" se descuenta el inventario. Si falta algún insumo, la entrega se rechaza sin descontar nada y el Administrador corrige el stock con un ajuste.

### 4.4. Gestión de cuentas y pagos
* **Objetivo:** calcular el importe correspondiente al consumo y registrar pagos.
* **Operaciones y Reglas:**
  * **Flexibilidad:** Permite cuentas divididas (por productos o monto) y pagos parciales combinando métodos (Efectivo, Tarjeta, Transferencia/QR).
  * **Integración y Descuentos:** Registro manual del número de referencia (POS externo). Descuentos bloqueados sin PIN de Administrador. Propinas ingresadas manualmente.
  * **Impuesto (v2.2):** IGV de 18 % (Perú), incluido en los precios de la carta y mostrado desglosado en la cuenta.
  * **Divisiones (v2.2):** la división por productos asigna platos completos a cada pago; para repartir un mismo plato se usa la división por monto. Los pagos solo se registran con un turno de caja abierto, y la referencia es obligatoria en tarjeta y transferencia/QR.

### 4.5. Gestión de inventario de insumos
* **Objetivo:** mantener registro de existencias de ingredientes.
* **Operaciones y Reglas:**
  * **Descuento automático:** Mediante recetas (escandallos) usando modelo PEPS.
  * **Limitaciones V1:** No se controlan lotes ni vencimientos.
  * **Ajustes:** Mermas y desperdicios requieren ajuste manual autorizado exclusivamente por el Administrador.

### 4.6. Gestión de compras y recepción de insumos
* **Objetivo:** registrar el abastecimiento del restaurante.
* **Operaciones y Reglas:**
  * **Ingreso simplificado:** Se registra el proveedor, insumos, cantidades y número de factura/remisión.
  * **Restricciones:** No hay flujo de aprobación de órdenes de compra; el ingreso directo actualiza el inventario y costos.

### 4.7. Cierre de caja y conciliación diaria
* **Objetivo:** registrar el cierre y comparar importes esperados con contabilizados.
* **Operaciones y Reglas:**
  * **Modalidad:** Cierre por Cajero y por Turno.
  * **Cierre ciego:** El cajero declara los montos sin ver el esperado.
  * **Diferencias:** Si hay discrepancias, la caja se cierra como "Observada" y el Administrador aprueba o salda la diferencia.
  * **Apertura y monto esperado (v2.2):** cada turno se abre con un fondo inicial de efectivo. El esperado de cada medio de pago es la suma de pagos y propinas del turno, más el fondo inicial en efectivo. Mientras el turno está abierto, el cajero no ve totales que revelen el esperado.

### 4.8. Gestión de reservas
* **Objetivo:** administrar reservas para una fecha y hora determinadas.
* **Operaciones y Reglas:**
  * **Registro:** Uso exclusivamente interno (sin plataforma online de clientes). La asignación de mesa es manual por el recepcionista.
  * **Tolerancia:** 15 minutos máximos de retraso. Luego pasa a "No Show" (cancelada) y la mesa se libera. Sin pagos anticipados.
  * **Cancelación (v2.2):** si el cliente avisa que no vendrá, la reserva pasa a "Cancelada" y la mesa se libera. El No Show lo marca el sistema automáticamente o el personal manualmente, pero solo pasados los 15 minutos.
  * **Datos del cliente (v2.2):** el cliente no es usuario del sistema; su nombre y teléfono se registran en la reserva.

---

## 5. Observaciones y Alcance

### 5.1. Coherencia de los procesos
Los ocho procesos cubren de extremo a extremo la operativa del restaurante y se incluirán completos en la Versión 1.0, pero con funcionalidades simplificadas en los módulos de inventario y compras para asegurar la adopción inicial del personal.

### 5.2. Requisitos no funcionales generales
* **Arquitectura:** Un solo local (sin multisucursal).
* **Seguridad:** 4 roles fijos (Administrador, Cajero, Mesero, Cocina/Almacén).
* **Rendimiento:** Tiempos de respuesta < 2 segundos para envío de comandas. Soporte de 10 a 20 usuarios simultáneos.
* **Disponibilidad y Respaldo:** 99.9% de uptime horario comercial. Backups diarios en la nube con retención mínima de 12 meses.
* **Dispositivos:** Responsive para Móviles/Tabletas (Meseros), Pantallas Táctiles grandes (Cocina) y PC (Caja/Admin).

---

## 6. Definiciones Estratégicas y de Negocio (Preguntas Resueltas)

A continuación, se documentan las respuestas a las interrogantes estratégicas que definen la versión MVP del sistema:

**6.1. Alcance general**
* **Modelo de negocio:** Dirigido a un único restaurante. No se contempla soporte multisucursal ni en esta ni en versiones posteriores.
* **Interacción del cliente:** Ninguna. Todo el registro de comandas y reservas lo hace el personal.
* **Hardware previsto:** Tabletas/Smartphones (meseros), Monitor/Tablet grande (cocina), Computadora tradicional (caja/administrador).

**6.2. Pedidos, cocina y mesas**
* **Estados de pedido:** Registrado, En Preparación, Listo, Entregado. Controlados a nivel de producto.
* **Modificaciones:** Bloqueadas tras enviar a cocina (requiere PIN).
* **Movimientos:** Se permite dividir cuentas y trasladar pedidos entre mesas.
* **Agregados (v2.2):** agregar productos nuevos a un pedido enviado no requiere PIN.

**6.3. Cuentas y pagos**
* **Medios de pago:** Efectivo, Tarjeta y Billeteras Digitales/Transferencias.
* **Integraciones:** Solo registro manual de la referencia. Sin integración con datáfonos POS en V1.

**6.4. Inventario y compras**
* **Control:** Descuento automático por receta (PEPS). Sin control de lotes ni fechas de vencimiento en V1.
* **Compras:** Ingreso directo al recibir factura. Sin burocracia de "órdenes de compra".

**6.5. Cierre de caja**
* **Procedimiento:** Cierre por cajero y por turno. Cierre ciego para forzar conteo real, escalando diferencias al administrador.

**6.6. Reservas**
* **Procedimiento:** Registro manual interno, sin cobro anticipado, con regla estricta de 15 minutos para caída (No Show).

**6.7. Seguridad y calidad**
* **Capacidad:** Optimizado para un volumen concurrente medio (10-20 usuarios), enfocado en velocidad y alta disponibilidad local.

---

## 7. Historial de cambios

| Versión | Fecha | Cambios |
|---|---|---|
| 2.1 | Noviembre 2026 | Análisis validado con alcance y reglas de negocio de la V1.0. |
| 2.2 | Noviembre 2026 | Laboratorio 13. Se agregó la relación entre actores y roles (§3) y reglas complementarias en §4.1 (estado Anulado, productos nuevos sin PIN), §4.2 (liberación automática), §4.3 (stock insuficiente), §4.4 (IGV 18 %, divisiones, turno abierto, referencia), §4.7 (fondo inicial y monto esperado), §4.8 (cancelación, No Show manual, datos del cliente) y §6.2. Ninguna regla anterior se eliminó. Detalle en `MODELO_DATOS.md` §6.2. |
