import type { Metadata } from "~/lib/seo";
import { DEPARTMENT_CODES } from "~/constants/core.departments";

export function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** `:department/:year/:semester[/:section]`; anything else is a 404. */
export function parseSlug(slug: string[]) {
  if (slug.length !== 3 && slug.length !== 4) return null;
  const [department_code, year, semester, section] = slug;
  if (!DEPARTMENT_CODES.includes(department_code)) return null;
  if (!/^\d{1,2}$/.test(year) || !/^\d{1,2}$/.test(semester)) return null;
  return {
    department_code,
    year: Number(year),
    semester: Number(semester),
    sectionName: section ? safeDecode(section) : undefined,
  };
}

export type Props = {
  params: { moderator: string; slug: string[] };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const parsed = parseSlug(params.slug);
  return {
    title: parsed?.sectionName
      ? `Edit ${parsed.sectionName} timetable`
      : "Edit timetable",
  };
}
