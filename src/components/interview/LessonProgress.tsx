"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/cn";

export interface LessonProgressProps {
  /** Turnos completados. */
  current: number;
  total: number;
  label: string;
  className?: string;
}

/**
 * Progreso por turnos con mecánicas de lección (referencia Duolingo):
 * segmentos que se llenan uno a uno y contador tabular.
 */
export function LessonProgress({
  current,
  total,
  label,
  className,
}: LessonProgressProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={current}
        aria-valuemin={0}
        aria-valuemax={total}
        className="flex items-center gap-1.5"
      >
        {Array.from({ length: total }, (_, index) => {
          const isFilled = index < current;

          return (
            <span
              key={index}
              className="h-2.5 w-9 overflow-hidden rounded-full bg-canvas-subtle sm:w-12"
            >
              <motion.span
                className="block h-full rounded-full bg-interactive"
                initial={false}
                animate={{ width: isFilled ? "100%" : "0%" }}
                transition={{ duration: 0.42, ease: [0.2, 0, 0, 1] }}
              />
            </span>
          );
        })}
      </div>
      <span className="tabular-nums text-xs font-semibold text-muted">
        {current} / {total}
      </span>
    </div>
  );
}
