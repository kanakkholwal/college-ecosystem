import { appConfig } from "~/project.config";

// Imported only inside the feedback server function so these addresses never reach the client bundle.
const PRIVATE_RECIPIENTS = ["21dec026@nith.ac.in", "kanakkholwal@gmail.com"];

/** Every inbox that receives a feedback report: the public nith.eu.org ones plus private maintainers. */
export const feedbackRecipients = (): string[] => [
  ...new Set([...appConfig.supportEmails, ...PRIVATE_RECIPIENTS]),
];
