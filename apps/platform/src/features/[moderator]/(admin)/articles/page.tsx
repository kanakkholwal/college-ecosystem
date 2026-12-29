import { ExternalLink, FilePen, Newspaper, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { SectionError } from "@/components/application/dashboard/primitives";
import { HeaderBar } from "@/components/common/header-bar";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { ButtonLink } from "@/components/utils/link";
import {
  type ArticleSummary,
  deleteArticle,
  listAllArticles,
} from "~/actions/articles";
import { formatArticleDate } from "~/features/(marketing)/articles/shared";
import { callAction } from "~/lib/call-action";
import { useServerData } from "~/lib/query";
import { useRouter } from "~/lib/router";
import { ConfirmDialog } from "../result/_components/confirm-dialog";

export default function AdminArticlesPage() {
  const res = useServerData(["admin/articles"], () => listAllArticles());
  const router = useRouter();
  const [removing, setRemoving] = useState<ArticleSummary | null>(null);

  async function remove(article: ArticleSummary) {
    setRemoving(null);
    const result = await callAction(() => deleteArticle(article.id));
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Article deleted");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-8">
      <HeaderBar
        Icon={Newspaper}
        titleNode="Articles"
        descriptionNode="Long-form posts for the public site. Published ones are indexed by search engines."
        actionNode={
          <ButtonLink href="/admin/articles/new">
            <Plus aria-hidden="true" />
            New article
          </ButtonLink>
        }
      />
      {!res.ok ? (
        <SectionError what="Articles" />
      ) : res.data.length === 0 ? (
        <p className="rounded-2xl bg-card px-6 py-10 text-center text-body text-muted-foreground">
          No articles yet. Write the first one.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {res.data.map((article) => (
            <li
              key={article.id}
              className="flex flex-wrap items-center gap-4 rounded-2xl bg-card px-5 py-4"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="truncate text-body font-medium text-foreground">
                  {article.title}
                </p>
                <p className="text-caption text-muted-foreground">
                  <span
                    className={
                      article.status === "published"
                        ? "text-primary"
                        : "text-muted-foreground"
                    }
                  >
                    {article.status === "published" ? "Published" : "Draft"}
                  </span>
                  {" · "}
                  updated {formatArticleDate(article.updatedAt)}
                  {` · ${article.readingMinutes} min read`}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {article.status === "published" && (
                  <ButtonLink
                    href={`/articles/${article.slug}`}
                    variant="ghost"
                    size="sm"
                    target="_blank"
                  >
                    <ExternalLink aria-hidden="true" />
                    View
                  </ButtonLink>
                )}
                <ButtonLink
                  href={`/admin/articles/${article.id}/edit`}
                  variant="ghost"
                  size="sm"
                >
                  <FilePen aria-hidden="true" />
                  Edit
                </ButtonLink>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRemoving(article)}
                  aria-label={`Delete ${article.title}`}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Delete this article?"
        description={removing?.title}
        consequences={[
          "The article and its URL stop working immediately.",
          "This can't be undone; unpublish instead to keep a copy.",
        ]}
        confirmLabel="Delete article"
        tone="destructive"
        onConfirm={() => removing && void remove(removing)}
      />
    </div>
  );
}
