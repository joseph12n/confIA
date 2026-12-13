import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Padding = "none" | "sm" | "md" | "lg";

const PADDING_CLASSES: Record<Padding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6 sm:p-7",
};

/**
 * Superficie de la tarjeta. Va como prop y no por `className` para que el fondo
 * no compita con el de la base.
 */
export type CardSurface =
  | "default"
  | "muted"
  | "glass"
  | "primary"
  | "night"
  | "interactive"
  | "warning";

const SURFACE_CLASSES: Record<CardSurface, string> = {
  default: "border-transparent bg-surface",
  muted: "border-line bg-surface-muted",
  glass: "glass-surface",
  primary: "border-primary bg-primary text-on-color",
  night: "night-card border-transparent",
  interactive: "border-interactive bg-interactive text-on-color",
  warning: "border-warning-border bg-warning-bg text-ink",
};

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: Padding;
  /** `flat` quita la sombra para superficies anidadas o listas densas. */
  flat?: boolean;
  surface?: CardSurface;
}

export function Card({
  padding = "md",
  flat = false,
  surface = "default",
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-md border",
        SURFACE_CLASSES[surface],
        flat ? "" : "shadow-card",
        PADDING_CLASSES[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function CardHeader({
  title,
  description,
  actions,
  className,
}: CardHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <h3 className="font-display text-lg font-bold">{title}</h3>
        {description ? (
          <p className="mt-1 text-sm leading-relaxed opacity-80">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
