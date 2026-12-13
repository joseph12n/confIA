"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ReloadIcon } from "@radix-ui/react-icons";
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
    "bg-primary text-on-color hover:bg-primary-hover active:translate-y-px shadow-card",
  interactive:
    "bg-interactive text-on-color hover:bg-interactive-hover active:translate-y-px shadow-card",
  accent:
    "bg-accent text-ink hover:bg-accent-hover active:translate-y-px shadow-card",
  secondary:
    "bg-surface text-ink border border-line hover:border-line-strong hover:bg-surface-muted active:translate-y-px",
  ghost: "bg-transparent text-interactive hover:bg-interactive-soft",
  danger:
    "bg-critical-bg text-critical border border-critical-border hover:bg-critical hover:text-on-color",
  positive:
    "bg-positive text-on-color hover:opacity-90 active:translate-y-px shadow-card",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-9 gap-1.5 px-3 text-sm",
  md: "min-h-11 gap-2 px-4 text-sm",
  lg: "min-h-12 gap-2.5 px-5 text-base",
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
        "inline-flex items-center justify-center rounded-xs font-semibold",
        "transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-confia",
        "disabled:cursor-not-allowed disabled:opacity-60",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      {loading ? (
        <ReloadIcon className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        leadingIcon
      )}
      {children}
      {!loading && trailingIcon}
    </button>
  );
}
