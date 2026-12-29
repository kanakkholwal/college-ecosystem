"use client";

import { CircleAlert, Trash2 } from "lucide-react";
import { useId, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  /** What will happen, one plain sentence each. */
  consequences: string[];
  confirmLabel: string;
  tone?: "destructive" | "primary";
  /** Adds one "This can't be undone." line instead of each caller repeating it. */
  irreversible?: boolean;
  /** Typed confirmation for irreversible work, e.g. the roll number being deleted. */
  requireText?: string;
  onConfirm: () => void;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  consequences,
  confirmLabel,
  tone = "primary",
  irreversible = false,
  requireText,
  onConfirm,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState("");
  const inputId = useId();
  const matches =
    !requireText || typed.trim().toLowerCase() === requireText.toLowerCase();

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setTyped("");
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader className="gap-2 space-y-0 text-left">
          <span
            className={
              tone === "destructive"
                ? "mb-2 grid size-10 place-items-center rounded-xl bg-destructive/10 text-destructive"
                : "mb-2 grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"
            }
            aria-hidden="true"
          >
            {tone === "destructive" ? (
              <Trash2 className="size-5" />
            ) : (
              <CircleAlert className="size-5" />
            )}
          </span>
          <AlertDialogTitle className="text-body-lg font-medium text-foreground">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-body text-muted-foreground">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {(consequences.length > 0 || irreversible) && (
          <div className="flex flex-col gap-2">
            {consequences.length > 0 && (
              <ul className="flex flex-col gap-1.5 text-body text-foreground">
                {consequences.map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <span
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/60"
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            )}
            {irreversible && (
              <p className="text-caption font-medium text-destructive">
                This can't be undone.
              </p>
            )}
          </div>
        )}

        {requireText && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={inputId} className="text-body text-foreground">
              Type <span className="font-medium">{requireText}</span> to confirm
            </Label>
            <Input
              id={inputId}
              value={typed}
              placeholder={requireText}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches) {
                  onConfirm();
                  onOpenChange(false);
                  setTyped("");
                }
              }}
            />
          </div>
        )}

        <AlertDialogFooter className="gap-2 sm:space-x-0">
          <AlertDialogCancel className="mt-0">Cancel</AlertDialogCancel>
          <Button
            variant={tone === "destructive" ? "destructive" : "default"}
            disabled={!matches}
            onClick={() => {
              onConfirm();
              onOpenChange(false);
              setTyped("");
            }}
          >
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
