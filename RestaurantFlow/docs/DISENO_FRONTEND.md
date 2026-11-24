# Diseño Frontend – RestaurantFlow

**Proyecto:** RestaurantFlow – Sistema de Gestión de Restaurantes  
**Versión del documento:** 1.1  
**Fecha:** Noviembre 2026  
**Estado:** Prototipo visual navegable implementado; ajustes de pantallas definidos en el Laboratorio 13  

> **Novedades de la versión 1.1.** La sección 5 se actualizó para coincidir con la matriz de autorización v1.1 y con el contrato de la API. Las filas marcadas con **(v1.1)** describen cómo **debe** quedar cada pantalla. Esos cambios se implementaron en la Actividad 4 del Laboratorio 13, al conectar el prototipo a la API simulada (ver secciones 5.1 y 6).  

---

## 1. Identidad visual

**Concepto central:** *la comanda como unidad visual*.

Cada pedido se representa como un ticket con:
- Borde inferior dentado (evocación del papel térmico de cocina).
- Número de comanda grande y legible.
- Franja lateral de color que indica el estado del pedido.
- Lista de productos con estado individual.

El resto de la interfaz es sobrio: superficies planas, bordes finos y poco ornamento, pensado para uso de pie, con prisa y a veces con las manos ocupadas.

**Logo:** monograma SVG de un ticket con muesca y una línea de flujo (color Ají). Pesa menos de 1 KB y escala a cualquier tamaño.

**Tono de textos:** verbos directos y oraciones simples. Los botones dicen la acción exacta (“Enviar a cocina”, “Registrar pago”). Los mensajes de error indican el campo que falló y cómo corregirlo (RNF-01).

---

## 2. Paleta de colores

| Nombre        | Hex     | Uso principal |
|---------------|---------|---------------|
| Esmalte       | `#0F5C5A` | Primario, botones principales, sidebar activa |
| Tinta         | `#12262A` | Texto principal y barra de navegación |
| Papel térmico | `#F4F6F3` | Fondo general de la aplicación |
| Superficie    | `#FFFFFF` | Tarjetas, tickets y formularios |
| Línea         | `#D5DBD6` | Bordes y divisores |
| Ají           | `#F2A81D` | Acento para temporizadores, alertas y elementos destacados |

### Colores semánticos de estado

| Estado          | Texto / franja | Fondo suave   |
|-----------------|----------------|---------------|
| Registrado      | `#5B6B7A`      | `#E8ECEF`     |
| En preparación  | `#8A5300`      | `#FCEFD3`     |
| Listo           | `#1E7F4F`      | `#DDF2E6`     |
| Entregado       | `#2B5FA8`      | `#DFE9F7`     |
| Error           | `#B5352A`      | `#FBE4E1`     |

Las mesas reutilizan la misma lógica: **Libre** (verde), **Ocupada** (azul), **Reservada** (ají).  
Todas las parejas texto/fondo cumplen WCAG AA (mínimo 4,5:1). El color Esmalte sobre blanco alcanza 7,7:1.

---

## 3. Tipografías

| Rol                          | Familia                | Pesos    | Razón |
|------------------------------|------------------------|----------|-------|
| Títulos y números destacados | Bricolage Grotesque    | 600–700  | Carácter propio; legible a tamaño grande en el número de comanda y totales |
| Interfaz, tablas, formularios| Public Sans            | 400–600  | Muy legible en tamaños pequeños; admite cifras tabulares (`tnum`) |

**Escala (rem):** 0,75 / 0,875 / 1 / 1,125 / 1,375 / 1,75 / 2,25.  
**Cocina:** cuerpo mínimo de 1,125 rem para lectura a distancia.  
**Carga:** Google Fonts con `display=swap` y solo los pesos necesarios. En producción se recomienda alojar los WOFF2 en el propio servidor.

---

## 4. Componentes principales

- **Botones:** primario (Esmalte), secundario (borde), fantasma y peligro. Altura 44 px en escritorio y 52 px en móvil/cocina. Máximo 3 toques por acción principal (RNF-02).
- **Ticket de comanda:** elemento visual central con franja de estado, número, temporizador y acciones contextuales.
- **Insignias de estado:** icono + texto; nunca dependen solo del color.
- **Tarjetas y paneles:** radios 6 px (controles) y 10 px (paneles).
- **Tablas:** cabecera fija en escritorio; en móvil se convierten en filas apiladas cuando es necesario.
- **Formularios:** etiqueta siempre visible arriba, mensaje de error bajo el campo, estados de foco visibles, selector numérico con botones − / +.
- **Modal de PIN:** teclado numérico táctil para autorizaciones de Administrador/Cajero.
- **Retroalimentación:** toasts de confirmación/error, diálogos de confirmación y estados vacíos con acción sugerida.
- **Navegación:** barra lateral en escritorio (filtrada por rol) y barra inferior en móvil (4 accesos principales).

---

## 5. Organización de pantallas

| Pantalla            | Contenido clave                                                                 | Visible para |
|---------------------|----------------------------------------------------------------------------------|--------------|
| Inicio de sesión    | Usuario, contraseña, selector de rol de prueba, aviso de bloqueo                 | Todos        |
| Dashboard           | KPIs del día, comandas activas (tickets), mapa resumido de mesas                 | Todos        |
| Pedidos             | Lista de comandas, filtros por estado, nueva comanda con cantidad y observación **por producto**, agregar producto, envío a cocina, **marcar “Entregado”**, modificar/anular con PIN (v1.1) | Mesero, Admin. Cajero: consulta y modificación con PIN (v1.1) |
| Mesas               | Mapa visual de mesas, filtros, asignar / trasladar / liberar / check-in          | Mesero, Admin (v1.1: se quita al Cajero; la mesa se libera sola al pagar) |
| Cocina (KDS)        | Tablero de tickets y marcar producto “Listo” (v1.1: “Entregado” pasa a Pedidos)  | Cocina, Admin. Mesero: solo consulta (v1.1) |
| Cuentas y pagos     | Totales con IGV desglosado, saldo, pagos parciales por monto o por productos, propina, referencia, descuento con PIN de Administrador (v1.1) | Cajero, Admin. Mesero: solo lectura (v1.1) |
| Inventario          | Existencias, alertas de stock bajo, historial de movimientos; ajuste con PIN solo para el Administrador (v1.1) | Cocina/Almacén, Admin |
| Compras             | Registro de recepción (proveedor, tipo y número de documento, fecha y **líneas** de insumo, cantidad y costo) y consulta de recepciones (v1.1) | Cocina/Almacén, Admin |
| Cierre de caja      | **Apertura de caja** con fondo inicial, cierre ciego (sin mostrar esperado), resultado “Cuadrada” u “Observada” y **conciliación** por el Administrador (v1.1) | Cajero, Admin |
| Reservas            | Lista del día y próximas, nueva reserva con mesa opcional, check-in, **cancelar** y No Show manual (v1.1) | Mesero, Admin|
| Auditoría           | Tabla con filtros por fecha, usuario y resultado                                 | Solo Admin   |
| Usuarios            | Lista de usuarios con rol y estado + formulario de creación                      | Solo Admin   |

La navegación lateral y la barra inferior se construyen dinámicamente según el rol del usuario autenticado (RNF-11). Ocultar una opción en el menú no reemplaza la verificación de permisos, que siempre se hace en el servidor.

### 5.1. Cambios del prototipo (v1.1)

Estos cambios salen de la matriz de autorización v1.1, de los requisitos funcionales v2.1 y de `API_CONTRATO.md`. **Implementados** en la Actividad 4 del Laboratorio 13; la navegación resultante está en `MAPA_NAVEGACION.md`:

| Pantalla | Cambio |
|---|---|
| Inicio de sesión | Inicio de sesión simulado contra la API; el rol sale del usuario y no de un selector (el selector se mantiene solo mientras dure la simulación). |
| Pedidos | Selector − / + de cantidad y observación por producto; agregar producto a un pedido enviado sin PIN; modificar o anular productos enviados con PIN de Administrador o Cajero; botón “Entregar” movido desde Cocina. |
| Mesas | Traslado de pedido a una mesa libre; quitar la opción del menú del Cajero. |
| Cocina (KDS) | Solo el botón “Listo”. |
| Cuentas y pagos | IGV desglosado; división por productos (seleccionar platos) o por monto; propina; referencia obligatoria en tarjeta y QR; descuento con monto, motivo y PIN de Administrador; vista de solo lectura para el Mesero. |
| Inventario | Formulario de ajuste (insumo, motivo, cantidad, observación) con PIN, visible solo para el Administrador. |
| Compras | Líneas de insumo, cantidad y costo en lugar de la lista simulada; tipo de documento y fecha. |
| Cierre de caja | Formulario de apertura (turno y fondo inicial) y pantalla de conciliación para el Administrador. |
| Reservas | Selector de mesa al registrar; botones “Cancelar” y “No Show”. |
| Usuarios | Campo PIN, visible solo al crear usuarios Administrador o Cajero. |

---

## 6. Estructura de archivos del prototipo

Desde el Laboratorio 13 el prototipo está separado en archivos y obtiene todos sus datos de la API (simulada con JSON Server):

```
frontend/
├── index.html               # Estructura: inicio de sesión, contenedor de la app y modales
├── css/styles.css           # Design system (sin cambios visuales; solo se agregaron estados de carga y error)
└── js/
    ├── config.js            # ÚNICO lugar con la URL base de la API
    ├── api/cliente.js       # Único archivo que usa fetch; convierte errores al formato del contrato
    ├── api/sesion.js        # Token y usuario en sessionStorage
    ├── servicios/           # Un archivo por recurso del contrato (pedidos.js, pagos.js, reservas.js…)
    ├── simulacion/          # Lógica del servidor simulada; se elimina en el Laboratorio 5
    ├── ui/                  # Componentes, modal de PIN y menú por rol
    ├── vistas/              # Una pantalla por archivo
    └── app.js               # Punto de entrada y navegación
```

No se utilizan frameworks ni bundlers: HTML semántico, CSS y JavaScript con módulos nativos (`type="module"`). Las pantallas solo llaman a `servicios/`; para usar el backend real se cambia `config.js` y se elimina `simulacion/`.

## 7. Decisiones de rendimiento y accesibilidad

- Tipografías limitadas a 2 familias y pesos necesarios, con `font-display: swap`.
- Iconos Lucide-style en SVG inline (solo los usados, ~30 iconos).
- Sin imágenes raster de alta resolución; logo e ilustraciones en SVG.
- Alturas táctiles mínimas de 44–52 px.
- Contraste WCAG AA en todos los textos y badges.
- `:focus-visible` en todos los controles interactivos.
- `prefers-reduced-motion` respetado (animaciones desactivadas).
- Atributos `aria-*` y roles en modales, navegación y alertas en vivo.
- Diseño responsive: sidebar colapsable + bottom nav en ≤ 900 px.

---

## 8. Datos simulados y reglas de negocio reflejadas

- Estados de pedido por **producto** (Registrado → En Preparación → Listo → Entregado).
- Descuento de inventario PEPS simulado al marcar “Entregado”.
- PIN de autorización (`1234`) para modificar pedidos enviados, descuentos y ajustes de stock. En el prototipo es un valor fijo de prueba. En el sistema real cada Administrador y Cajero tiene su propio PIN: los descuentos y ajustes exigen PIN de Administrador y las modificaciones de pedidos enviados, de Administrador o Cajero (v1.1).
- Cierre de caja **ciego**.
- Roles fijos y menú filtrado por rol.
- Reservas con regla de 2 h / 15 min (solo visualizada).
- Mensajes de error y confirmación en español.

---

## 9. Cómo probar el prototipo

1. Iniciar la API simulada: en `mock-api/`, ejecutar `npx json-server db.json`.
2. Abrir `frontend/index.html` con Live Server (los módulos de JavaScript no funcionan abriendo el archivo directamente).
3. En la pantalla de inicio de sesión, elegir un usuario de prueba y pulsar **Entrar**.
4. Navegar por las pantallas según el menú del rol.
5. Probar interacciones: nueva comanda, marcar “Listo”, cobrar, cierre de caja, PIN, etc.
6. Redimensionar la ventana o usar herramientas de dispositivo móvil para verificar el layout responsive.

**PIN de prueba:** administrador `1234`, cajero1 `5678`.

---

## 10. Próximos pasos recomendados (fuera del alcance actual)

- Sustituir `data.js` por servicios que consuman la API. Laboratorio 13: API simulada con JSON Server. Laboratorio 5: backend real con PostgreSQL. El contrato de ambas está en `API_CONTRATO.md`.
- Añadir validaciones de formulario más exhaustivas y feedback de campos obligatorios.
- Implementar el temporizador en tiempo real de las comandas de cocina.
- Añadir PWA (manifest + service worker) para instalación en tablets de cocina y meseros.
- Optimizar fuentes alojándolas en el propio servidor AWS.

---

## 11. Historial de cambios

| Versión | Fecha | Cambios |
|---|---|---|
| 1.0 | Noviembre 2026 | Prototipo visual navegable. |
| 1.1 | Noviembre 2026 | Laboratorio 13. La tabla de pantallas (§5) se alineó con la matriz de autorización v1.1; se agregó la lista de cambios del prototipo (§5.1, implementados en la Actividad 4), la nueva estructura de archivos conectada a la API (§6), cómo probarlo (§9) y el uso del PIN (§8). |

---

**Documento generado a partir de:**  
- ANALISIS_PROYECTO.md (v2.2)  
- REQUISITOS_FUNCIONALES.md (v2.1)  
- REQUISITOS_NO_FUNCIONALES.md (v1.1)  
- MODELO_DATOS.md (v1.3) y API_CONTRATO.md (v1.0)  
- Propuesta de diseño “comanda como unidad visual” aprobada  

**Fin del documento**
