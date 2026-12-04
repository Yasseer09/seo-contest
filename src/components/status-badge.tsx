import { Badge } from "@/components/ui/badge";
import type { MembershipStatus } from "@/members";
import { STATUS_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";

const DOT: Record<MembershipStatus, string> = {
  active: "bg-success",
  pending: "bg-warning",
  inactive: "bg-muted-foreground/60",
};

export function StatusBadge({ status, className }: { status: MembershipStatus; className?: string }) {
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-normal", status === "inactive" && "text-muted-foreground", className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", DOT[status])} />
      {STATUS_LABELS[status]}
    </Badge>
  );
}
