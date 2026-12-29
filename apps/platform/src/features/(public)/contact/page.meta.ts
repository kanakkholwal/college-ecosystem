import type { Metadata } from "~/lib/seo";
import { appConfig } from "~/project.config";

export const metadata: Metadata = {
  title: "Contact",
  description: `Get in touch with the team behind ${appConfig.appDomain}. Email us, report a bug on GitHub or send feedback.`,
  robots: { index: true, follow: true },
};
