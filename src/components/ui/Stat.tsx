import type { ReactNode } from "react";
import { ArrowDownIcon, ArrowUpIcon } from "@radix-ui/react-icons";
import { cn } from "@/lib/cn";

export type StatTone = "default" | "positive" | "warning" | "critical" | "interactive";

const VALUE_TONE: Record<StatTone, string> = {
  default: "text-ink",
  positive: "text-positive",
  warning: "text-warning",
  critical: "text-critical",
  interactive: "text-interactive",
};

export interface StatDelta {
  /** Variación en puntos porcentuales o absolutos, ya formateada. */
  label: string;
  direction: "up" | "down";
  /** `good` pinta el delta como positivo aunque el valor baje. */
  sentiment?: "good" | "bad" | "neutral";
}

export interface StatProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  delta?: StatDelta;
  tone?: StatTone;
  className?: string;
}

export function Stat({
  label,
  value,
  hint,
  icon,
  delta,
  tone = "default",
  className,
}: StatProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex items-center gap-2">
        {icon ? (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-canvas-subtle text-interactive">
            {icon}
          </span>
        ) : null}
        <p className="text-sm font-medium text-muted">{label}</p>
      </div>

      <div className="flex flex-wrap items-baseline gap-2">
        <p
          className={cn(
            "font-display text-3xl font-semibold leading-none tracking-tight tabular-nums",
            VALUE_TONE[tone],
          )}
        >
          {value}
        </p>
        {delta ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
              delta.sentiment === "good"
                ? "bg-positive-bg text-positive"
                : delta.sentiment === "bad"
                  ? "bg-critical-bg text-critical"
                  : "bg-canvas-subtle text-muted",
            )}
          >
            {delta.direction === "up" ? (
              <ArrowUpIcon className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ArrowDownIcon className="h-3 w-3" aria-hidden="true" />
            )}
            {delta.label}
          </span>
        ) : null}
      </div>

      {hint ? <p className="text-xs leading-relaxed text-muted">{hint}</p> : null}
    </div>
  );
}
