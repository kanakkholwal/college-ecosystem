"use client";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useTransition } from "react";
import { toast } from "sonner";

export function FlushCacheButton({
  flushFn,
}: {
  flushFn: () => Promise<boolean>;
}) {
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      loading={isPending}
      loadingLabel="Flushing..."
      onClick={() => {
        startTransition(async () => {
          const id = toast.loading("Flushing cache...");
          try {
            // flushFn resolves false on failure instead of throwing.
            if (await flushFn()) toast.success("Cache flushed", { id });
            else toast.error("Could not flush the cache", { id });
          } catch {
            toast.error("Could not flush the cache", { id });
          }
        });
      }}
    >
      <Icon name="broom" />
      Flush cache
    </Button>
  );
}
