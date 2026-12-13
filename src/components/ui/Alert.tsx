import type { ReactNode } from "react";
import {
  CheckCircledIcon,
  CrossCircledIcon,
  ExclamationTriangleIcon,
  InfoCircledIcon,
} from "@radix-ui/react-icons";
import { cn } from "@/lib/cn";

export type AlertTone = "info" | "positive" | "warning" | "critical";

const TONE_CLASSES: Record<AlertTone, string> = {
  info: "bg-interactive-soft text-ink border-interactive/20",
  positive: "bg-positive-bg text-ink border-positive-border",
  warning: "bg-warning-bg text-ink border-warning-border",
  critical: "bg-critical-bg text-ink border-critical-border",
};

const TONE_ICON: Record<AlertTone, ReactNode> = {
  info: <InfoCircledIcon className="h-4 w-4 text-interactive" aria-hidden="true" />,
  positive: <CheckCircledIcon className="h-4 w-4 text-positive" aria-hidden="true" />,
  warning: (
    <ExclamationTriangleIcon className="h-4 w-4 text-warning" aria-hidden="true" />
  ),
  critical: <CrossCircledIcon className="h-4 w-4 text-critical" aria-hidden="true" />,
};

export interface AlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** `status` para avisos no urgentes, `alert` para errores que requieren atención. */
  role?: "status" | "alert";
}

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
  role = "status",
}: AlertProps) {
  return (
    <div
      role={role}
      className={cn(
        "flex items-start gap-3 rounded-sm border px-4 py-3 text-sm",
        TONE_CLASSES[tone],
        className,
      )}
    >
      <span className="mt-0.5 shrink-0">{TONE_ICON[tone]}</span>
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? (
          <div className={cn("leading-relaxed", title ? "mt-0.5" : undefined)}>{children}</div>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
