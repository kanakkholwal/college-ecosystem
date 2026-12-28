import type { Metadata } from "~/lib/seo";
import { cache } from "react";
import { getCourseByCode } from "~/actions/common.course";

export const getCourse = cache((code: string) => getCourseByCode(code));

export type Props = {
  params: { code: string };
  searchParams: { tab?: string | string[] };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = params;
  const { course } = await getCourse(code);
  if (!course) return { title: "Course not found" };

  return {
    title: `${course.name} (${course.code}) | Syllabus`,
    description: `Modules, books and previous papers for ${course.name}.`,
    alternates: { canonical: `/syllabus/${course.code}` },
  };
}
