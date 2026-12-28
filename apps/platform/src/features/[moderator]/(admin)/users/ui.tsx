import { CircleAlert, CircleCheck, ShieldCheck } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  type AvatarSize,
} from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { ROLES_ENUMS } from "~/constants";
import { initials, roleLabel } from "./shared";

export const PILL =
  "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-2 text-caption font-medium [&_svg]:size-3.5";

export function UserAvatar({
  name,
  image,
  size = "lg",
  className,
}: {
  name: string;
  image: string | null;
  size?: AvatarSize;
  className?: string;
}) {
  return (
    <Avatar size={size} className={cn("bg-muted", className)}>
      {image && <AvatarImage src={image} alt="" />}
      <AvatarFallback className="font-medium text-muted-foreground">
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}

export function RolePills({
  role,
  otherRoles,
  limit = 2,
}: {
  role: string;
  otherRoles: string[];
  /** Secondary roles shown before collapsing into "+N". */
  limit?: number;
}) {
  const extra = otherRoles.filter((other) => other !== role);
  const isAdmin = role === ROLES_ENUMS.ADMIN;
  return (
    <>
      <span className={cn(PILL, isAdmin ? "text-primary" : "text-foreground")}>
        {isAdmin && <ShieldCheck aria-hidden="true" />}
        {roleLabel(role)}
      </span>
      {extra.slice(0, limit).map((other) => (
        <span key={other} className={cn(PILL, "text-muted-foreground")}>
          {roleLabel(other)}
        </span>
      ))}
      {extra.length > limit && (
        <span
          className={cn(PILL, "text-muted-foreground")}
          title={extra.slice(limit).map(roleLabel).join(", ")}
        >
          +{extra.length - limit}
          <span className="sr-only">
            more: {extra.slice(limit).map(roleLabel).join(", ")}
          </span>
        </span>
      )}
    </>
  );
}

export function VerifiedPill({
  verified,
  long = false,
}: {
  verified: boolean;
  long?: boolean;
}) {
  const Glyph = verified ? CircleCheck : CircleAlert;
  const word = verified ? "Verified" : "Not verified";
  return (
    <span className={cn(PILL, verified ? "text-success" : "text-warning")}>
      <Glyph aria-hidden="true" />
      {long ? `Email ${word.toLowerCase()}` : word}
    </span>
  );
}
