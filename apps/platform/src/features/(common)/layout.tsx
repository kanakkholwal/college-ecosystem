import Footer from "@/components/common/footer";
import GithubBanner from "@/components/common/github-banner";
import { WorkspaceShell } from "@/components/site/workspace-shell";
import { useSession } from "~/lib/session";

type LayoutProps = Readonly<{
  children: React.ReactNode;
}>;

export default function Layout({ children }: LayoutProps) {
  const session = useSession();
  return (
    <WorkspaceShell user={session?.user}>
      <div className="mx-auto flex w-full max-w-(--max-app-width) flex-1 flex-col pb-8">
        {children}
        <GithubBanner />
      </div>
      <Footer />
    </WorkspaceShell>
  );
}
