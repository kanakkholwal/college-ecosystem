import { ArrowLeft } from "lucide-react";
import { TiltedChip } from "@/components/site/sections";
import { ButtonLink } from "@/components/utils/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-start px-4 py-16">
      <TiltedChip>Not found</TiltedChip>
      <h1 className="mt-4 text-balance text-heading-lg font-medium text-foreground md:text-display">
        This article
        <br />
        <span className="text-primary">isn't here</span>
      </h1>
      <p className="mt-3 text-pretty text-body text-muted-foreground md:text-body-lg">
        It may have been unpublished, or the link is incomplete.
      </p>
      <ButtonLink href="/articles" variant="default" className="mt-6">
        <ArrowLeft />
        All articles
      </ButtonLink>
    </div>
  );
}
