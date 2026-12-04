import type { MembershipStatus } from "@/members";
import { STATUS_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";

const TONE: Record<MembershipStatus, { dot: string; text: string }> = {
  active: { dot: "bg-success", text: "text-muted-foreground" },
  // Pending is the status someone has to act on, so it is the one that speaks up.
  pending: { dot: "bg-warning", text: "font-medium text-warning" },
  inactive: { dot: "border border-muted-foreground bg-transparent", text: "text-muted-foreground" },
};

/** Membership status as a dot plus a word, never colour alone. */
export function StatusBadge({ status, className }: { status: MembershipStatus; className?: string }) {
  const tone = TONE[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs whitespace-nowrap", tone.text, className)}>
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", tone.dot)} />
      {STATUS_LABELS[status]}
    </span>
  );
}
