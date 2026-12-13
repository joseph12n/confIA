"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";

/**
 * Configura `motion` para respetar `prefers-reduced-motion` del usuario:
 * con la preferencia activa, las transiciones de layout y opacidad se simplifican.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
