
import { type AuthTab, AuthTabs } from "./auth-tabs";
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
