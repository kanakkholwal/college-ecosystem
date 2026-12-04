"use client";

import { Icon } from "@/components/icons";
import { AuthActionButton } from "@/components/utils/link";
import { cn } from "@/lib/utils";
import { Comments, CommentsProps } from "@fuma-comment/react";
import type { Session } from "~/auth";
import type { ActionButtonProps } from "../utils/link";

interface CommentSectionProps extends Omit<CommentsProps, "auth"> {
  sessionId?: Session["session"]["id"];
  className?: string;
  btnProps?: ActionButtonProps;
}
export function CommentSection({
  page,
  sessionId,
  className,
  btnProps,
  ...props
}: CommentSectionProps) {
  return (
    <Comments
      id="comments"
      {...props}
      className={cn("w-full mx-auto", className)}
      page={page}
      auth={{
        type: "ssr",
        session: sessionId
          ? {
              id: sessionId,
            }
          : null,
        // function to sign in
        signIn: (
          <AuthActionButton
            variant="default_soft"
            size="xs"
            authorized={false}
            dialog={{
              title: "Join the conversation",
              description: "Sign in to like posts, comments, etc.",
            }}
            {...btnProps}
          >
            Sign In
            <Icon name="sign-in:bold" />
          </AuthActionButton>
        ),
      }}
    />
  );
}
