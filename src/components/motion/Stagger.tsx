"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: [0.2, 0, 0, 1] as const },
  },
};

export interface StaggerProps {
  children: ReactNode;
  /** Intervalo entre hijos en segundos (0.04–0.06 recomendado). */
  gap?: number;
  className?: string;
}

export function Stagger({ children, gap = 0.05, className }: StaggerProps) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div className={className} variants={itemVariants}>
      {children}
    </motion.div>
  );
}
