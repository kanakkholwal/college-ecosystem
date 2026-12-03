import type { Metadata } from "~/lib/seo";
import { type AuthTab, AuthTabs } from "./auth-tabs";

export const metadata: Metadata = {
  title: "Authentication",
  description: "Sign in or create an account to access the ecosystem.",
  alternates: { canonical: "/auth/sign-in" },
};

interface Props {
  searchParams: {
    tab?: string;
  };
}

export default function SignInPage({ searchParams }: Props) {
  const { tab } = searchParams;
  const initialTab: AuthTab = tab === "sign-up" ? "sign-up" : "sign-in";

  return <AuthTabs initialTab={initialTab} />;
}
