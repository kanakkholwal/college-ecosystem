import type { InputHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/cn";
import { type InputSize, type InputVariant, input } from "./variants";

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  size?: InputSize;
  /** `ring` (default) adds a soft focus halo; `outline` shows focus as a crisp edge. */
  variant?: InputVariant;
  invalid?: boolean;
  ref?: Ref<HTMLInputElement>;
}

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
