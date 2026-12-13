"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  /** Identificador único en la página para la animación del indicador. */
  name: string;
  ariaLabel: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>({
  name,
  ariaLabel,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex flex-wrap gap-1 rounded-sm bg-canvas-subtle p-1",
        className,
      )}
    >
      {options.map((option) => {
        const isActive = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative isolate inline-flex min-h-9 items-center gap-1.5 rounded-xs px-3 text-sm font-semibold transition-colors duration-150 ease-confia",
              isActive ? "text-interactive" : "text-muted hover:text-ink",
            )}
          >
            {isActive ? (
              <motion.span
                layoutId={`segmented-${name}`}
                className="absolute inset-0 -z-10 rounded-xs bg-surface shadow-card"
                transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
              />
            ) : null}
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
