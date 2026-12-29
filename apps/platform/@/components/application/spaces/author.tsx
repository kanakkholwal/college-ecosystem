import { VenetianMask } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SpaceAuthor } from "~/actions/spaces";

/** Alias as @name, anonymous as a mask and the thread handle. The real author is never shown inline. */
export function AuthorTag({
  author,
  isOp = false,
  className,
}: {
  author: SpaceAuthor;
  isOp?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      {author.identity === "anonymous" ? (
        <>
          <VenetianMask
            className="size-3.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="truncate font-medium text-foreground">
            {author.name}
          </span>
        </>
      ) : (
        <span className="truncate font-medium text-foreground">
          @{author.name}
        </span>
      )}
      {isOp && (
        <span className="rounded-full bg-primary/10 px-1.5 text-caption font-medium text-primary">
          OP
        </span>
      )}
    </span>
  );
}
