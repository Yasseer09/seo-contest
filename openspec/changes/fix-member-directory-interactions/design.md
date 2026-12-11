## Context

The directory keeps its applied filters in the URL. Typing schedules a search, while role, status and clear actions navigate immediately. The scheduled callback captures the filters from the render that queued it.

## Decisions

- Cancel the queued timeout in the shared navigation function. A role or status change still carries the latest search input, and clearing removes all filters.
- Keep the existing button text and set the accessible names to «Aprobar solicitud de {name}» and «Reactivar a {name}». The existing permission checks and action handlers continue to decide what users can do.
- Test delayed navigation by keeping the component mounted while advancing fake timers. Check the names exposed for buttons on multiple rows against the actual components.
