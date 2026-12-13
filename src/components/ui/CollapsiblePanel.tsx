"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

const TRANSITION = { duration: 0.24, ease: [0.2, 0, 0, 1] as const };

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
  children: ReactNode;
}

/**
 * Columna lateral que se esconde con una animación suave de 240 ms en escritorio
 * y se comporta como drawer deslizable en móvil. El botón que la muestra u oculta
 * vive en la barra de la vista, no aquí.
 */
export function CollapsiblePanel({
  id,
  label,
  isOpen,
  isMobileOpen,
  onMobileClose,
  width = 400,
  children,
}: CollapsiblePanelProps) {
  return (
    <>
      <motion.aside
        id={id}
        aria-label={label}
        initial={false}
        animate={{ width: isOpen ? width : 0 }}
        transition={TRANSITION}
        className="hidden shrink-0 overflow-hidden border-r border-line bg-surface lg:block"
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
              onClick={onMobileClose}
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={label}
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={TRANSITION}
              className="relative h-full w-[min(92vw,400px)] overflow-y-auto bg-surface p-5 shadow-pop"
            >
              {children}
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
