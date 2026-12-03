import type { Metadata } from "~/lib/seo";
import AppearanceForm from "./appearance-form";

export const metadata: Metadata = { title: "Appearance settings" };

export default function AppearancePage() {
  return <AppearanceForm />;
}
