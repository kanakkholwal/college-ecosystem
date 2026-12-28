"use client";

import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialog as Root,
} from "@/components/ui/responsive-dialog";
import type { ActionButtonProps } from "@/components/utils/link";
import { cn } from "@/lib/utils";

// Decision (code): app-level shorthand over baby-ui's ResponsiveDialog parts. The trigger is our own
// Button because the baby-ui trigger wraps its children in a button, and callers pass Button props.

export interface ControlledResponsiveDialogProps {
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: ReactNode;
  description?: ReactNode;
  className?: string;
  hideClose?: boolean;
  hideHeader?: boolean;
}

/** Dialog on desktop, drawer on mobile, opened by the caller. */
export function ControlledResponsiveDialog({
  children,
  open,
  onOpenChange,
  title,
  description,
  className,
  hideClose = false,
  hideHeader = false,
}: ControlledResponsiveDialogProps) {
  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className={cn("@container/dialog", className)}>
        <ResponsiveDialogHeader className={cn(hideHeader && "sr-only")}>
          <ResponsiveDialogTitle className="text-pretty">
            {title}
          </ResponsiveDialogTitle>
          {description && (
            <ResponsiveDialogDescription className="text-pretty">
              {description}
            </ResponsiveDialogDescription>
          )}
        </ResponsiveDialogHeader>
        {children}
        {!hideClose && (
          <ResponsiveDialogFooter className="md:hidden">
            <ResponsiveDialogClose>Close</ResponsiveDialogClose>
          </ResponsiveDialogFooter>
        )}
      </ResponsiveDialogContent>
    </Root>
  );
}

export type ResponsiveDialogProps = {
  children: ReactNode;
  title: ReactNode;
  description: ReactNode;
  btnProps: ActionButtonProps;
  defaultOpen?: boolean;
  onOpenChange?(open: boolean): void;
  className?: string;
  showCloseButton?: boolean;
  hideHeader?: boolean;
};

/** A button that opens a responsive dialog; `btnProps` styles the button. */
export function ResponsiveDialog({
  title,
  description,
  children,
  btnProps,
  className,
  defaultOpen = false,
  onOpenChange,
  showCloseButton = true,
  hideHeader = false,
}: ResponsiveDialogProps) {
  const [open, setOpen] = useState(defaultOpen);
  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  const { onClick, ...rest } = btnProps;

  return (
    <>
      <Button
        variant="default"
        aria-haspopup="dialog"
        aria-expanded={open}
        {...rest}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) change(true);
        }}
      />
      <ControlledResponsiveDialog
        open={open}
        onOpenChange={change}
        title={title}
        description={description}
        className={className}
        hideClose={!showCloseButton}
        hideHeader={hideHeader}
      >
        {children}
      </ControlledResponsiveDialog>
    </>
  );
}
