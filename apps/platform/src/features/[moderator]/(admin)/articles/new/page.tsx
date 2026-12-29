import { ArrowLeft, FilePlus2 } from "lucide-react";
import { HeaderBar } from "@/components/common/header-bar";
import { ButtonLink } from "@/components/utils/link";
import { ArticleForm } from "../article-form";

export default function NewArticlePage() {
  return (
    <div className="@container flex flex-col gap-8">
      <div>
        <ButtonLink
          href="/admin/articles"
          variant="ghost"
          size="sm"
          className="-ml-3"
        >
          <ArrowLeft aria-hidden="true" />
          All articles
        </ButtonLink>
      </div>
      <HeaderBar
        Icon={FilePlus2}
        titleNode="New article"
        descriptionNode="Save as a draft first; publish when it reads well in the preview."
      />
      <ArticleForm />
    </div>
  );
}
