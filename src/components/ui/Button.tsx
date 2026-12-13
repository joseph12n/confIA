"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "interactive"
  | "accent"
  | "secondary"
  | "ghost"
  | "danger"
  | "positive";

export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "btn-potente text-on-color disabled:shadow-none",
  interactive:
    "bg-interactive text-on-color hover:bg-interactive-hover shadow-card",
  accent:
    "bg-accent text-ink hover:bg-accent-hover shadow-card",
  secondary:
    "bg-surface text-ink border border-line-strong hover:border-ink/40 hover:bg-surface-muted",
  ghost:
    "bg-transparent text-interactive hover:bg-interactive-soft",
  danger:
    "bg-critical-bg text-critical border border-critical-border hover:bg-critical hover:text-on-color",
  positive:
    "bg-positive text-on-color hover:opacity-90 shadow-card",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-10 gap-1.5 px-4 text-xs",
  md: "min-h-11 gap-2 px-5 text-sm",
  lg: "min-h-13 gap-2.5 px-6 text-base",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  leadingIcon,
  trailingIcon,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold",
        "transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-confia active:scale-[0.97]",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} aria-hidden="true" />
      ) : (
        leadingIcon
      )}
      {children}
      {!loading && trailingIcon}
    </button>
  );
}
