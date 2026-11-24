# Usuarios de prueba

**Proyecto:** RestaurantFlow – Sistema de Gestión de Restaurantes
**Documento:** Credenciales de los usuarios de `database/seed.sql`
**Versión:** 1.0 (Laboratorio 14, Iteración 1)
**Fecha:** Noviembre 2026

> ⚠️ **Solo para desarrollo y pruebas** (`proyecto_db` y `proyecto_db_test`). Estas credenciales son públicas dentro del equipo y **nunca** deben usarse en producción. En la base de datos solo se guardan sus hashes bcrypt (RNF-10).

| Id | Usuario | Nombre | Rol | Estado | Contraseña | PIN |
|---|---|---|---|---|---|---|
| 1 | `admin` | Ana Torres | `administrador` | Activo | `Resto2026` | `1234` |
| 2 | `cajero1` | Luis Mendoza | `cajero` | Activo | `Resto2026` | `5678` |
| 3 | `cajero2` | María López | `cajero` | **Inactivo** | `Resto2026` | `2468` |
| 4 | `mesero1` | Carla Ruiz | `mesero` | Activo | `Resto2026` | — |
| 5 | `mesero2` | Diego Vargas | `mesero` | Activo | `Resto2026` | — |
| 6 | `cocina1` | Pedro Salas | `cocina_almacen` | Activo | `Resto2026` | — |

**Notas:**

- **Los PIN deben ser únicos entre usuarios activos.** El backend identifica a quien autoriza comparando el PIN recibido con el `pin_hash` de los usuarios activos (`API_CONTRATO.md` §1.9). Si dos usuarios compartieran un PIN, no se podría saber quién autorizó ni si tiene la autoridad requerida.
- Solo administrador y cajero tienen PIN (D-08).
- `cajero2` está inactivo: su inicio de sesión responde `401 CREDENCIALES_INVALIDAS`, igual que un usuario inexistente o una contraseña incorrecta.
- Tras 5 intentos fallidos, la cuenta se bloquea 15 minutos (`401 CUENTA_BLOQUEADA`).
- Para usar estas credenciales en `proyecto_db`, recargue `schema.sql` y `seed.sql` en pgAdmin 4. `npm test` recarga `proyecto_db_test` automáticamente.
