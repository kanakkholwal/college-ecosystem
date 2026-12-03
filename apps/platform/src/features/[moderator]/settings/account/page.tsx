import type { Metadata } from "~/lib/seo";
import { notFound } from "@tanstack/react-router";
import { useSession } from "~/lib/session";
import { AccountForm } from "./account-form";

export const metadata: Metadata = { title: "Account settings" };

// The dashboard shell has already sent signed-out visitors to sign in.
export default function SettingsAccountPage() {
  const session = useSession();
  if (!session) throw notFound();
  const { user } = session;
  return (
    <AccountForm
      currentUser={{
        id: user.id,
        email: user.email,
        role: user.role,
        gender: user.gender,
        other_emails: user.other_emails ?? [],
      }}
    />
  );
}
