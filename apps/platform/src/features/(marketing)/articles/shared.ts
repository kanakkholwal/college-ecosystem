/** Typography for rendered article HTML; headings start at h2 because the title is the h1. */
export const articleProse =
  "prose max-w-none text-body leading-relaxed text-foreground md:text-body-lg prose-headings:scroll-mt-24 prose-headings:font-medium prose-headings:text-foreground prose-p:text-foreground prose-strong:text-foreground prose-li:text-foreground prose-li:marker:text-muted-foreground prose-a:text-primary prose-a:underline-offset-4 prose-blockquote:border-l-border-strong prose-blockquote:font-normal prose-blockquote:text-muted-foreground prose-code:rounded-sm prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-normal prose-code:text-foreground prose-code:before:content-none prose-code:after:content-none prose-pre:rounded-xl prose-pre:bg-muted prose-pre:text-foreground prose-img:rounded-xl prose-hr:border-border prose-th:text-foreground prose-td:text-foreground";

export const formatArticleDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
