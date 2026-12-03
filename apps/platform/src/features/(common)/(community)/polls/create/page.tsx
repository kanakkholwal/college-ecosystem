import CreatePollForm from "@/components/application/poll/create-poll";
import type { Metadata } from "~/lib/seo";

export const metadata: Metadata = {
  title: "New poll",
  description: "Ask the campus a question.",
  robots: { index: false },
};

// Signed-out visitors are redirected by the route's beforeLoad.
export default function CreatePollPage() {
  return <CreatePollForm />;
}
