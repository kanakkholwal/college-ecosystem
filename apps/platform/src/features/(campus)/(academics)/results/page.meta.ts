import type { Metadata } from "~/lib/seo";
import { appConfig, orgConfig } from "~/project.config";

export const metadata: Metadata = {
  title: `${orgConfig.shortName} Results Portal - Check Semester Results Online`,
  description: `${orgConfig.shortName} result portal. Search semester results by roll number, name, or course. Access academic records, grades, and transcripts for all programs.`,
  applicationName: `${orgConfig.shortName} Result Portal`,
  alternates: { canonical: "/results" },
  keywords: [
    orgConfig.shortName,
    orgConfig.name,
    "NITH Results",
    "NITH Result Portal",
    "NITH Semester Results",
    "NITH Exam Results",
    "NITH BTech Results",
    "NITH MTech Results",
    "NITH BArch Results",
    "NITH MCA Results",
    "NITH PhD Results",
    "Check NITH Results",
    "NITH Result by Roll Number",
    "NITH Result by Name",
    "NITH Result Search",
    "NITH Hamirpur Results",
    "NIT Hamirpur Results",
    "NITH Grade Card",
    "NITH Academic Records",
    "NITH Transcript",
    "NITH Odd Semester Results",
    "NITH Even Semester Results",
  ],
  openGraph: {
    title: `NITH Results Portal | ${orgConfig.shortName}`,
    description:
      "Access exam results, grade cards and academic records for all programs at NIT Hamirpur",
    url: `${appConfig.url}/results`,
    images: [
      {
        url: new URL("/og-results.jpg", appConfig.url).toString(),
        width: 1200,
        height: 630,
        alt: "NITH Results Portal Interface",
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `Check NITH Results Online | ${orgConfig.shortName}`,
    description:
      "Instant access to semester exam results for NIT Hamirpur students",
    images: [new URL("/logo.png", appConfig.url).toString()],
  },
};
