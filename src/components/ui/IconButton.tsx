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
        "inline-flex items-center justify-center rounded-full transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-confia active:scale-[0.97]",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
        size === "sm" ? "h-10 w-10" : "h-11 w-11",
        variant === "surface"
          ? "border border-line bg-surface text-ink shadow-card hover:bg-surface-muted"
          : "text-muted hover:bg-primary-soft hover:text-primary-hover",
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  );
}
