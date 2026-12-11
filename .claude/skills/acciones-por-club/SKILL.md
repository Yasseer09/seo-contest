---
name: acciones-por-club
description: Conecta y revisa acciones del directorio SEA con los permisos efectivos del club, los cambios de club y el resultado de las mutaciones.
---

# Acciones por club

Usa esta skill para implementar o revisar la visibilidad de acciones, una mutación de membresía o una transición entre clubes. Antes de cambiar la interfaz, comprueba el contrato que usa la versión actual.

## Sigue el contrato del servidor

- Empieza en `src/members/index.ts`, `src/db/migrations/0001_reference_data.sql` y `docs/DATABASE.md`. El layout y la página del club obtienen el usuario con `requireSession()`. `src/lib/club-data.ts` carga los permisos con `getPermissions(db, userId, clubId)`. Las Server Actions de `src/app/(app)/clubs/[slug]/actions.ts` resuelven el club desde el slug, toman el actor de Better Auth y delegan la autorización a `@/members`.
- Comprueba que `src/lib/member-controls.ts` limita `AddMemberDialog`, `RoleSelect` y `MemberActions` según los permisos efectivos y el estado del objetivo. Para Actividad, revisa `src/components/shell/app-sidebar.tsx`. Para cada cuenta, anota si el control es visible y si se puede usar. En el listado de solo lectura muestra el rol de cada persona y oculta los controles de mutación.

| Cuenta demo | Permisos esperados | Comprobación en la página |
| --- | --- | --- |
| Lucía en Robótica, ADMIN | `members.read`, `members.create`, `members.update`, `members.delete`, `roles.assign`, `club.manage` | Alta, edición de rol, acciones según estado y acceso a Actividad |
| Irene en Ciberseguridad, MANAGER | `members.read`, `members.create`, `members.update` | Alta como MEMBER y aprobación de Carmen, MEMBER pendiente. La reactivación se limita a MEMBER |
| Lucía en Ciberseguridad, MEMBER | `members.read` | Directorio y filtros. Acciones de mutación ausentes |

El servidor comprueba la pertenencia activa, el permiso de cada operación y la membresía objetivo dentro del club solicitado. Conserva esa comprobación en cada petición y la regla de último ADMIN dentro de la transacción. Ejecuta `pnpm test:integration src/members/operations.int.test.ts` sobre PGlite aislado para confirmar permisos cruzados, elevación de MANAGER y último ADMIN. [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

## Comprueba cambios de contexto y mutaciones

1. Cambia de club desde «Tus clubes» en la barra lateral y comprueba título, filas, rol propio, acciones y cierre de ediciones anteriores. `loadPermissions` se memoriza por usuario y club con `cache()` de React por petición. El directorio carga filas en la página de servidor usando el slug y los filtros de URL. Mantén ese patrón y revisa esas dimensiones si cambia la estrategia de caché.
2. En un cambio de rol, identifica club, persona y nuevo rol antes del envío. Revisa el comportamiento actual de `RoleSelect`, que envía al elegir una opción. Mantén el último rol confirmado durante la espera, bloquea otro envío para esa operación y actualiza la fila al confirmar el servidor. Ante rechazo debe seguir visible el valor previo, acompañado del motivo.
3. Comprueba `LAST_ACTIVE_ADMIN` en `src/lib/action-result.ts` con un ADMIN autorizado. Si el servidor rechaza la degradación, ofrece un paso concreto como «Asigna primero otro administrador activo en este club». Comprueba que la fila conserva ADMIN tras recargar.
4. Si el navegador puede controlar respuestas, sigue el recorrido D de `revisar-demo-de-clubes`. Libera la respuesta de Robótica después de que se vean el encabezado y una fila conocida de Ciberseguridad. Revisa también que un toast o una edición de Robótica no se atribuyan al club nuevo.

## Criterios de aceptación

- ADMIN, MANAGER y MEMBER tienen los controles de UI que corresponden a su club y el servidor confirma la matriz en sus pruebas de integración.
- La persona y el club afectados se ven antes de guardar. Una operación en curso se envía una vez. Éxito y rechazo se reflejan en la fila de la persona afectada, y el conflicto de último ADMIN indica cómo proceder.
- Tras cambiar de club, título, filas, menús y acciones corresponden al club actual. Una respuesta anterior liberada después del cambio conserva ese contexto.
- El informe identifica qué se observó en la interfaz y qué confirmó una prueba del servidor, con los pasos y el entorno de cada prueba.
