import { notFound } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, FilePen } from "lucide-react";
import { SectionError } from "@/components/application/dashboard/primitives";
import { HeaderBar } from "@/components/common/header-bar";
import { ButtonLink } from "@/components/utils/link";
import { getArticleForEdit } from "~/actions/articles";
import { useServerData } from "~/lib/query";
import { ArticleForm } from "../../article-form";

export default function EditArticlePage({
  params,
}: {
  params: { id: string };
}) {
  const res = useServerData(["admin/articles/edit", params.id], () =>
    getArticleForEdit(params.id)
  );
  if (!res.ok) return <SectionError what="The article" />;
  if (!res.data) throw notFound();
  const { id, ...article } = res.data;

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
        Icon={FilePen}
        titleNode="Edit article"
        descriptionNode={article.title}
        actionNode={
          article.status === "published" ? (
            <ButtonLink
              href={`/articles/${article.slug}`}
              variant="outline"
              target="_blank"
            >
              <ExternalLink aria-hidden="true" />
              View live
            </ButtonLink>
          ) : undefined
        }
      />
      <ArticleForm key={id} articleId={id} defaultValues={article} />
    </div>
  );
}
