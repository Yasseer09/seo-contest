import Link from "next/link";

export function Wordmark({ href = "/clubs" }: { href?: string }) {
  return (
    <Link href={href} className="group flex items-center gap-2.5 font-mono text-sm" aria-label="SEA · Miembros y roles, ir a mis clubes">
      <span aria-hidden className="grid size-8 place-items-center bg-brand font-semibold text-brand-foreground">
        S
      </span>
      <span className="font-semibold tracking-wide">SEA</span>
      <span aria-hidden className="hidden text-muted-foreground sm:inline">
        / Miembros y roles
      </span>
    </Link>
  );
}
