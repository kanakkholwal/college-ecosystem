import type { HTMLInputTypeAttribute, InputHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/cn";
import { type InputSize, type InputVariant, input } from "./variants";

// Pickers and file fields never show a placeholder, so only text-like types must pass one.
type NoPlaceholderType =
  | "file"
  | "hidden"
  | "checkbox"
  | "radio"
  | "color"
  | "range"
  | "date"
  | "datetime-local"
  | "time"
  | "month"
  | "week";

/** Decision (product): text-like inputs require `placeholder` so no field ships blank. */
type PlaceholderRule =
  | { type: NoPlaceholderType; placeholder?: string }
  | {
      type?: Exclude<HTMLInputTypeAttribute, NoPlaceholderType>;
      placeholder: string;
    };

export type InputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "size" | "type" | "placeholder"
> &
  PlaceholderRule & {
    size?: InputSize;
    /** `ring` (default) adds a soft focus halo; `outline` shows focus as a crisp edge. */
    variant?: InputVariant;
    invalid?: boolean;
    ref?: Ref<HTMLInputElement>;
  };

export function Input({
  className,
  size = "default",
  variant = "ring",
  invalid = false,
  ...rest
}: InputProps) {
  return (
    <input
      data-slot="input"
      {...rest}
      aria-invalid={invalid || rest["aria-invalid"] || undefined}
      className={cn(input({ size, variant }), className)}
    />
  );
}
