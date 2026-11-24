# RestaurantFlow — Requisitos Funcionales (Reajustados)

**Versión:** 2.1 (Alineados con Análisis del Proyecto v2.2 y MODELO_DATOS.md v1.3)  
**Proyecto:** Sistema de Gestión de Restaurantes – RestaurantFlow  
**Estado:** Requisitos listos para implementación, alineados con las reglas de negocio V1.0 validadas  
**Alcance:** Un único restaurante. Interacción exclusiva del personal (sin pedidos ni reservas online de clientes).  

> **Novedades de la versión 2.1.** Al diseñar el modelo de datos y el contrato de la API (Laboratorio 13) se detectaron reglas incompletas o que se contradecían entre documentos. Las decisiones del equipo se agregaron a cada requisito como **"Aclaración v2.1"**, explicadas para que el documento se entienda por sí solo. El detalle técnico de cada decisión (identificada como D-xx) está en `MODELO_DATOS.md`, sección 6.2. Ver también el historial de cambios al final.

Los requisitos se organizan por los 8 procesos definidos en el Análisis. Se eliminaron referencias a “Cliente” como actor directo, se incorporaron las reglas de negocio específicas (estados por producto, PIN de autorización, descuento automático PEPS, ingreso directo de compras, cierre ciego, tolerancia de 15 minutos, etc.) y se ajustaron los criterios de verificación.

### Actores y roles del sistema

Los requisitos nombran a los actores según su **puesto** en el restaurante. En el sistema solo existen **4 roles fijos** (RNF §2.2), por lo que cada puesto usa uno de ellos (D-01):

| Actor en los requisitos | Rol con el que inicia sesión |
|---|---|
| Mesero | Mesero |
| Recepcionista o anfitrión | Mesero (todo mesero puede registrar reservas y hacer check-in) |
| Cocinero / Cocina | Cocina/Almacén |
| Encargado de almacén / compras | Cocina/Almacén |
| Cajero | Cajero |
| Administrador | Administrador |

**Autorización con PIN (D-08):** cuando una operación "requiere PIN", la persona que tiene la sesión inicia la acción y un usuario con autoridad (administrador o cajero, según la regla) escribe **su propio** PIN en ese momento. El sistema registra a ambos: quién ejecutó y quién autorizó.

---

### Proceso 1. Gestión de pedidos
**Objetivo:** Registrar y administrar pedidos realizados por el personal (meseros) para clientes atendidos en mesas.

| ID | Actor | Requisito funcional (Operación, Entradas y Reglas) | Criterio de verificación |
| :--- | :--- | :--- | :--- |
| **RF-01** | Mesero | El sistema deberá permitir registrar un pedido asociándolo a una mesa, con productos, cantidades y observaciones. *Regla:* Solo personal autorizado. El pedido inicia en estado “Registrado”. Los productos deben existir en el menú. | Al confirmar un pedido válido, el sistema genera un identificador único, guarda la información y permite consultarlo con estado “Registrado”. |
| **RF-02** | Mesero, Cocinero, Cajero, Administrador | El sistema deberá permitir consultar los pedidos y su estado actual. *Regla:* Cada rol solo ve la información permitida (Mesero: sus mesas; Cocina: pedidos en preparación; etc.). | Al consultar un pedido autorizado, se muestran productos, cantidades, observaciones, estado actual y mesa asociada. |
| **RF-03** | Mesero, Administrador, Cajero | El sistema deberá permitir agregar, modificar o retirar productos/cantidades/observaciones. *Regla:* Libre solo en estado “Registrado”. En estados posteriores requiere PIN de Administrador o Cajero. | Si el estado es “Registrado”, la modificación se aplica. Si el estado es posterior y no se ingresa PIN válido, la operación se rechaza. |
| | | *Aclaración v2.1 (D-19, D-26):* **Agregar un producto nuevo** a un pedido ya enviado **no** requiere PIN: entra como "Registrado" y se envía a cocina por separado. El PIN solo se exige para modificar o retirar productos que ya salieron de "Registrado". Si el mesero necesita hacerlo, puede iniciar la operación, pero solo se acepta con el PIN de un Administrador o Cajero. Los productos ya "Entregado" no se modifican ni se anulan. | Agregar un producto a un pedido enviado no pide PIN. Modificar un producto en preparación sin PIN válido de Administrador o Cajero se rechaza. |

---

### Proceso 2. Gestión de mesas
**Objetivo:** Controlar disponibilidad, asignación y traslados de mesas.

| ID | Actor | Requisito funcional (Operación, Entradas y Reglas) | Criterio de verificación |
| :--- | :--- | :--- | :--- |
| **RF-04** | Mesero, Recepcionista | El sistema deberá permitir consultar las mesas y su estado (Libre, Ocupada, Reservada) con filtros. | La consulta muestra el estado actual de cada mesa. |
| **RF-05** | Mesero, Recepcionista | El sistema deberá permitir asignar una mesa en estado “Libre” a un grupo de clientes. *Regla:* No se permite asignar mesas ya ocupadas o reservadas. | Una asignación válida cambia el estado a “Ocupada”. Intentar asignar una mesa no libre se rechaza. |
| **RF-06** | Mesero, Recepcionista | El sistema deberá permitir transferir la totalidad de un pedido/cuenta a otra mesa que esté en estado “Libre”. | Tras la transferencia, la mesa origen queda libre (o sin pedido) y la destino queda ocupada con el pedido. |
| **RF-07** | Mesero, Recepcionista, Cajero | El sistema deberá permitir liberar una mesa cuando se cierre la cuenta o se cumpla la condición de fin de servicio. | Después de la liberación válida, la mesa muestra estado “Libre”. |
| | | *Aclaración v2.1 (D-03):* Cuando la cuenta se paga por completo (saldo 0), la mesa se libera **automáticamente**; el cajero no necesita liberarla a mano. El mesero solo libera manualmente una mesa ocupada **sin consumo** (por ejemplo, un grupo que se sentó y se fue sin pedir). Una mesa con un pedido abierto no se puede liberar. | Al registrar el último pago, la mesa pasa a "Libre" sin otra acción. Intentar liberar una mesa con pedido abierto se rechaza. |

---

### Proceso 3. Gestión de preparación y entrega de pedidos
**Objetivo:** Coordinar el flujo desde cocina hasta entrega, con control por producto.

| ID | Actor | Requisito funcional (Operación, Entradas y Reglas) | Criterio de verificación |
| :--- | :--- | :--- | :--- |
| **RF-08** | Cocinero | El sistema deberá mostrar automáticamente en la pantalla de cocina los pedidos enviados (estado “En Preparación”) con detalle por producto. | Al enviar un pedido desde el dispositivo del mesero, aparece de inmediato en la lista de cocina. |
| **RF-09** | Cocinero | El sistema deberá permitir marcar productos individuales como “Listo”. *Regla:* Solo transiciones autorizadas. | Un producto marcado como “Listo” actualiza su estado; el pedido general refleja el avance parcial. |
| **RF-10** | Mesero | El sistema deberá permitir marcar productos individuales como “Entregado” una vez que estén en estado “Listo”. | Al marcar “Entregado”, el estado del producto cambia y se refleja en la consulta general del pedido. |
| | | *Aclaración v2.1 (D-02, D-15):* "Entregado" se marca desde la pantalla de **Pedidos** (no desde la pantalla de cocina). Al marcarlo se descuenta el inventario (RF-16). Si no hay stock suficiente de algún insumo de la receta, la operación se **rechaza completa**: el producto no cambia de estado y no se descuenta nada. El Administrador debe corregir el stock con un ajuste (RF-17). | Con stock insuficiente, el sistema rechaza la entrega, indica qué insumo falta y no modifica nada. |

---

### Proceso 4. Gestión de cuentas y pagos
**Objetivo:** Calcular cuentas, permitir divisiones y registrar pagos (medios externos).

| ID | Actor | Requisito funcional (Operación, Entradas y Reglas) | Criterio de verificación |
| :--- | :--- | :--- | :--- |
| **RF-11** | Cajero, Mesero | El sistema deberá calcular el total de una cuenta incluyendo productos, impuestos, descuentos y propinas. *Regla:* Descuentos requieren PIN de Administrador. Propinas se ingresan manualmente. | El total mostrado coincide exactamente con la suma de conceptos según precios vigentes y reglas aplicadas. |
| | | *Aclaración v2.1 (D-04, D-11, D-27):* Los precios de la carta **ya incluyen el IGV de 18 %**; la cuenta muestra el impuesto desglosado. El Mesero solo **consulta** la cuenta. El descuento lo aplica el Cajero o el Administrador, pero el PIN debe ser siempre **de un Administrador** (un PIN de Cajero no sirve). El descuento exige un motivo y no puede superar el saldo pendiente. La propina no forma parte del saldo. | Un descuento con PIN de Cajero se rechaza. El impuesto mostrado es total × 18 / 118. |
| **RF-12** | Cajero | El sistema deberá permitir dividir una cuenta por productos o por montos y registrar pagos parciales combinando medios (Efectivo, Tarjeta, Transferencia/QR). | Se pueden crear divisiones y registrar múltiples pagos parciales; el saldo pendiente se actualiza correctamente. |
| | | *Aclaración v2.1 (D-10, D-18, D-24, D-32, D-33):* La división **no es un paso aparte**: se hace al registrar cada pago. **Por monto:** cada pago parcial indica cuánto paga. **Por productos:** el pago se asocia a productos completos de la cuenta (un plato no se reparte entre dos pagos; para eso se usa la división por monto) y su monto es la suma de esos productos, limitado al saldo si hubo descuento. Cada producto se paga una sola vez. Solo se pueden registrar pagos si el cajero tiene un **turno de caja abierto**. No se acepta el pago que deja el saldo en 0 si quedan productos sin entregar. Al llegar a 0, la cuenta queda pagada, el pedido se cierra y la mesa se libera. | Un pago sin turno abierto se rechaza. Un producto ya pagado no puede incluirse en otro pago. |
| **RF-13** | Cajero | El sistema deberá permitir registrar un pago con número de referencia manual (POS externo) y asociarlo a la cuenta. | Al guardar un pago válido, se refleja en la cuenta y se actualiza el monto abonado y el saldo pendiente. |
| | | *Aclaración v2.1 (D-23, D-25):* El número de referencia es **obligatorio** en pagos con Tarjeta y Transferencia/QR, y opcional en Efectivo. No se puede registrar dos veces la misma referencia con el mismo medio de pago, para evitar cobrar dos veces el mismo voucher. El monto no puede superar el saldo pendiente. | Un pago con tarjeta sin referencia, o con una referencia ya registrada, se rechaza. |
| **RF-14** | Cajero | El sistema deberá mostrar el total de la cuenta, los pagos registrados y el saldo pendiente. | El saldo pendiente es exactamente la diferencia entre el total calculado y la suma de pagos. |

---

### Proceso 5. Gestión de inventario de insumos
**Objetivo:** Controlar existencias con descuento automático por recetas (PEPS) y ajustes autorizados.

| ID | Actor | Requisito funcional (Operación, Entradas y Reglas) | Criterio de verificación |
| :--- | :--- | :--- | :--- |
| **RF-15** | Encargado Almacén, Administrador, Cocina | El sistema deberá permitir consultar las existencias actuales de cada insumo en su unidad de medida. | La consulta muestra el catálogo con cantidad exacta y unidad de medida. |
| **RF-16** | Sistema (automático) | Al confirmar la entrega de un producto, el sistema deberá descontar automáticamente los insumos según la receta (escandallo) utilizando método PEPS. *Regla V1:* Sin control de lotes ni vencimientos. | Después de marcar un producto como “Entregado”, las existencias de los insumos correspondientes disminuyen según la receta. |
| **RF-17** | Administrador | El sistema deberá permitir registrar ajustes manuales de inventario (mermas, desperdicios, correcciones). *Regla:* Solo el Administrador puede autorizar ajustes. | Tras un ajuste autorizado, la existencia del insumo se actualiza y queda registrado el usuario y motivo. |
| | | *Aclaración v2.1 (D-21, D-29):* Solo el Administrador registra ajustes y los confirma escribiendo **su propio** PIN. El motivo es Merma, Desperdicio o Corrección. Un ajuste que reduce stock consume primero el inventario más antiguo (PEPS) y no puede dejar el stock en negativo; un ajuste que aumenta stock se suma al ingreso más reciente, con su costo. | Un ajuste negativo mayor que la existencia se rechaza. |
| **RF-18** | Encargado Almacén, Administrador | El sistema deberá permitir consultar el historial de movimientos de un insumo (entradas, salidas automáticas, ajustes). | Se muestra tabla con tipo de movimiento, cantidad, fecha, usuario responsable y referencia (pedido o ajuste). |

---

### Proceso 6. Gestión de compras y recepción de insumos
**Objetivo:** Registrar el abastecimiento de forma simplificada (ingreso directo).

| ID | Actor | Requisito funcional (Operación, Entradas y Reglas) | Criterio de verificación |
| :--- | :--- | :--- | :--- |
| **RF-19** | Encargado de Almacén/Compras | El sistema deberá permitir registrar el ingreso de mercancía con: proveedor, insumos, cantidades, número de factura/remisión y costos. *Regla:* Ingreso directo. No existe flujo de órdenes de compra ni aprobaciones. | Al guardar, se genera un identificador único, se actualiza el inventario y se registran los costos. |
| **RF-20** | Encargado de Almacén/Compras, Administrador | El sistema deberá permitir consultar las recepciones registradas (por proveedor, fecha o documento). | Al seleccionar una recepción se muestran los datos generales y el detalle de insumos ingresados. |

---

### Proceso 7. Cierre de caja y conciliación diaria
**Objetivo:** Realizar cierre por cajero/turno con modalidad ciega y escalamiento de diferencias.

| ID | Actor | Requisito funcional (Operación, Entradas y Reglas) | Criterio de verificación |
| :--- | :--- | :--- | :--- |
| **RF-21** | Cajero, Administrador | El sistema deberá permitir consultar la sumatoria de pagos registrados por cajero y por turno. | La consulta muestra únicamente las operaciones del cajero/turno seleccionado. |
| | | *Aclaración v2.1 (D-31):* Para no romper el cierre ciego (RF-22), mientras su turno está **abierto** el Cajero ve la lista de sus pagos, pero **no los totales por medio de pago**, porque esos totales le revelarían el monto esperado. Los totales se muestran después de cerrar el turno. El Administrador los ve siempre. | Con el turno abierto, el cajero no ve totales por medio de pago. |
| **RF-22** | Cajero | El sistema deberá permitir registrar el cierre de caja de forma **ciega**: el cajero declara los montos físicos sin ver el valor esperado del sistema. | El sistema guarda los valores declarados, asocia el turno y congela las operaciones del periodo. |
| **RF-23** | Cajero, Administrador | El sistema deberá calcular las diferencias (faltante/sobrante). *Regla:* Si hay discrepancia, la caja se cierra como “Observada” y requiere aprobación o saldo por el Administrador. | Al detectar diferencia, se documenta, se marca como “Observada” y se exige acción del Administrador. |
| | | *Aclaración v2.1 (D-20, D-31):* El monto esperado de cada medio de pago es la suma de pagos y propinas del turno; en efectivo se suma además el fondo inicial con que se abrió la caja. Después de declarar y cerrar, el cajero ve el resultado (Cuadrada u Observada) y la diferencia por medio de pago, pero no el monto esperado. Si todo cuadra, la caja queda "Cuadrada" sin intervención del Administrador. | El esperado en efectivo incluye el fondo inicial. Una caja sin diferencias queda "Cuadrada". |

---

### Proceso 8. Gestión de reservas
**Objetivo:** Administrar reservas de forma interna (solo personal).

| ID | Actor | Requisito funcional (Operación, Entradas y Reglas) | Criterio de verificación |
| :--- | :--- | :--- | :--- |
| **RF-24** | Recepcionista | El sistema deberá permitir registrar una reserva (fecha, hora, número de personas, datos del cliente). *Regla:* Solo personal interno. Sin pagos anticipados. | Una reserva válida se registra con estado “Confirmada” y genera identificador único. |
| | | *Aclaración v2.1 (D-07, D-22):* El cliente no es un usuario del sistema: su nombre y teléfono se guardan en la reserva. La mesa se puede asignar al registrar o después (asignación manual). La fecha no puede ser anterior a hoy, el número de personas no puede superar la capacidad de la mesa y una mesa no puede tener dos reservas confirmadas a la misma fecha y hora. Si el cliente avisa que no vendrá, la reserva se **cancela** (estado "Cancelada") y la mesa se libera. | Una segunda reserva para la misma mesa, fecha y hora se rechaza. Una reserva cancelada libera la mesa. |
| **RF-25** | Recepcionista, Mesero | El sistema deberá permitir consultar las reservas del día y próximas. | Se muestra lista con fecha, hora, personas, estado y mesa asignada (si aplica). |
| **RF-26** | Recepcionista | El sistema deberá cambiar automáticamente el estado de la mesa a “Reservada” 2 horas antes de la hora de la reserva. | Dos horas antes, la mesa asociada pasa a estado “Reservada”. |
| **RF-27** | Recepcionista | El sistema deberá permitir registrar el check-in presencial del cliente. *Regla:* Al check-in la mesa pasa a “Ocupada”. | Al registrar llegada, el estado de la reserva cambia y la mesa queda “Ocupada”. |
| **RF-28** | Sistema / Recepcionista | Si el cliente no llega dentro de los 15 minutos de tolerancia, el sistema deberá marcar la reserva como “No Show”, cancelarla y liberar la mesa. | Transcurridos 15 minutos sin check-in, la reserva pasa a “No Show” y la mesa a “Libre”. |
| | | *Aclaración v2.1 (D-30):* El No Show se marca de dos formas: automáticamente por el sistema, o manualmente por un Mesero o el Administrador, **solo** cuando ya pasaron los 15 minutos de tolerancia. | Intentar marcar No Show antes de los 15 minutos se rechaza. |

---

### Notas de alineación con el Análisis del Proyecto
- Se eliminó toda interacción directa de “Cliente”.
- Se incorporaron: estados por producto, PIN de autorización, descuento automático PEPS, ingreso directo de compras (sin órdenes de compra), cierre ciego, regla de 2 horas y 15 minutos de tolerancia.
- Roles y actores coinciden con la sección 3 del Análisis.
- Alcance restringido a un solo local y simplificaciones de V1.0 respetadas.

---

### Historial de cambios

| Versión | Fecha | Cambios |
|---|---|---|
| 2.0 | Noviembre 2026 | Requisitos alineados con el Análisis del Proyecto v2.1. |
| 2.1 | Noviembre 2026 | Laboratorio 13. Se agregó la tabla de actores y roles, la explicación del PIN y aclaraciones en RF-03, RF-07, RF-10, RF-11, RF-12, RF-13, RF-17, RF-21, RF-23, RF-24 y RF-28. Ninguna aclaración elimina un requisito: completan reglas que estaban abiertas o resuelven contradicciones con la matriz de autorización. Detalle de cada decisión en `MODELO_DATOS.md` §6.2 (D-01 a D-35). |

---

**Documento generado a partir del Análisis del Proyecto v2.2**  
**Fecha de alineación:** Noviembre 2026  
**Versión de requisitos:** 2.1
