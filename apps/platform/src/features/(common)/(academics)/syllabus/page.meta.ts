import type { Metadata } from "~/lib/seo";
import { orgConfig } from "~/project.config";

export const metadata: Metadata = {
  title: "Syllabus Search",
  description: `Search the syllabus, books and previous papers of any course at ${orgConfig.shortName}.`,
  keywords: [
    "NITH",
    "Syllabus",
    "Courses",
    "NITH Courses",
    "NITH Syllabus",
    "Syllabus Search",
    "NITH Syllabus Search",
    "NITH Courses Search",
  ],
  alternates: {
    canonical: "/syllabus",
  },
};
