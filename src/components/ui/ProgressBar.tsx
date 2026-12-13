import { cn } from "@/lib/cn";

export type ProgressTone = "interactive" | "primary" | "positive" | "warning" | "critical";

const TONE_CLASSES: Record<ProgressTone, string> = {
  interactive: "bg-interactive",
  primary: "bg-primary",
  positive: "bg-positive",
  warning: "bg-warning",
  critical: "bg-critical",
};

export interface ProgressBarProps {
  /** Porcentaje de avance (0–100). */
  value: number;
  tone?: ProgressTone;
  label: string;
  /** Oculta el valor numérico visible y lo deja solo para lectores de pantalla. */
  hideValue?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function ProgressBar({
  value,
  tone = "interactive",
  label,
  hideValue = false,
  size = "md",
  className,
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-muted">{label}</span>
        {hideValue ? null : (
          <span className="text-xs font-semibold text-ink tabular-nums">
            {Math.round(clamped)}%
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn(
          "w-full overflow-hidden rounded-full bg-canvas-subtle",
          size === "sm" ? "h-1.5" : "h-2.5",
        )}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-420 ease-confia",
            TONE_CLASSES[tone],
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
