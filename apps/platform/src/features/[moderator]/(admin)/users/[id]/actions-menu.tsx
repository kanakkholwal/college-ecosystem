"use client";

import { Copy, Ellipsis, Mail, Trash2, UserCog } from "lucide-react";
import { useState, useTransition } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { deleteUserResourcesById } from "~/actions/user.core";
import { authClient } from "~/auth/client";
import { ROLES_ENUMS } from "~/constants";
import { callAction } from "~/lib/call-action";
import { useRouter } from "~/lib/router";

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error(`Couldn't copy the ${what.toLowerCase()}`);
  }
}

function ItemText({ label, note }: { label: string; note?: string | null }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span>{label}</span>
      {note && (
        <span className="text-caption text-muted-foreground">{note}</span>
      )}
    </span>
  );
}

/** Rare and destructive account actions, kept out of the header's main row. */
export function UserActionsMenu({
  target,
  isSelf,
  basePath,
}: {
  target: { id: string; name: string; email: string; role: string };
  isSelf: boolean;
  basePath: string;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"impersonate" | "delete" | null>(null);
  const [pending, startTransition] = useTransition();
  const targetIsAdmin = target.role === ROLES_ENUMS.ADMIN;

  const impersonate = () =>
    startTransition(async () => {
      const { error } = await authClient.admin.impersonateUser({
        userId: target.id,
      });
      if (error) {
        toast.error(error.message || "Couldn't start impersonating");
        return;
      }
      // Full load so every cached segment picks up the new session.
      window.location.assign("/dashboard");
    });

  const remove = () =>
    startTransition(async () => {
      const res = await callAction(() => deleteUserResourcesById(target.id));
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setDialog(null);
      toast.success(`Deleted ${target.name}'s account`);
      router.replace(basePath);
      router.refresh();
    });

  const impersonateNote = isSelf
    ? "This is your own account."
    : targetIsAdmin
      ? "Admin accounts can't be impersonated."
      : null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={`More actions for ${target.name}`}
              loading={pending}
            />
          }
        >
          <Ellipsis aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem
            disabled={Boolean(impersonateNote) || pending}
            onClick={() => setDialog("impersonate")}
          >
            <UserCog aria-hidden="true" />
            <ItemText
              label="Impersonate"
              note={
                impersonateNote ??
                "See the platform as they do, for up to an hour."
              }
            />
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => copy(target.email, "Email")}>
            <Mail aria-hidden="true" />
            Copy email
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => copy(target.id, "User ID")}>
            <Copy aria-hidden="true" />
            Copy user ID
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            destructive
            disabled={isSelf || pending}
            onClick={() => setDialog("delete")}
          >
            <Trash2 aria-hidden="true" />
            <ItemText
              label="Delete account"
              note={isSelf ? "You can't delete your own account." : null}
            />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        open={dialog !== null}
        onOpenChange={(open) => !open && !pending && setDialog(null)}
      >
        <AlertDialogContent className="rounded-2xl">
          {dialog === "impersonate" ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle className="text-subheading font-medium">
                  Impersonate {target.name}?
                </AlertDialogTitle>
                <AlertDialogDescription
                  render={
                    <ul className="flex list-disc flex-col gap-1 pl-5 text-body text-muted-foreground" />
                  }
                >
                  <li>You leave your admin session and act as this account.</li>
                  <li>
                    Anything you change, post or submit is recorded as{" "}
                    {target.name}.
                  </li>
                  <li>
                    It ends after an hour, or when you choose Stop impersonating
                    in the banner.
                  </li>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="gap-2">
                <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
                <Button
                  variant="default"
                  disabled={pending}
                  onClick={impersonate}
                >
                  {pending ? "Switching..." : `Impersonate ${target.name}`}
                </Button>
              </AlertDialogFooter>
            </>
          ) : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle className="text-subheading font-medium">
                  Delete {target.name}'s account?
                </AlertDialogTitle>
                <AlertDialogDescription
                  render={
                    <div className="flex flex-col gap-2 text-body text-muted-foreground" />
                  }
                >
                  <p>This can't be undone. It removes:</p>
                  <ul className="flex list-disc flex-col gap-1 pl-5">
                    <li>Their sign-in, sessions and linked accounts</li>
                    <li>Attendance records and classroom usage history</li>
                    <li>
                      Announcements, community posts, comments and polls they
                      created
                    </li>
                    <li>Their hostel student record</li>
                  </ul>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="gap-2">
                <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
                <Button
                  variant="destructive"
                  disabled={pending}
                  onClick={remove}
                >
                  {pending ? "Deleting..." : "Delete account"}
                </Button>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
