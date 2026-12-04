"use client";

import { LoaderIcon, SendIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { requestAccessAction } from "@/app/(app)/clubs/[slug]/actions";
import { Button } from "@/components/ui/button";

export function RequestAccessButton({ slug }: { slug: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      className="font-mono"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await requestAccessAction(slug);
          if (result.ok) toast.success(result.message);
          else toast.error(result.error);
        })
      }
    >
      {pending ? <LoaderIcon data-icon="inline-start" className="animate-spin" /> : <SendIcon data-icon="inline-start" />}
      Solicitar acceso
    </Button>
  );
}
