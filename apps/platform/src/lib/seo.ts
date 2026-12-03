import { appConfig, orgConfig } from "~/project.config";

type Image = string | URL | { url: string | URL; [key: string]: unknown };

/** The subset of Next's `Metadata` the ported pages use. */
export type Metadata = {
  title?: string | { default?: string; absolute?: string; template?: string };
  description?: string;
  keywords?: string | string[];
  applicationName?: string;
  alternates?: { canonical?: string | URL };
  robots?:
    | string
    | { index?: boolean; follow?: boolean; [key: string]: unknown };
  openGraph?: {
    title?: string;
    description?: string;
    url?: string | URL;
    images?: Image | Image[];
    [key: string]: unknown;
  };
  twitter?: {
    title?: string;
    description?: string;
    images?: Image | Image[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

const imageUrl = (image: Image) =>
  new URL(
    String(typeof image === "object" && "url" in image ? image.url : image),
    appConfig.url
  ).toString();

const firstImage = (images?: Image | Image[]) =>
  images === undefined
    ? undefined
    : imageUrl(Array.isArray(images) ? images[0] : images);

/** Route `head` equivalent of Next's `metadata` export, with the root layout's title template. */
export function metadataHead(metadata: Metadata) {
  const suffix = ` | ${appConfig.name} - ${orgConfig.shortName}`;
  const title =
    typeof metadata.title === "string"
      ? metadata.title + suffix
      : (metadata.title?.absolute ??
        (metadata.title?.default && metadata.title.default + suffix));
  const meta: Array<Record<string, string>> = [];
  const push = (key: "name" | "property", id: string, content?: string) => {
    if (content) meta.push({ [key]: id, content });
  };
  if (title) meta.push({ title });
  push("name", "description", metadata.description);
  if (metadata.keywords) {
    push(
      "name",
      "keywords",
      Array.isArray(metadata.keywords)
        ? metadata.keywords.join(", ")
        : metadata.keywords
    );
  }
  const og = metadata.openGraph;
  push("property", "og:title", og?.title ?? title);
  push("property", "og:description", og?.description ?? metadata.description);
  push("property", "og:url", og?.url ? String(og.url) : undefined);
  push("property", "og:image", firstImage(og?.images));
  const tw = metadata.twitter;
  push("name", "twitter:title", tw?.title ?? title);
  push("name", "twitter:description", tw?.description ?? metadata.description);
  push("name", "twitter:image", firstImage(tw?.images));
  const robots = metadata.robots;
  if (robots) {
    push(
      "name",
      "robots",
      typeof robots === "string"
        ? robots
        : `${robots.index === false ? "noindex" : "index"}, ${robots.follow === false ? "nofollow" : "follow"}`
    );
  }
  const canonical = metadata.alternates?.canonical;
  const links = canonical
    ? [{ rel: "canonical", href: new URL(canonical, appConfig.url).toString() }]
    : [];
  return { meta, links };
}
