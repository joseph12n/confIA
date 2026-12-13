"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/cn";

const TRANSITION = { duration: 0.24, ease: [0.2, 0, 0, 1] as const };

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export interface CollapsiblePanelProps {
  /** Id del panel de escritorio, para `aria-controls` del botón que lo muestra u oculta. */
  id: string;
  /** Nombre accesible del panel. */
  label: string;
  isOpen: boolean;
  isMobileOpen: boolean;
  onMobileClose: () => void;
  /** Ancho en px de la columna de escritorio. */
  width?: number;
  /** En escritorio, superpone el panel como drawer izquierdo en vez de comprimir columnas. */
  overlayDesktop?: boolean;
  children: ReactNode;
  /** Contenido alternativo del drawer móvil; por defecto reutiliza `children`. */
  mobileChildren?: ReactNode;
}

/**
 * Columna lateral que se esconde con una animación suave de 240 ms en escritorio
 * y se comporta como drawer deslizable en móvil. El botón que la muestra u oculta
 * vive en la barra de la vista, no aquí.
 *
 * El drawer móvil se anuncia como `dialog`, cierra con Escape, atrapa el foco
 * mientras está abierto y devuelve el foco al disparador al cerrarse.
 */
export function CollapsiblePanel({
  id,
  label,
  isOpen,
  isMobileOpen,
  onMobileClose,
  width = 400,
  overlayDesktop = false,
  children,
  mobileChildren,
}: Readonly<CollapsiblePanelProps>) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const onMobileCloseRef = useRef(onMobileClose);
  const mobileId = `${id}-dialog`;

  useEffect(() => {
    onMobileCloseRef.current = onMobileClose;
  }, [onMobileClose]);

  useEffect(() => {
    if (!isMobileOpen) return;

    const dialog = dialogRef.current;
    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const firstFocusable = dialog?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    (firstFocusable ?? dialog)?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onMobileCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialog) return;

      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      );
      if (focusables.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const focusIsOutside = !dialog.contains(active);

      if (event.shiftKey && (active === first || focusIsOutside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || focusIsOutside)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      const previouslyFocused = previouslyFocusedRef.current;
      previouslyFocusedRef.current = null;
      previouslyFocused?.focus();
    };
  }, [isMobileOpen]);

  const desktopPanelClasses = overlayDesktop
    ? cn(
        "hidden shrink-0 overflow-hidden border-y-0 border-l-0 bg-surface/95 shadow-pop backdrop-blur-md lg:absolute lg:inset-y-0 lg:left-0 lg:z-30 lg:block",
        isOpen ? "border-r border-primary-border/60" : "border-r-0"
      )
    : cn(
        "glass-surface hidden shrink-0 overflow-hidden border-y-0 border-l-0 lg:block",
        isOpen ? "border-r border-primary-border/60" : "border-r-0"
      );

  return (
    <>
      <motion.aside
        id={id}
        aria-label={label}
        initial={false}
        animate={{ width: isOpen ? width : 0 }}
        transition={TRANSITION}
        className={desktopPanelClasses}
      >
        <div
          className="h-full overflow-y-auto p-5"
          style={{ width }}
          inert={!isOpen}
        >
          {children}
        </div>
      </motion.aside>

      <AnimatePresence>
        {isMobileOpen ? (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={TRANSITION}
          >
            <div
              className="absolute inset-0 bg-ink/40"
              onClick={() => onMobileCloseRef.current()}
              aria-hidden="true"
            />
            <motion.div
              ref={dialogRef}
              id={mobileId}
              role="dialog"
              aria-modal="true"
              aria-label={label}
              tabIndex={-1}
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={TRANSITION}
              className="relative h-full w-[min(92vw,400px)] overflow-y-auto bg-surface p-5 shadow-pop outline-none"
            >
              {mobileChildren ?? children}
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
