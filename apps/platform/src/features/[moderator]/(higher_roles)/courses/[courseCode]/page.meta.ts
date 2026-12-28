import type { Metadata } from "~/lib/seo";

export type Props = {
  params: { moderator: string; courseCode: string };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { courseCode } = params;
  return { title: `Edit ${courseCode}` };
}
