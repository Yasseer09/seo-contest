import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/labels";
import { cn } from "@/lib/utils";

/** A person's picture, or their initials while it loads or when they have none. The name sits next to it, so alt is empty. */
export function PersonAvatar({ name, image, className }: { name: string; image: string | null; className?: string }) {
  return (
    <Avatar className={cn("size-8", className)}>
      {image ? <AvatarImage src={image} alt="" width={32} height={32} /> : null}
      <AvatarFallback className="font-mono text-[0.7rem]">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}
