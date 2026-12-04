import { SearchXIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export default function ClubNotFound() {
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <h1 className="text-2xl sm:text-[1.75rem] sm:leading-tight">Club no encontrado</h1>
      <Empty className="rounded-xl border border-solid bg-card py-14">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchXIcon />
          </EmptyMedia>
          <EmptyTitle>Este club no existe</EmptyTitle>
          <EmptyDescription>Revisa la dirección o vuelve a la lista de tus clubes.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline" className="h-10">
            <Link href="/clubs">Ver tus clubes</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}
