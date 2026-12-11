---
name: directorio-de-miembros
description: Diseña o revisa el directorio de un club SEA y comprueba su jerarquía, estados, reflujo a 320 px y navegación por teclado.
---

# Directorio de miembros

Usa esta skill para diseñar el directorio de un club, revisar una propuesta o auditar la pantalla existente. Si el encargo es una revisión, entrega los hallazgos con archivo y línea, pasos para reproducir, efecto para la persona y una corrección concreta.

## Trabaja sobre la pantalla real

- Abre `/clubs/robotica` con Lucía Martín en modo demo. Lee el `layout.tsx` y el `page.tsx` de `src/app/(app)/clubs/[slug]/`. El layout muestra el club y el rol de la sesión. El listado renderiza el rol de cada persona. Conserva la marca «(tú)» para ubicar la fila propia.
- Usa «Tus clubes» en `src/components/shell/app-sidebar.tsx` para cambiar de club. En móvil se accede desde «Menú». Mantén el nombre del club, «Tu rol» y su `RoleBadge` juntos en la cabecera del club. Distingue la navegación global de las acciones del directorio y da prioridad a «Añadir miembro» cuando esté autorizada.
- Reutiliza Noto Sans, Noto Sans Mono, los tokens de `src/app/globals.css`, `Table`, `Empty`, `RoleBadge` y `StatusBadge`. En escritorio revisa las columnas Persona, Email, Rol, Estado y Acciones. En móvil, nombre y correo comparten celda. La vista de solo lectura muestra el rol con `RoleBadge` y prescinde de la columna Acciones cuando ninguna fila tiene una acción disponible.
- Distingue el caso sin miembros, la búsqueda sin coincidencias, el error de carga y el acceso denegado. En el caso filtrado, comprueba que «Quitar filtros» recupera el directorio y reutiliza la lógica de URL de `src/components/members/member-filters.tsx` para limpiar `q`, `role` y `status`. Da una vía de reintento para un error de carga y conserva la solicitud de acceso donde proceda.
- A 320 px CSS, usa una fila de prueba con un nombre compuesto largo y un correo largo. Revisa el ancho de la página y el del contenedor de la tabla. Comprueba que se pueden leer ambos textos y alcanzar el rol, el estado y las acciones. Prueba Tab y Shift+Tab, el anillo de foco, Escape y el regreso al control que abrió un diálogo. Los nombres accesibles de acciones repetidas incluyen a la persona, por ejemplo «Cambiar rol de Lucía Martín» y «Aprobar solicitud de Carmen Díaz».

## Referencias

- Anthropic recomienda una jerarquía visual deliberada y una tipografía coherente. En SEA el dato principal es la persona y el contexto principal es el club. [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md)
- Vercel pide nombres accesibles para iconos, etiquetas de formulario y foco visible. Contrasta también con la guía versionada en `.claude/skills/web-design-guidelines/references/command.md`. [Web Interface Guidelines](https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md)
- Cloudscape propone distinguir la ausencia de datos de una búsqueda sin coincidencias, ofrecer una acción para limpiar los filtros y usar una alerta para los fallos de carga o permisos. [Tablas](https://cloudscape.design/patterns/resource-management/view/table-view/) · [Estados vacíos](https://cloudscape.design/patterns/general/empty-states/)
- WCAG pide reflujo equivalente a 320 px CSS. El patrón de diálogo de WAI-ARIA pide foco inicial dentro, ciclo de Tab, Escape y devolución del foco al invocador o a un control lógico. [Reflujo](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) · [Diálogo modal](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

## Criterios de aceptación

- El título, el selector y el rol de la sesión identifican el club y permiten distinguir el rol propio del rol de una fila.
- En escritorio las filas se pueden recorrer por persona, rol y estado. En solo lectura los datos aprovechan el espacio y el directorio carece de controles administrativos.
- La búsqueda vacía ofrece limpiar filtros. Un error muestra cómo reintentar. El acceso denegado se explica con el estado de membresía y la acción pertinente.
- A 320 px, el nombre y el correo largos se pueden leer, el rol y las acciones están al alcance, y el foco es visible y vuelve al invocador al cerrar un diálogo.
- Una revisión enumera las incidencias observadas con archivo, línea, efecto y corrección propuesta.
