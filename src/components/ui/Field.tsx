import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Clases compartidas por input, select y textarea. */
export const controlClasses =
  "w-full rounded-xs border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70 " +
  "transition-colors duration-150 ease-confia hover:border-line-strong " +
  "disabled:cursor-not-allowed disabled:bg-canvas-subtle disabled:text-muted";

export interface FieldProps {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({
  id,
  label,
  hint,
  error,
  required = false,
  children,
  className,
}: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
        {required ? (
          <span className="ml-1 text-critical" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-critical">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs leading-relaxed text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
