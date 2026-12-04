import { Badge } from "@/components/ui/badge";
import type { RoleName } from "@/members";
import { cn } from "@/lib/utils";

const ROLE_STYLES: Record<RoleName, string> = {
  ADMIN: "border-brand bg-brand text-brand-foreground",
  MANAGER: "border-foreground bg-foreground text-background",
  MEMBER: "border-input bg-transparent text-foreground",
};

export function RoleBadge({ role, className }: { role: RoleName; className?: string }) {
  return (
    <Badge variant="outline" className={cn("font-mono tracking-wide", ROLE_STYLES[role], className)}>
      {role}
    </Badge>
  );
}
