import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/wordmark";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-sidebar px-4 py-8 text-sidebar-foreground">
      <main className="m-auto flex w-full max-w-[25rem] flex-col gap-6">
        <BrandMark />
        <section className="flex flex-col items-start gap-4 rounded-2xl bg-card p-6 text-card-foreground ring-1 ring-sidebar-border sm:p-8">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-xl">Esta página no existe</h1>
            <p className="text-sm text-muted-foreground">
              Puede que el enlace esté mal escrito o que la página se haya movido.{" "}
              <span className="font-mono text-xs">Error 404</span>
            </p>
          </div>
          <Button asChild className="h-10">
            <Link href="/clubs">Ir a tus clubes</Link>
          </Button>
        </section>
      </main>
    </div>
  );
}
