import type { Metadata } from "~/lib/seo";
import {
  DEPARTMENT_CODES,
  getDepartmentShort,
} from "~/constants/core.departments";

export interface Props {
  params: {
    slug: string[];
  };
}

/** `/schedules/:department/:year/:semester`; anything else is a 404, not a failed DB cast. */
export function parseSlug(slug: string[]) {
  if (slug.length !== 3) return null;
  const [department_code, year, semester] = slug;
  if (!DEPARTMENT_CODES.includes(department_code)) return null;
  if (!/^\d{1,2}$/.test(year) || !/^\d{1,2}$/.test(semester)) return null;
  return { department_code, year: Number(year), semester: Number(semester) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = params;
  const parsed = parseSlug(slug);
  if (!parsed) return { title: "Timetable not found" };
  const dept = getDepartmentShort(parsed.department_code);
  return {
    title: `${dept} Year ${parsed.year}, Semester ${parsed.semester} | Timetable`,
    description: `Weekly class timetable for ${dept}, year ${parsed.year}, semester ${parsed.semester}.`,
    alternates: { canonical: `/schedules/${slug.join("/")}` },
  };
}
