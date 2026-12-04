import { SearchXIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export default function ClubNotFound() {
  return (
    <Empty className="border border-solid bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchXIcon />
        </EmptyMedia>
        <EmptyTitle>Este club no existe</EmptyTitle>
        <EmptyDescription>Revisa la dirección o vuelve a la lista de tus clubes.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link href="/clubs">Ver mis clubes</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
