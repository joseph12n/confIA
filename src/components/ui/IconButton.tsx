"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Nombre accesible obligatorio: el botón no muestra texto visible. */
  label: string;
  icon: ReactNode;
  size?: "sm" | "md";
  variant?: "ghost" | "surface";
}

export function IconButton({
  label,
  icon,
  size = "md",
  variant = "ghost",
  className,
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center rounded-xs transition-colors duration-150 ease-confia",
        "disabled:cursor-not-allowed disabled:opacity-60",
        size === "sm" ? "h-9 w-9" : "h-11 w-11",
        variant === "surface"
          ? "border border-line bg-surface text-ink shadow-card hover:bg-surface-muted"
          : "text-muted hover:bg-canvas-subtle hover:text-ink",
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  );
}
