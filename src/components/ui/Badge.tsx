import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone =
  | "neutral"
  | "brand"
  | "interactive"
  | "accent"
  | "positive"
  | "warning"
  | "critical";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-canvas-subtle text-muted border-line",
  brand: "bg-primary text-on-color border-primary",
  interactive: "bg-interactive-soft text-interactive border-interactive/20",
  accent: "bg-accent text-ink border-accent",
  positive: "bg-positive-bg text-positive border-positive-border",
  warning: "bg-warning-bg text-warning border-warning-border",
  critical: "bg-critical-bg text-critical border-critical-border",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
}

export function Badge({ tone = "neutral", className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
