"use client";

import { FileCode2, Link2 } from "lucide-react";
import { FaLinkedinIn, FaWhatsapp, FaXTwitter } from "react-icons/fa6";
import { toast } from "@/components/ui/toast";

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Couldn't copy. Your browser blocked clipboard access.");
  }
}

const metaButton =
  "inline-flex items-center gap-1.5 rounded-md text-caption font-medium uppercase tracking-wide text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/** Reading time, copy URL and copy as Markdown, under the byline. */
export function ArticleMetaActions({
  url,
  markdown,
  readingMinutes,
}: {
  url: string;
  markdown: string;
  readingMinutes: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <span className="text-caption font-medium uppercase tracking-wide text-muted-foreground">
        {readingMinutes} minute read
      </span>
      <button
        type="button"
        className={metaButton}
        onClick={() => void copy(url, "Link copied")}
      >
        <Link2 className="size-4" aria-hidden="true" />
        Copy URL
      </button>
      <button
        type="button"
        className={metaButton}
        onClick={() => void copy(markdown, "Markdown copied")}
      >
        <FileCode2 className="size-4" aria-hidden="true" />
        Copy as Markdown
      </button>
    </div>
  );
}

const shareButton =
  "grid size-9 place-items-center rounded-full bg-muted text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function ArticleShare({ url, title }: { url: string; title: string }) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-caption font-medium uppercase tracking-wide text-muted-foreground">
        Share
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          className={shareButton}
          href={`https://x.com/intent/post?url=${u}&text=${t}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on X"
        >
          <FaXTwitter className="size-4" aria-hidden="true" />
        </a>
        <a
          className={shareButton}
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${u}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on LinkedIn"
        >
          <FaLinkedinIn className="size-4" aria-hidden="true" />
        </a>
        <a
          className={shareButton}
          href={`https://wa.me/?text=${t}%20${u}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on WhatsApp"
        >
          <FaWhatsapp className="size-4" aria-hidden="true" />
        </a>
        <button
          type="button"
          className={shareButton}
          onClick={() => void copy(url, "Link copied")}
          aria-label="Copy link"
        >
          <Link2 className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
