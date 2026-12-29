import { toExcerpt } from "@/components/application/community/utils";
import type { Metadata } from "~/lib/seo";
import { cache } from "react";
import { getPostById } from "~/actions/common.community";
import { CATEGORY_IMAGES } from "~/constants/common.community";
import { appConfig } from "~/project.config";

export interface Props {
  params: {
    postId: string;
  };
}

export const loadPost = cache((id: string) => getPostById(id, true));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { postId } = params;
  const post = await loadPost(postId);
  if (!post) return { title: "Post not found" };

  const description = toExcerpt(post.content, 160).text;
  const image = CATEGORY_IMAGES[post.category];
  return {
    title: post.title,
    description,
    alternates: { canonical: `/community/posts/${post._id}` },
    openGraph: {
      title: post.title,
      description,
      type: "article",
      images: image ? [new URL(image, appConfig.url).toString()] : undefined,
    },
  };
}
