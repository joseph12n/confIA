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
  const isCompactTrack = total > 5;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={current}
      aria-valuemin={0}
      aria-valuemax={total}
      className={cn("flex shrink-0 items-center gap-2 sm:gap-2.5", className)}
    >
      <div
        aria-hidden="true"
        className={cn("hidden items-center sm:flex", isCompactTrack ? "gap-1" : "gap-1.5")}
      >
        {Array.from({ length: total }, (_, index) => {
          const isFilled = index < current;

          return (
            <span
              key={index}
              className={cn(
                "overflow-hidden rounded-full bg-primary-soft",
                isCompactTrack
                  ? "h-2 w-2.5 md:w-3 lg:w-3.5"
                  : "h-2.5 w-5 md:w-7 lg:w-8"
              )}
            >
              <motion.span
                className="block h-full rounded-full bg-primary"
                initial={false}
                animate={{ width: isFilled ? "100%" : "0%" }}
                transition={{ duration: 0.42, ease: [0.23, 1, 0.32, 1] }}
              />
            </span>
          );
        })}
      </div>
      <span className="inline-flex shrink-0 items-center rounded-full bg-primary-soft px-2 py-0.5 tabular-nums text-[11px] font-bold text-primary-hover sm:hidden">
        {current}/{total}
      </span>
      <span className="hidden shrink-0 whitespace-nowrap tabular-nums text-xs font-semibold text-muted sm:inline">
        {current} / {total}
      </span>
    </div>
  );
}
