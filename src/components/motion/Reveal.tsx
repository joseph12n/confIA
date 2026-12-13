"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

export interface RevealProps {
  children: ReactNode;
  /** Retardo en segundos (stagger de 40–60 ms entre elementos). */
  delay?: number;
  /** Desplazamiento inicial en px (12–16 según el sistema). */
  y?: number;
  className?: string;
}

export function Reveal({ children, delay = 0, y = 12, className }: RevealProps) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay, ease: [0.2, 0, 0, 1] }}
    >
      {children}
    </motion.div>
  );
}
