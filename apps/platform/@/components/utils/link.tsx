"use client";
import {
  Button,
  type ButtonProps,
  buttonVariants,
} from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getWindowOrigin } from "@/lib/env";
import { Link } from "~/lib/router";
import { usePathname, useRouter, useSearchParams } from "~/lib/router";
import { Icon } from "../icons";
import { ResponsiveDialog } from "@/components/common/responsive-dialog";

type ButtonStyle = Pick<ButtonProps, "variant" | "size" | "roundness">;

/** The `<button>` form of baby-ui's Button props (its ButtonProps also covers `href` anchors). */
export type ActionButtonProps = Extract<ButtonProps, { href?: undefined }>;

export type ButtonLinkProps = Omit<
  React.ComponentProps<typeof Link>,
  keyof ButtonStyle
> &
  ButtonStyle;

/** Router link styled as a button; use `Button href` only for external URLs. */
export function ButtonLink({
  variant,
  size,
  roundness,
  className,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      data-slot="button"
      className={cn(buttonVariants({ variant, size, roundness }), className)}
      {...props}
    />
  );
}

export function RedirectWithSearchParamsLink({
  href,
  ...props
}: ButtonLinkProps) {
  const searchParams = useSearchParams();
  const url = new URL(href, getWindowOrigin());
  searchParams.entries().forEach(([key, value]) => {
    url.searchParams.append(key, value);
  });
  return (
    <ButtonLink
      roundness="full"
      variant="default_soft"
      {...props}
      href={url.toString()}
    />
  );
}

export function PreviousPageLink({ children, ...props }: ActionButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Button
      roundness="full"
      variant="ghost"
      {...props}
      onClick={() => {
        window?.history?.length > 1
          ? router.back()
          : router.push(pathname.split("/").splice(-1).join("/"));
      }}
    >
      {children ?? (
        <>
          <Icon name="arrow-left" />
          Go Back
        </>
      )}
    </Button>
  );
}

export function AuthButtonLink({
  href,
  authorized,
  ...props
}: ButtonLinkProps & { authorized?: boolean }) {
  return (
    <ButtonLink
      variant="dark"
      {...props}
      href={authorized ? href : `/auth/sign-in?next=${href}`}
    />
  );
}
function AuthActionButton({
  authorized,
  dialog,
  nextUrl,
  ...props
}: ActionButtonProps & {
  authorized?: boolean;
  nextUrl?: string;
  dialog?: {
    title: string;
    description: string;
    content?: React.ReactNode;
    showHeader?: boolean;
  };
}) {
  const pathname = usePathname();

  if (!authorized) {
    // If not authorized, show a dialog with sign-in option
    const { onClick, ...restProps } = props;
    return (
      <ResponsiveDialog
        hideHeader={true}
        title={dialog?.title ?? "Sign In Required"}
        description={
          dialog?.description ?? "You need to sign in to perform this action"
        }
        btnProps={{
          ...restProps,
        }}
      >
        {dialog?.content ? (
          <div className="mt-4">{dialog.content}</div>
        ) : (
          <div className="flex flex-col items-center justify-center mt-6 text-center">
            <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-muted shadow-sm mb-4">
              <Icon name="lock" className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-2">
              Authentication Needed
            </h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              You need to sign in to access this feature. Please continue with
              your account to unlock it.
            </p>
          </div>
        )}

        <AuthButtonLink
          variant="dark"
          href={nextUrl ? nextUrl : pathname}
          authorized={false}
          className="w-full mt-6 flex items-center justify-center gap-2 rounded-xl bg-primary text-white py-2.5 font-medium shadow-md hover:shadow-lg transition-all"
        >
          Sign In to Continue
          <Icon name="arrow-right" className="w-4 h-4" />
        </AuthButtonLink>
      </ResponsiveDialog>
    );
  }

  return <Button variant="dark" {...props} />;
}

AuthActionButton.displayName = "AuthActionButton";
export { AuthActionButton };

export type ParamsPreserverLinkProps = React.ComponentProps<typeof Link> & {
  preserveParams?: boolean;
};

export function ParamsPreserverLink({
  href,
  preserveParams = false,
  ...props
}: ParamsPreserverLinkProps) {
  const searchParams = useSearchParams();
  const url = new URL(href.toString(), getWindowOrigin());
  if (preserveParams) url.search = searchParams.toString();

  return <Link href={url?.toString()} {...props} />;
}
