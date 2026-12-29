"use client";

import { Loader2, Save, TriangleAlert } from "lucide-react";
import { useDeferredValue, useMemo, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { saveArticle } from "~/actions/articles";
import { articleProse } from "~/features/(public)/articles/shared";
import { renderArticle } from "~/lib/articles/render";
import {
  type ArticleInput,
  articleInputSchema,
  countWords,
  MIN_PUBLISHED_WORDS,
  slugify,
} from "~/lib/articles/schema";
import { callAction } from "~/lib/call-action";
import { useRouter } from "~/lib/router";

type FormValues = Omit<ArticleInput, "tags"> & { tags: string };

const EMPTY: FormValues = {
  title: "",
  slug: "",
  description: "",
  content: "",
  coverImage: "",
  tags: "",
  status: "draft",
};

const toInput = (values: FormValues): ArticleInput => ({
  ...values,
  tags: values.tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean),
});

export function ArticleForm({
  articleId,
  defaultValues,
}: {
  articleId?: string;
  defaultValues?: ArticleInput;
}) {
  const router = useRouter();
  const [navigating, startTransition] = useTransition();
  const form = useForm<FormValues>({
    defaultValues: defaultValues
      ? { ...defaultValues, tags: defaultValues.tags.join(", ") }
      : EMPTY,
    mode: "onTouched",
  });
  const [content, description] = useWatch({
    control: form.control,
    name: ["content", "description"],
  });
  const previewSource = useDeferredValue(content);
  const previewHtml = useMemo(
    () => (previewSource.trim() ? renderArticle(previewSource) : ""),
    [previewSource]
  );
  const words = countWords(content);
  const { isSubmitting, errors } = form.formState;
  const pending = isSubmitting || navigating;

  async function onSubmit(values: FormValues) {
    const input = toInput(values);
    const parsed = articleInputSchema.safeParse(input);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FormValues | undefined;
        if (field) form.setError(field, { message: issue.message });
      }
      return;
    }
    const res = await callAction(() =>
      saveArticle(articleId ?? null, parsed.data)
    );
    if (!res.ok) {
      form.setError("root", { message: res.error });
      return;
    }
    form.reset(values);
    toast.success(
      parsed.data.status === "published" ? "Article published" : "Draft saved"
    );
    startTransition(() => router.push(`/admin/articles/${res.data.id}/edit`));
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="grid grid-cols-1 items-start gap-8 @4xl:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <div className="flex min-w-0 flex-col gap-8">
          <FieldSet>
            <FieldLegend>Article</FieldLegend>
            <FieldGroup className="gap-5">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="How to read your NITH result card"
                        autoComplete="off"
                        maxLength={120}
                        {...field}
                        onChange={(event) => {
                          field.onChange(event);
                          // Follows the title until the slug is edited by hand.
                          if (!form.getFieldState("slug").isDirty) {
                            form.setValue("slug", slugify(event.target.value));
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Content</FormLabel>
                    <Tabs
                      defaultValue="write"
                      variant="segment"
                      size="sm"
                      className="flex flex-col gap-3"
                    >
                      <TabsList className="self-start">
                        <TabsTrigger value="write">Write</TabsTrigger>
                        <TabsTrigger value="preview">Preview</TabsTrigger>
                      </TabsList>
                      <TabsContent value="write" className="mt-0">
                        <FormControl>
                          <Textarea
                            placeholder={
                              "## A heading\n\nWrite in Markdown. Use :::callout{type=tip} blocks for notes."
                            }
                            className="min-h-[28rem] text-body leading-relaxed"
                            {...field}
                          />
                        </FormControl>
                      </TabsContent>
                      <TabsContent value="preview" className="mt-0">
                        {previewHtml ? (
                          <div
                            className={`${articleProse} min-h-[28rem] rounded-xl bg-muted/40 p-5`}
                            // Same docvia renderer as the public page: raw HTML escaped.
                            // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitised renderer output
                            dangerouslySetInnerHTML={{ __html: previewHtml }}
                          />
                        ) : (
                          <p className="rounded-xl bg-muted/40 p-5 text-body text-muted-foreground">
                            Nothing to preview yet.
                          </p>
                        )}
                      </TabsContent>
                    </Tabs>
                    <FormDescription>
                      {words.toLocaleString("en-IN")} words. Publishing needs at
                      least {MIN_PUBLISHED_WORDS}.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <SyntaxHelp />
            </FieldGroup>
          </FieldSet>
        </div>

        <aside className="flex flex-col gap-6 @4xl:sticky @4xl:top-4">
          <FieldSet>
            <FieldLegend>Publishing</FieldLegend>
            <FieldDescription>
              Drafts stay private. Published articles appear on /articles and in
              the sitemap.
            </FieldDescription>
            <FieldGroup className="gap-5">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      items={[
                        { value: "draft", label: "Draft" },
                        { value: "published", label: "Published" },
                      ]}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Choose a status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="draft">Draft</SelectItem>
                        <SelectItem value="published">Published</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="slug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>URL slug</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="read-your-result-card"
                        autoComplete="off"
                        maxLength={100}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      /articles/{field.value || "…"}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Search description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="What the article covers, in one or two sentences. Shown under the title in search results."
                        maxLength={200}
                        className="min-h-24"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {description.length}/200 characters; 50 to 160 reads best.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="tags"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tags</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="results, academics"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>Comma separated, up to 8.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="coverImage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cover image URL</FormLabel>
                    <FormControl>
                      <Input
                        type="url"
                        placeholder="https://…/cover.jpg"
                        autoComplete="off"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormDescription>
                      Optional. Used on the page and in link previews.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </FieldGroup>
          </FieldSet>

          {errors.root && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-body text-foreground"
            >
              <TriangleAlert
                className="mt-0.5 size-4 shrink-0 text-destructive"
                aria-hidden="true"
              />
              {errors.root.message}
            </p>
          )}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            Save
          </Button>
        </aside>
      </form>
    </Form>
  );
}

function SyntaxHelp() {
  return (
    <details className="rounded-xl bg-muted/40 px-4 py-3 text-body text-muted-foreground">
      <summary className="cursor-pointer font-medium text-foreground">
        Formatting help
      </summary>
      <div className="mt-3 flex flex-col gap-2">
        <p>
          Markdown with tables, task lists and strikethrough. Start headings at{" "}
          <code>##</code>: the title is the page heading.
        </p>
        <p>
          Callouts: wrap text in <code>:::callout{"{type=tip}"}</code> and{" "}
          <code>:::</code>. Types are note, tip, warning and danger; add{" "}
          <code>title="…"</code> for a heading.
        </p>
        <p>
          Raw HTML is shown as text, and only http, https and mailto links work.
        </p>
      </div>
    </details>
  );
}
