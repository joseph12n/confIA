"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/cn";

export type AnimatedBarTone =
  | "interactive"
  | "primary"
  | "positive"
  | "warning"
  | "critical";

const TONE_CLASSES: Record<AnimatedBarTone, string> = {
  interactive: "bg-interactive",
  primary: "bg-primary",
  positive: "bg-positive",
  warning: "bg-warning",
  critical: "bg-critical",
};

export interface AnimatedBarProps {
  /** Porcentaje de avance (0–100). */
  value: number;
  label: string;
  tone?: AnimatedBarTone;
  delay?: number;
  className?: string;
}

export function AnimatedBar({
  value,
  label,
  tone = "interactive",
  delay = 0,
  className,
}: AnimatedBarProps) {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2.5 w-full overflow-hidden rounded-full bg-canvas-subtle", className)}
    >
      <motion.div
        className={cn("h-full rounded-full", TONE_CLASSES[tone])}
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.42, delay, ease: [0.2, 0, 0, 1] }}
      />
    </div>
  );
}
