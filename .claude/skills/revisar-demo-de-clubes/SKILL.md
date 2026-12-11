---
name: revisar-demo-de-clubes
description: Repite en la aplicación SEA la demo de Lucía, verifica que el rol persiste al recargar y comprueba el acceso de solo lectura en otro club.
---

# Revisar demo de clubes

Usa esta skill antes de ensayar o grabar la demo para el jurado. Prueba A y B primero y registra el SHA y el entorno. Consulta `src/db/seed.ts`, `README.md` y `docs/DATABASE.md` si cambian las cuentas o el arranque.

## Preparación local

Trabaja desde un worktree con el commit que vas a probar. Usa Node 24, la versión de pnpm de `package.json`, un directorio PGlite nuevo y un puerto libre. Verifica que el worktree carece de archivos `.env*` locales que redirijan la app a otra base. `.env.example` documenta los nombres de variables.

```sh
pnpm install --frozen-lockfile
unset DATABASE_URL DB_HOST TEST_DATABASE_URL
export PGLITE_DATA_DIR="$(mktemp -d)"
export DEMO_MODE=true BETTER_AUTH_URL=http://localhost:3417
export BETTER_AUTH_SECRET="$(openssl rand -hex 32)"
pnpm db:migrate
pnpm db:seed
pnpm db:seed
pnpm dev --hostname localhost --port 3417
```

Cada seed debe informar 3 clubes, 12 usuarios y 16 membresías. Arranca un navegador con sesión nueva y abre `http://localhost:3417/login`. En el formulario «Iniciar sesión», introduce el email ficticio de Lucía Martín definido en `src/db/seed.ts` y la contraseña de demo definida en `src/lib/demo.ts`. Pulsa «Entrar» y espera el encabezado «Tus clubes». El bootstrap de `src/lib/bootstrap.ts` prepara las cuentas de demo al arrancar. Omite credenciales, cookies y tokens de las capturas y del informe.

## Recorridos

**A. Cambio persistente.** En `/clubs/robotica` confirma «Robótica», el rol propio ADMIN y la fila de Pablo Torres como MEMBER activo. Abre «Rol de Pablo Torres» y elige MANAGER. El selector actual guarda al elegir. Espera la confirmación, recarga y verifica MANAGER en la misma fila. Para restaurar el ensayo, selecciona MEMBER como Lucía y vuelve a comprobarlo tras recargar. Para restaurar también el historial de demo, detén el servidor y repite la preparación con otro directorio PGlite vacío. Volver a ejecutar el seed conserva los roles existentes.

**B. Misma sesión, otro club.** Abre «Ciberseguridad» desde «Tus clubes» en la barra lateral sin cerrar sesión. En móvil, abre primero «Menú». Espera el `h1` «Ciberseguridad» y la fila de Carmen Díaz. Verifica que la sesión sigue siendo la de Lucía, que su fila «(tú)» muestra MEMBER y que puedes usar los filtros del listado. Inspecciona la cabecera y las filas. El criterio de presentación exige que queden ausentes el alta, los selectores de edición, la aprobación y la baja o eliminación. Si permanecen visibles deshabilitados, registra el acceso de solo lectura funcional y el fallo de presentación.

**C. Último ADMIN.** Cierra sesión y entra por `/login` con los datos de demo de Diego Fernández, único ADMIN activo del seed de Ciberseguridad. Intenta cambiar su rol a MEMBER si la pantalla lo permite. Espera el rechazo y comprueba que Diego conserva ADMIN tras recargar. Anota el texto exacto y si explica cómo resolverlo. Si la UI impide el envío, ejecuta la prueba de servidor de último ADMIN y registra cada resultado.

**D. Respuesta tardía controlada.** Vuelve a Robótica como Lucía con los filtros limpios. Evalúa el contenido de [comprobar-respuesta-tardia.js](scripts/comprobar-respuesta-tardia.js) en esa pestaña del navegador. Si usas `preview_evaluate` de T3, recorta el espacio al principio y al final de la expresión. Busca `Pablo` y espera a que el documento tenga el marcador `html[data-sea-demo-delay="held"]`. Abre Ciberseguridad desde la barra lateral y espera su encabezado y a Carmen Díaz. Evalúa `await window.seaDemoDelay.verify()` para liberar la respuesta real de Robótica y comprobar el contexto posterior. Si falla antes de liberar, evalúa `window.seaDemoDelay.restore()` o recarga la pestaña. Registra el ensayo como respuesta real con entrega controlada.

**E. Móvil y teclado.** Prueba Robótica a 320 px CSS con un nombre y un email largos. Identifica el club y el rol propio, tabula hasta «Rol de Pablo Torres», abre con Enter y cierra con Escape. El selector de rol actual es una lista, comprueba también el diálogo de «Añadir miembro» y la confirmación de «Dar de baja a Pablo Torres» sin confirmar la baja. Comprueba foco inicial, ciclo de Tab, Escape y retorno al invocador. Si la fila larga se preparó solo en el DOM de prueba, anótalo.

Si usas Playwright, busca encabezados, botones y opciones por rol y nombre, acota las comprobaciones a la fila objetivo y usa aserciones que esperen el estado visible. La navegación a Ciberseguridad está lista cuando se ven el encabezado y los datos. [Buenas prácticas de Playwright](https://playwright.dev/docs/best-practices)

## Criterios de aceptación

- A muestra MANAGER en la fila de Pablo después de recargar la app. El registro indica cómo recuperar MEMBER.
- B conserva la sesión de Lucía, muestra su rol MEMBER y las filas de Ciberseguridad. El informe indica si aparecen controles administrativos.
- C registra el rechazo y el rol de Diego después de recargar, o el bloqueo de la interfaz y el resultado de la prueba de servidor. Comando de servidor `pnpm test:integration src/members/operations.int.test.ts -t 'last active ADMIN protection'`.
- D registra si se retuvo y liberó la respuesta y si título, filas y controles conservaron el contexto. Si la herramienta carece de ese control, indica que quedó pendiente.
- E registra legibilidad, alcance de las acciones y foco a 320 px. Cada recorrido indica su entorno, resultado y evidencia. El informe del navegador solo da un recorrido por superado si se completó en la app.
