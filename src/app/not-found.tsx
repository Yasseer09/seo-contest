import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center px-4 sm:px-6">
        <Wordmark />
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-start justify-center gap-4 px-4 pb-24 sm:px-6">
        <p className="font-mono text-sm text-brand-text">404</p>
        <h1 className="text-3xl sm:text-4xl">Esta página no existe</h1>
        <p className="text-muted-foreground">Puede que el enlace esté mal escrito o que la página se haya movido.</p>
        <Button asChild>
          <Link href="/clubs">Ir a mis clubes</Link>
        </Button>
      </main>
    </div>
  );
}
