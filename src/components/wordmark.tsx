/** The SEA square and the product name, for the ink frame outside the app (login, 404). */
export function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-md bg-brand text-base font-bold text-brand-foreground"
      >
        S
      </span>
      <span className="grid leading-tight">
        <span className="text-sm font-semibold text-sidebar-accent-foreground">SEA</span>
        <span className="text-xs text-sidebar-muted">Miembros y roles</span>
      </span>
    </div>
  );
}
