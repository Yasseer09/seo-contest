import { Badge } from "@/components/ui/badge";
import type { RoleName } from "@/members";
import { cn } from "@/lib/utils";

// Weight follows the hierarchy, not hue: solid ink, outline, quiet fill. Red stays for the brand.
const ROLE_VARIANT = { ADMIN: "default", MANAGER: "outline", MEMBER: "secondary" } as const;

export function RoleBadge({ role, className }: { role: RoleName; className?: string }) {
  return (
    <Badge
      variant={ROLE_VARIANT[role]}
      className={cn("font-mono text-[0.6875rem]", role === "MANAGER" && "border-foreground/45", className)}
    >
      {role}
    </Badge>
  );
}
