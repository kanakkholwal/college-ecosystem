import type { Metadata } from "~/lib/seo";
import { orgConfig } from "~/project.config";

export const metadata: Metadata = {
  title: "About",
  description: `A free, open-source student platform for ${orgConfig.shortName}: results, syllabus, timetables, free classrooms and campus community in one place.`,
  alternates: { canonical: "/about" },
};
