import { RailFrame } from "@/components/site/rail";
import { useSession } from "~/lib/session";

export default function MarketingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = useSession();
  return <RailFrame user={session?.user}>{children}</RailFrame>;
}
